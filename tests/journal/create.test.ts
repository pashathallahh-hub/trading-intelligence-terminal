import assert from "node:assert/strict";
import { test } from "node:test";
import { createClient } from "@supabase/supabase-js";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { TradeFields } from "../../src/components/journal/trade-fields";
import { insertTrade } from "../../src/lib/trades/create";
import { validateTradeForm } from "../../src/validation/create-trade";

const owner = crypto.randomUUID();
const openedAt = "2026-05-30T03:00";
const closed = {
  status: "CLOSED",
  exitPrice: "105000",
  closedAt: "2026-05-30T03:01",
};

function draft(fields: Record<string, string> = {}) {
  const form = new FormData();
  for (const [name, value] of Object.entries({
    symbol: " btcusdt ",
    side: "LONG",
    status: "OPEN",
    initialMarginUsdt: "20",
    leverage: "5",
    entryPrice: "100000",
    openedAt,
    strategy: " ",
    notes: "",
    stopLoss: "",
    takeProfit: "",
    ...fields,
  }))
    form.set(name, value);
  return form;
}

for (const side of ["LONG", "SHORT"]) {
  test(`valid OPEN and historical CLOSED ${side} previews use WIB, canonical gross P&L and null optionals`, () => {
    const open = validateTradeForm(draft({ side }));
    assert.equal(open.input?.symbol, "BTCUSDT");
    assert.equal(open.input?.side, side);
    assert.equal(open.input?.openedAt, "2026-05-29T20:00:00.000Z");
    assert.equal(open.input?.status, "OPEN");
    assert.equal(open.input?.stopLoss, null);
    assert.equal(open.input?.takeProfit, null);
    assert.equal(open.input?.strategy, null);
    assert.equal(open.input?.notes, null);
    assert.equal(open.preview.positionValueUsdt, "100");
    assert.equal(open.preview.baseAssetQuantity, "0.001");
    assert.equal(open.preview.grossPnlUsdt, null);
    const history = validateTradeForm(
      draft({ ...closed, side, stopLoss: "110000", takeProfit: "90000" }),
    );
    assert.equal(history.input?.closedAt, "2026-05-29T20:01:00.000Z");
    assert.equal(
      history.preview.grossPnlUsdt,
      side === "LONG" ? "5.00000000" : "-5.00000000",
    );
    assert.equal(history.preview.outcome, side === "LONG" ? "WIN" : "LOSS");
  });
}

test("breakeven at equal timestamps, rounding boundary and incomplete preview", () => {
  const flat = validateTradeForm(
    draft({ ...closed, exitPrice: "100000", closedAt: openedAt }),
  );
  assert.equal(flat.preview.grossPnlUsdt, "0.00000000");
  assert.equal(flat.preview.outcome, "BREAKEVEN");
  assert.equal(
    validateTradeForm(draft({ ...closed, exitPrice: "100000.000005" })).preview
      .grossPnlUsdt,
    "0.00000001",
  );
  const incomplete = validateTradeForm(draft({ ...closed, entryPrice: "" }));
  assert.equal(incomplete.preview.positionValueUsdt, "100");
  assert.equal(incomplete.preview.baseAssetQuantity, undefined);
  assert.equal(incomplete.preview.grossPnlUsdt, undefined);
});

test("OPEN omits exit controls and gross P&L, CLOSED exposes both fields and read-only preview", () => {
  for (const isClosed of [false, true]) {
    const { preview, errors } = validateTradeForm(
      draft(isClosed ? closed : {}),
    );
    const html = renderToStaticMarkup(
      createElement(TradeFields, {
        closed: isClosed,
        openedAt,
        preview,
        errors,
      }),
    );
    for (const name of ["exitPrice", "closedAt"])
      assert.equal(html.includes(`name="${name}"`), isClosed);
    assert.equal(html.includes("Gross P&amp;L (USDT)"), isClosed);
    assert.doesNotMatch(html, /Before Fees &amp; Funding/);
    assert.equal(html.includes("+5.00000000"), isClosed);
    assert.doesNotMatch(
      html,
      /name="(user_id|positionValueUsdt|baseAssetQuantity|grossPnlUsdt|outcome)"/,
    );
  }
});

// The real SDK serializes the requests. No credentials or external fetches are used.
function fixture(
  options: {
    signedOut?: boolean;
    anonymous?: boolean;
    fail?: number;
    mismatch?: Record<string, unknown>;
    preceding?: number;
    noCount?: boolean;
  } = {},
) {
  const requests: Request[] = [];
  const id = crypto.randomUUID();
  const client = createClient(
    "https://fixture.invalid",
    "sb_publishable_test",
    {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
      global: {
        fetch: async (input, init) => {
          const req = new Request(input, init);
          requests.push(req.clone());
          if (req.method === "HEAD")
            return new Response(null, {
              headers: options.noCount
                ? {}
                : { "content-range": `*/${options.preceding ?? 0}` },
            });
          if (options.fail === 0) throw new Error("sensitive network error");
          if (options.fail)
            return Response.json(
              { message: "sensitive db error" },
              { status: options.fail },
            );
          const body = await req.json();
          return Response.json(
            {
              ...body,
              id,
              created_at: body.opened_at,
              updated_at: body.opened_at,
              opened_at: body.opened_at.replace(".000Z", "+00:00"),
              initial_margin_usdt:
                body.initial_margin_usdt === "20"
                  ? "20.00000000"
                  : body.initial_margin_usdt,
              leverage: String(body.leverage),
              ...options.mismatch,
            },
            { status: 201 },
          );
        },
      },
    },
  );
  Object.assign(client.auth, {
    getClaims: async () => ({
      data: options.signedOut
        ? null
        : {
            claims: {
              role: "authenticated",
              sub: owner,
              is_anonymous: !!options.anonymous,
            },
          },
      error: null,
    }),
  });
  return { client, requests, id };
}

