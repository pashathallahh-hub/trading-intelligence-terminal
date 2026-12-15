import assert from "node:assert/strict";
import { test } from "node:test";
import { createClient } from "@supabase/supabase-js";
import {
  parsePage,
  readTradeById,
  readTradePage,
} from "../../src/lib/trades/queries";
import type { TradeRow } from "../../src/types/journal";

const owner = crypto.randomUUID();
const row: TradeRow = {
  id: crypto.randomUUID(),
  user_id: owner,
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T10:05:03.123456+00:00",
  symbol: "BTCUSDT",
  side: "LONG",
  initial_margin_usdt: "20.00000000",
  leverage: "5",
  entry_price: "100000.000000000000000001",
  exit_price: null,
  stop_loss: null,
  take_profit: null,
  opened_at: "2026-01-01T00:00:00.120Z",
  closed_at: null,
  status: "OPEN",
  strategy: null,
  notes: null,
};
const closed: TradeRow = {
  ...row,
  id: crypto.randomUUID(),
  status: "CLOSED",
  exit_price: "105000.000000000000000001",
  closed_at: "2026-01-01T01:00:00Z",
};

// Exercise the actual SDK's URL, response and error handling with no network.
function fixture(body: unknown, range?: string, status = 200) {
  const requests: Request[] = [];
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
          requests.push(new Request(input, init));
          return Response.json(body, {
            status,
            headers: range ? { "content-range": range } : {},
          });
        },
      },
    },
  );
  return { client, requests };
}

test("journal GET scopes owner, selects exact decimals and requests a stable 25-row range with exact count", async () => {
  const { client, requests } = fixture([row, closed], "25-26/27");
  const result = await readTradePage(client, owner, "2");
  assert.equal(result.kind, "ok");
  const [request] = requests;
  const url = new URL(request.url);
  const q = url.searchParams;
  assert.equal(request.method, "GET");
  assert.equal(url.pathname, "/rest/v1/trades");
  assert.equal(request.headers.get("prefer"), "count=exact");
  assert.equal(q.get("user_id"), "eq." + owner);
  assert.equal(q.get("order"), "opened_at.desc,id.desc");
  assert.equal(q.get("offset"), "25");
  assert.equal(q.get("limit"), "25");
  assert.equal(
    q.get("select"),
    "id,user_id,symbol,side,initial_margin_usdt::text,leverage::text,entry_price::text,exit_price::text,status,opened_at,closed_at,strategy,updated_at",
  );
  assert.equal(result.data.total, 27);
  assert.equal(result.data.page, 2);
  const [a, b] = result.data.trades;
  assert.equal(a.updatedAt, row.updated_at);
  assert.equal(a.input.entryPrice, row.entry_price);
  assert.equal(a.result.positionValueUsdt, "100");
  assert.equal(a.result.grossPnlUsdt, null);
  assert.equal(b.result.grossPnlUsdt, "5.00000000");
  assert.equal(b.result.outcome, "WIN");
  assert.equal("notes" in a.input, false);
});

test("detail GET filters by verified owner and UUID with the full cast projection", async () => {
  const { client, requests } = fixture([{ ...closed, notes: "Review" }]);
  const result = await readTradeById(client, owner, closed.id);
  assert.equal(result.kind, "ok");
  assert.equal(result.data?.updatedAt, closed.updated_at);
  assert.equal(result.data?.input.notes, "Review");
  assert.equal(result.data?.input.exitPrice, closed.exit_price);
  const q = new URL(requests[0].url).searchParams;
  assert.equal(requests[0].method, "GET");
  assert.equal(q.get("user_id"), "eq." + owner);
  assert.equal(q.get("id"), "eq." + closed.id);
  assert.match(q.get("select") ?? "", /stop_loss::text,take_profit::text/);
});

test("missing and malformed IDs yield no trade, errors remain distinct", async () => {
  const { client, requests } = fixture([]);
  assert.deepEqual(await readTradeById(client, owner, "invalid"), {
    kind: "ok",
    data: null,
  });
  assert.equal(requests.length, 0);
  assert.deepEqual(await readTradeById(client, owner, row.id), {
    kind: "ok",
    data: null,
  });
  assert.equal(
    (await readTradeById(fixture([closed]).client, owner, row.id)).kind,
    "failed",
  );
  assert.equal(
    (
      await readTradeById(
        fixture({ message: "private" }, undefined, 401).client,
        owner,
        row.id,
      )
    ).kind,
    "expired",
  );
});

test("foreign, uncast and invalid rows cannot produce a partial journal or detail", async () => {
  for (const change of [
    { user_id: crypto.randomUUID() },
    { entry_price: 100 },
    { status: "CLOSED" },
  ]) {
    const invalid = { ...row, ...change };
    assert.deepEqual(
      await readTradePage(fixture([closed, invalid], "0-1/2").client, owner),
      { kind: "failed" },
    );
    assert.deepEqual(
      await readTradeById(fixture([invalid]).client, owner, row.id),
      { kind: "failed" },
    );
  }
});

test("invalid page inputs default to one and valid page offsets stay exact", () => {
  for (const input of [
    undefined,
    "",
    "-1",
    "0",
    "1.5",
    "2a",
    "1e3",
    ["1", "2"],
    "9007199254740991",
  ])
    assert.equal(parsePage(input), 1);
  assert.equal(parsePage("327"), 327);
});

test("empty journal, API range errors and out-of-range pages are distinct", async () => {
  const { client, requests } = fixture([], "*/0");
  assert.deepEqual(await readTradePage(client, owner), {
    kind: "ok",
    data: { page: 1, trades: [], total: 0 },
  });
  assert.equal(new URL(requests[0].url).searchParams.get("offset"), "0");
  assert.equal((await readTradePage(client, owner, "2")).kind, "out-of-range");
  for (const body of [{ code: "PGRST103" }, { message: "Range unavailable" }]) {
    const range = fixture(body, undefined, 416);
    assert.equal(
      (await readTradePage(range.client, owner, "4")).kind,
      "out-of-range",
    );
    assert.equal((await readTradePage(range.client, owner)).kind, "failed");
  }
});

test("missing counts, short reads and database failures never become empty successes", async () => {
  for (const { client } of [
    fixture([]),
    fixture([row], "0-0/2"),
    fixture([], "*/1"),
    fixture({ message: "private" }, undefined, 403),
  ]) {
    assert.deepEqual(await readTradePage(client, owner), { kind: "failed" });
  }
  for (const [status, kind] of [
    [401, "expired"],
    [500, "unavailable"],
  ] as const) {
    assert.deepEqual(
      await readTradePage(
        fixture({ message: "private" }, undefined, status).client,
        owner,
      ),
      { kind },
    );
  }
});
