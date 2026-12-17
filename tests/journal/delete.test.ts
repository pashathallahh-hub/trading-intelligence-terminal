import assert from "node:assert/strict";
import { test } from "node:test";
import { createClient } from "@supabase/supabase-js";
import { removeTrade } from "../../src/lib/trades/delete";
import { readTradePage } from "../../src/lib/trades/queries";
import type { TradeRow } from "../../src/types/journal";

const owner = crypto.randomUUID(),
  other = crypto.randomUUID();
const version = "2026-05-31T01:23:45.123456+00:00";
const row: TradeRow = {
  id: crypto.randomUUID(),
  user_id: owner,
  created_at: version,
  updated_at: version,
  symbol: "BTCUSDT",
  side: "LONG",
  initial_margin_usdt: "20.00000000",
  leverage: "5",
  entry_price: "100000.000000000000000001",
  exit_price: null,
  opened_at: "2026-05-31T01:00:00Z",
  closed_at: null,
  status: "OPEN",
  stop_loss: null,
  take_profit: null,
  strategy: null,
  notes: null,
};
const newer = version.replace("456", "457");

// Real SDK, in-memory transport. Recheck every filter at mutation time.
function fixture(user: string | null = owner, scenario = "normal") {
  const sibling = { ...row, id: crypto.randomUUID() };
  const foreign = { ...row, id: crypto.randomUUID(), user_id: other };
  const rows = [sibling, foreign, { ...row }];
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
          const request = new Request(input, init);
          requests.push(request);
          const params = new URL(request.url).searchParams;
          const matches = (r: TradeRow) =>
            r.user_id === user &&
            (["id", "user_id", "updated_at"] as const).every(
              (k) => !params.has(k) || params.get(k) === "eq." + r[k],
            );
          if (request.method === "GET") {
            const list = rows.filter(matches);
            const offset = Number(params.get("offset"));
            return Response.json(list.slice(offset, offset + 25), {
              headers: { "content-range": "*/" + list.length },
            });
          }
          if (request.method !== "DELETE") throw Error("Unexpected mutation");
          if (scenario === "failed")
            return Response.json(
              { message: "private provider details" },
              { status: 403 },
            );
          if (scenario === "offline") throw Error("private connection error");
          if (scenario === "wrong") return Response.json([sibling]);
          if (scenario === "changed") rows[2].updated_at = newer;
          if (scenario === "gone") rows.pop();
          const removed = rows.filter(matches);
          for (const r of removed) rows.splice(rows.indexOf(r), 1);
          return Response.json(removed);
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
    client,
    rows,
    sibling,
    foreign,
    requests,
    del: (id = row.id, token = version) => removeTrade(client, id, token),
  };
}

test("delete is limited to the selected UUID, verified session and exact microsecond version", async () => {
  const db = fixture();
  assert.equal((await db.del()).ok, true);
  assert.deepEqual(db.rows, [db.sibling, db.foreign]);
  const deletes = db.requests.filter((r) => r.method === "DELETE");
  assert.equal(deletes.length, 1);
  const [request] = deletes;
  const url = new URL(request.url);
  assert.equal(url.pathname, "/rest/v1/trades");
  assert.equal(request.headers.get("apikey"), "sb_publishable_test");
  assert.equal(request.body, null);
  assert.deepEqual(Object.fromEntries(url.searchParams), {
    select: "id,user_id,updated_at",
    id: "eq." + row.id,
    user_id: "eq." + owner,
    updated_at: "eq." + version,
  });
  assert.equal((await db.del()).ok, false);
  assert.equal(db.requests.filter((r) => r.method === "DELETE").length, 1);
});

test("unauthenticated, forged ownership and invalid UUID requests cannot delete", async () => {
  const signedOut = fixture(null);
  assert.equal((await signedOut.del()).ok, false);
  assert.equal(signedOut.requests.length, 0);
  const db = fixture();
  for (const invalid of ["", "not-a-uuid", row.id + ",id.neq.0"]) {
    assert.equal((await db.del(invalid)).ok, false);
  }
  assert.equal(db.requests.length, 0);
  // Even an extra submitted owner argument is never consumed.
  const result = await Reflect.apply(removeTrade, null, [
    db.client,
    db.foreign.id,
    version,
    { user_id: other },
  ]);
  assert.equal(result.ok, false);
  assert.equal(
    new URL(db.requests[0].url).searchParams.get("user_id"),
    "eq." + owner,
  );
  assert.ok(db.requests.every((r) => r.method === "GET"));
  assert.equal(db.rows.length, 3);
});

test("old selection, changes after read and already-deleted trades fail safely", async () => {
  const db = fixture();
  const stale = await db.del(row.id, newer);
  assert.equal(stale.ok, false);
  assert.match(stale.message, /changed/);
  assert.equal(db.requests.length, 1);
  for (const mode of ["changed", "gone"]) {
    const race = fixture(owner, mode);
    const reply = await race.del();
    assert.equal(reply.ok, false);
    assert.match(reply.message, mode === "changed" ? /changed/ : /already/);
    assert.equal(race.rows.length, mode === "changed" ? 3 : 2);
  }
});

test("only one concurrent deletion succeeds", async () => {
  const db = fixture();
  const results = await Promise.all([db.del(), db.del()]);
  assert.equal(results.filter((r) => r.ok).length, 1);
  assert.deepEqual(db.rows, [db.sibling, db.foreign]);
});

test("failed, unconfirmed or mismatched deletes are sanitized and never retried", async () => {
  for (const scenario of ["failed", "offline", "wrong"]) {
    const db = fixture(owner, scenario);
    const result = await db.del();
    assert.equal(result.ok, false);
    assert.doesNotMatch(result.message, /private|provider|connection/);
    assert.equal(db.requests.filter((r) => r.method === "DELETE").length, 1);
  }
});

test("deleting a CLOSED trade removes the last page and reduces the exact journal count", async () => {
  const db = fixture();
  db.rows[2] = {
    ...row,
    status: "CLOSED",
    closed_at: "2026-05-31T01:23:45.123+00:00",
    exit_price: "105000",
  };
  for (let i = 0; i < 24; i++)
    db.rows.unshift({ ...row, id: crypto.randomUUID() });
  const before = await readTradePage(db.client, owner, "2");
  assert.equal(before.kind, "ok");
  assert.equal(before.data.total, 26);
  assert.equal(before.data.trades[0].id, row.id);
  assert.equal((await db.del()).ok, true);
  assert.equal(
    (await readTradePage(db.client, owner, "2")).kind,
    "out-of-range",
  );
  const after = await readTradePage(db.client, owner, "1");
  assert.equal(after.kind, "ok");
  assert.equal(after.data.total, 25);
  assert.ok(after.data.trades.every((r) => r.id !== row.id));
});
