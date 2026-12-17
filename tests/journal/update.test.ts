import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createClient } from "@supabase/supabase-js";
import { TradeDetails } from "../../src/components/journal/trade-details";
import { formatDecimal, formatUsdt } from "../../src/lib/trades/display";
import { fromTradeRow } from "../../src/lib/trades/mapper";
import { updateTrade } from "../../src/lib/trades/update";
import { calculateTrade } from "../../src/calculations/trade";
import type { TradeRow } from "../../src/types/journal";
import { validateClose } from "../../src/validation/close-trade";

const owner = crypto.randomUUID(),
  id = crypto.randomUUID();
const version = "2026-06-10T23:30:00.123456+00:00";
const row: TradeRow = {
  id,
  user_id: owner,
  created_at: version,
  updated_at: version,
  symbol: "BTCUSDT",
  side: "LONG",
  status: "OPEN",
  initial_margin_usdt: "20.00000000",
  leverage: "5",
  entry_price: "100000.000000000000000001",
  exit_price: null,
  opened_at: "2026-06-10T23:00:00+00:00",
  closed_at: null,
  stop_loss: null,
  take_profit: "110000",
  notes: "Private notes",
  strategy: "Breakout",
};
const closed: TradeRow = {
  ...row,
  status: "CLOSED",
  exit_price: "105000",
  closed_at: "2026-06-11T00:00:00+00:00",
};
const entry = {
  symbol: "BTCUSDT",
  side: "SHORT",
  status: "OPEN",
  initialMarginUsdt: "21.12345678",
  leverage: "6",
  entryPrice: row.entry_price,
  openedAt: "2026-06-11T06:00",
};
const exit = {
  exitPrice: "105000.000000000000000001",
  closedAt: "2026-06-11T07:00",
};
function form(fields: Record<string, string>) {
  const f = new FormData();
  for (const [k, v] of Object.entries(fields)) f.set(k, v);
  return f;
}

// Simulate PostgREST filtering on both GET and PATCH with the actual SDK.
// Apply all filters against the latest row at write time.
function fixture(
  initial = row,
  user: string | null = owner,
  behavior = "normal",
) {
  let stored = { ...initial };
  const requests: Request[] = [];
  const writes: Record<string, unknown>[] = [];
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
          requests.push(req);
          const q = new URL(req.url).searchParams;
          const matches = () =>
            [...q].every(
              ([key, v]) =>
                key === "select" || v === "eq." + stored[key as keyof TradeRow],
            );
          if (req.method === "GET")
            return Response.json(matches() ? [stored] : []);
          if (req.method !== "PATCH") throw Error("Unexpected operation");
          const patch = await req.json();
          writes.push(patch);
          if (behavior === "failure")
            return Response.json(
              { message: "private diagnostics" },
              { status: 403 },
            );
          if (behavior === "race")
            stored.updated_at = version.replace("456", "457");
          if (!matches()) return Response.json([]);
          stored = {
            ...stored,
            ...patch,
            leverage: String(patch.leverage ?? stored.leverage),
            updated_at: "2026-06-12T00:00:00.654321+00:00",
          };
          return Response.json([
            behavior === "wrong"
              ? { ...stored, user_id: crypto.randomUUID() }
              : stored,
          ]);
        },
      },
    },
  );
  Object.assign(client.auth, {
    getClaims: async () => ({
      data: user ? { claims: { sub: user, role: "authenticated" } } : null,
      error: null,
    }),
  });
  return {
    requests,
    writes,
    read: () => stored,
    save: (
      mode: "edit" | "close",
      fields: Record<string, string>,
      token = version,
    ) => updateTrade(client, mode, id, token, form(fields)),
  };
}

test("table rounds USDT only, preserves signs, tiny nonzero values and adaptive prices", () => {
  assert.equal(formatUsdt("12.30769231"), "12.3");
  assert.equal(formatUsdt("200.00000000"), "200");
  assert.equal(formatUsdt("-10.05"), "-10.1");
  assert.equal(formatUsdt("-0.00000001"), "-0.00000001");
  assert.equal(formatUsdt("0.00123"), "0.00123");
  assert.equal(formatDecimal(row.entry_price), "100,000.000000000000000001");
});

test("OPEN and CLOSED details show exact exposure, WIB audit dates and realized metrics only", () => {
  for (const data of [row, closed]) {
    const trade = fromTradeRow(data);
    const html = renderToStaticMarkup(createElement(TradeDetails, { trade }));
    assert.match(html, /2026-06-11 06:30:00.123456 WIB/);
    assert.match(html, /2026-06-11 06:00:00 WIB/);
    assert.match(html, /Private notes/);
    assert.match(html, /Position Value.*?>100</);
    assert.ok(html.includes(calculateTrade(trade.input).baseAssetQuantity));
    if (data.status === "OPEN")
      assert.doesNotMatch(html, /Gross P|Outcome|Exit Price|Closed At/);
    else
      assert.match(
        html,
        /Exit Price.*Closed At.*07:00:00 WIB.*\+5.00000000.*WIN/,
      );
  }
});