test("invalid values, lifecycle contradictions, duplicate keys and files never reach PostgREST", async () => {
  const { client, requests } = fixture();
  const invalid: Record<string, string>[] = [
    { symbol: "USDT" },
    { symbol: "ABC USDT" },
    { side: "BOTH" },
    { status: "CANCELLED" },
    { initialMarginUsdt: "0" },
    { initialMarginUsdt: "-1" },
    { initialMarginUsdt: "0.000000001" },
    { leverage: "0" },
    { leverage: "2147483648" },
    { leverage: "5.000000000000000001" },
    { entryPrice: "0" },
    { entryPrice: "1e6" },
    { entryPrice: "0.1234567891234567891" },
    { entryPrice: "100000000000000000000" },
    { stopLoss: "-2" },
    { takeProfit: "0" },
    { openedAt: "2026-02-30T01:00" },
    { openedAt: "" },
    { exitPrice: "" },
    { closedAt: "2026-01-01T00:00" },
    { status: "CLOSED" },
    { ...closed, exitPrice: "0" },
    { ...closed, exitPrice: "" },
    { ...closed, closedAt: "" },
    { ...closed, closedAt: "2026-05-30T02:59" },
    { ...closed, exitPrice: "0.0000000000000000001" },
    { notes: "bad\0text" },
  ];
  const duplicate = draft(),
    file = draft();
  duplicate.append("leverage", "4");
  file.set("notes", new Blob(["no"]));
  for (const form of [...invalid.map(draft), duplicate, file]) {
    assert.equal(validateTradeForm(form).input, null);
    assert.equal((await insertTrade(client, form)).ok, false);
  }
  assert.equal(requests.length, 0);
});

test("signed out and anonymous sessions fail before any data request", async () => {
  for (const options of [{ signedOut: true }, { anonymous: true }]) {
    const { client, requests } = fixture(options);
    assert.equal(
      (await insertTrade(client, draft({ user_id: owner }))).ok,
      false,
    );
    assert.equal(requests.length, 0);
  }
});

test("OPEN insert uses session ownership, public client and only allowed columns with exact decimals", async () => {
  const { client, requests } = fixture();
  const margin = "99999999999999999999.12345678",
    price = "100000.000000000000000001";
  const result = await insertTrade(
    client,
    draft({
      initialMarginUsdt: margin,
      entryPrice: price,
      leverage: "2147483647",
      user_id: crypto.randomUUID(),
      userId: crypto.randomUUID(),
      id: crypto.randomUUID(),
      created_at: "fake",
      updated_at: "fake",
      position_value_usdt: "1",
      gross_pnl_usdt: "1",
      outcome: "WIN",
      base_asset_quantity: "1",
      exit_price: "1",
      closed_at: "fake",
    }),
  );
  assert.deepEqual(result, { ok: true, page: 1 });
  const [post] = requests;
  assert.equal(post.method, "POST");
  assert.equal(post.headers.get("apikey"), "sb_publishable_test");
  const url = new URL(post.url);
  assert.equal(url.pathname, "/rest/v1/trades");
  assert.match(
    url.searchParams.get("select") ?? "",
    /initial_margin_usdt::text,leverage::text,entry_price::text/,
  );
  assert.deepEqual(await post.json(), {
    symbol: "BTCUSDT",
    user_id: owner,
    status: "OPEN",
    side: "LONG",
    initial_margin_usdt: margin,
    leverage: 2147483647,
    entry_price: price,
    opened_at: "2026-05-29T20:00:00.000Z",
    exit_price: null,
    closed_at: null,
    stop_loss: null,
    take_profit: null,
    strategy: null,
    notes: null,
  });
});

test("historical CLOSED insert locates the page with owner and UUID tiebreaker", async () => {
  const { client, requests, id } = fixture({ preceding: 25 });
  assert.deepEqual(
    await insertTrade(
      client,
      draft({
        ...closed,
        side: "SHORT",
        strategy: " Test ",
        notes: "Line one\nLine two",
      }),
    ),
    { ok: true, page: 2 },
  );
  const [post, head] = requests;
  const body = await post.json();
  assert.equal(body.exit_price, "105000");
  assert.equal(body.closed_at, "2026-05-29T20:01:00.000Z");
  assert.equal(body.strategy, "Test");
  assert.equal(body.notes, "Line one\nLine two");
  assert.equal(head.method, "HEAD");
  const params = new URL(head.url).searchParams;
  assert.equal(params.get("user_id"), "eq." + owner);
  assert.equal(
    params.get("or"),
    `(opened_at.gt.${body.opened_at},and(opened_at.eq.${body.opened_at},id.gt.${id}))`,
  );
});

test("unconfirmed, rejected or mismatched responses are sanitized without retrying the insert", async () => {
  for (const options of [
    { fail: 0 },
    { fail: 401 },
    { fail: 403 },
    { fail: 500 },
    { mismatch: { user_id: crypto.randomUUID() } },
    { mismatch: { entry_price: "100000.000000000000000001" } },
    { mismatch: { leverage: 5 } },
    { mismatch: { id: "invalid" } },
    { mismatch: { status: "CLOSED" } },
  ]) {
    const { client, requests } = fixture(options);
    const result = await insertTrade(client, draft());
    assert.equal(result.ok, false);
    assert.doesNotMatch(JSON.stringify(result), /sensitive|fixture|PostgREST/);
    assert.equal(requests.length, 1);
  }
  const { client } = fixture({ noCount: true });
  assert.deepEqual(await insertTrade(client, draft()), {
    ok: true,
    page: null,
  });
});