test("OPEN correction has exact ownership, version and status filters, allowlisted columns and public client", async () => {
  const db = fixture();
  const reply = await db.save("edit", {
    ...entry,
    id: "forged",
    user_id: "forged",
    created_at: "forged",
    updated_at: "forged",
    gross_pnl_usdt: "1",
  });
  assert.equal(reply.ok, true);
  const request = db.requests[1];
  assert.equal(request.method, "PATCH");
  assert.equal(request.headers.get("apikey"), "sb_publishable_test");
  const q = new URL(request.url).searchParams;
  for (const [k, v] of Object.entries({
    id,
    user_id: owner,
    status: "OPEN",
    updated_at: version,
  }))
    assert.equal(q.get(k), "eq." + v);
  assert.match(q.get("select") ?? "", /entry_price::text/);
  const [patch] = db.writes;
  for (const k of [
    "id",
    "user_id",
    "created_at",
    "updated_at",
    "gross_pnl_usdt",
  ])
    assert.ok(!(k in patch));
  assert.equal(patch.initial_margin_usdt, entry.initialMarginUsdt);
  assert.equal(patch.entry_price, row.entry_price);
  assert.equal(patch.leverage, 6);
  assert.equal(patch.side, "SHORT");
});

test("CLOSED correction requires explicit confirmation and cannot reopen, even when confirmed", async () => {
  const db = fixture(closed);
  const edit = { ...entry, ...exit, status: "CLOSED" };
  assert.equal((await db.save("edit", edit)).ok, false);
  assert.equal(
    (await db.save("edit", { ...entry, confirmHistory: "yes" })).ok,
    false,
  );
  assert.equal((await db.save("close", exit)).ok, false);
  assert.equal(db.writes.length, 0);
  assert.equal(
    (await db.save("edit", { ...edit, confirmHistory: "yes" })).ok,
    true,
  );
  assert.equal(db.read().status, "CLOSED");
  assert.equal(calculateTrade(fromTradeRow(db.read()).input).outcome, "LOSS");
});

test("invalid corrections, status changes and invalid exits are blocked before update", async () => {
  const db = fixture();
  for (const fields of [
    { ...entry, leverage: "2.1" },
    { ...entry, entryPrice: "0" },
    { ...entry, ...exit, status: "CLOSED" },
  ])
    assert.equal((await db.save("edit", fields)).ok, false);
  for (const fields of [
    { ...exit, exitPrice: "" },
    { ...exit, exitPrice: "0" },
    { ...exit, closedAt: "bad" },
    { ...exit, closedAt: "2026-06-11T05:59" },
  ])
    assert.equal((await db.save("close", fields)).ok, false);
  assert.equal(db.writes.length, 0);
});

test("close uses one conditional PATCH with only the three lifecycle fields and matches the preview", async () => {
  const db = fixture();
  const preview = validateClose(form(exit), fromTradeRow(row).input).preview;
  assert.equal(
    (
      await db.save("close", {
        ...exit,
        entryPrice: "1",
        user_id: "other",
        notes: "overwrite",
      })
    ).ok,
    true,
  );
  assert.deepEqual(db.writes, [
    {
      exit_price: exit.exitPrice,
      status: "CLOSED",
      closed_at: "2026-06-11T00:00:00.000Z",
    },
  ]);
  const q = new URL(db.requests[1].url).searchParams;
  assert.equal(q.get("status"), "eq.OPEN");
  assert.equal(q.get("updated_at"), "eq." + version);
  assert.deepEqual(calculateTrade(fromTradeRow(db.read()).input), preview);
});

test("signed-out and foreign callers cannot edit or close another owner's row", async () => {
  for (const mode of ["edit", "close"] as const) {
    for (const user of [null, crypto.randomUUID()]) {
      const db = fixture(row, user);
      assert.equal(
        (await db.save(mode, mode === "edit" ? entry : exit)).ok,
        false,
      );
      assert.equal(db.requests.length, user ? 1 : 0);
      assert.equal(db.writes.length, 0);
    }
  }
});

test("stale reads, races, failed updates and mismatched responses never report success", async () => {
  for (const mode of ["edit", "close"] as const) {
    const fields = mode === "edit" ? entry : exit;
    const db = fixture();
    assert.equal(
      (await db.save(mode, fields, version.replace("456", "455"))).ok,
      false,
    );
    assert.equal(db.writes.length, 0);
    for (const behavior of ["race", "failure", "wrong"]) {
      const reply = await fixture(row, owner, behavior).save(mode, fields);
      assert.equal(reply.ok, false);
      if (behavior === "race") assert.match(reply.message, /changed/);
      assert.doesNotMatch(reply.message, /private diagnostics/);
    }
  }
});

test("two concurrent close attempts cannot both succeed", async () => {
  const db = fixture();
  const replies = await Promise.all([
    db.save("close", exit),
    db.save("close", exit),
  ]);
  assert.equal(replies.filter((r) => r.ok).length, 1);
  assert.equal(db.read().status, "CLOSED");
});
