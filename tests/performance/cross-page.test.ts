import assert from "node:assert/strict";
import { test } from "node:test";
import { createClient } from "@supabase/supabase-js";
import {
  canonicalUsdt,
  FinancialDecimal,
} from "../../src/calculations/decimal";
import { summarizeRealized } from "../../src/calculations/performance";
import { readOpenCount } from "../../src/lib/performance/queries";
import { loadReport } from "../../src/lib/performance/report";
import { readTradePage, type TradePage } from "../../src/lib/trades/queries";
import type { TradeListRow } from "../../src/lib/trades/mapper";
import { owner, sample } from "./fixture";
import { reconcile } from "./reconcile";

const now = new Date("2026-03-14T17:00:00Z"); // March 15 in Jakarta
// Independent test transport: Journal and reports must query the same records.
// Keep ties in id order and span two Journal pages, including a prior year.
function dataset() {
  const rows: TradeListRow[] = Array.from({ length: 34 }, (_, i) => ({
    ...sample(i),
    closed_at:
      i === 0
        ? "2025-01-01T00:00:00Z"
        : i === 1
          ? "2025-12-31T16:59:59.999Z"
          : i === 2
            ? "2025-12-31T17:00:00Z"
            : i >= 31
              ? "2026-03-15T16:59:59.999Z"
              : new Date(Date.UTC(2026, 1, 12 + i, 17)).toISOString(),
    exit_price: i === 31 ? "100.00000001" : sample(i).exit_price,
  }));
  rows.push({ ...sample(34), closed_at: "2026-03-15T17:00:00Z" });
  for (const i of [35, 36])
    rows.push({
      ...sample(i),
      status: "OPEN",
      exit_price: null,
      closed_at: null,
    });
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
          const q = new URL(request.url).searchParams;
          assert.equal(q.get("user_id"), "eq." + owner);
          assert.ok(["GET", "HEAD"].includes(request.method));
          const selected = rows.filter(
            (row) =>
              (["symbol", "side", "status"] as const).every(
                (k) => !q.has(k) || q.get(k) === "eq." + row[k],
              ) &&
              q
                .getAll("closed_at")
                .every(
                  (condition) =>
                    row.closed_at &&
                    (condition.startsWith("gte.")
                      ? row.closed_at >= condition.slice(4)
                      : row.closed_at < condition.slice(3)),
                ),
          );
          const headers = { "content-range": "*/" + selected.length };
          if (request.method === "HEAD") return new Response(null, { headers });
          if (q.get("order")?.includes("desc")) selected.reverse();
          const offset = Number(q.get("offset"));
          return Response.json(
            selected.slice(offset, offset + Number(q.get("limit"))),
            { headers },
          );
        },
      },
    },
  );
  Object.assign(client.auth, {
    getClaims: async () => ({
      data: { claims: { sub: owner, role: "authenticated" } },
    }),
  });
  return client;
}

test("complete Journal reconciles to both reports, all presets, dimensions and WIB boundaries", async () => {
  const client = dataset();
  const trades: TradePage["trades"] = [];
  for (const page of ["1", "2"]) {
    const res = await readTradePage(client, owner, page);
    assert.equal(res.kind, "ok");
    trades.push(...res.data.trades);
  }
  assert.equal(trades.length, 37);
  const closed = trades.filter((t) => t.result.status === "CLOSED").reverse();
  assert.equal(closed.length, 35);
  assert.deepEqual(await readOpenCount(client), { kind: "ok", data: 2 });
  const overview = await loadReport(client, { scope: "overview" }, now);
  assert.equal(overview.kind, "ok");
  const months = overview.data.monthly;
  assert.equal(overview.data.summary.totalGrossPnlUsdt, "54.99999999");
  reconcile(overview.data, closed, false);
  assert.deepEqual(
    overview.data.recent.map((t) => t.id),
    closed
      .slice(-5)
      .reverse()
      .map((t) => t.id),
  );
  const day = (t: (typeof closed)[number]) =>
    new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Jakarta" }).format(
      new Date(t.input.closedAt!),
    );
  function checkMonths(monthly: typeof months, selection: typeof closed) {
    for (const m of monthly) {
      const rows = selection.filter((t) => day(t).startsWith(m.month));
      assert.equal(m.closedTrades, rows.length);
      assert.equal(
        m.totalGrossPnlUsdt,
        rows.length
          ? canonicalUsdt(
              rows.reduce(
                (sum, t) => sum.plus(t.result.grossPnlUsdt!),
                new FinancialDecimal(0),
              ),
            )
          : null,
      );
    }
  }
  checkMonths(months, closed);
  const cases: [
    string,
    string,
    string,
    (t: (typeof closed)[number]) => boolean,
  ][] = [
    ["", "", "9999", () => true],
    ["period=today", "2026-03-15", "2026-03-15", () => true],
    ["period=last-7", "2026-03-09", "2026-03-15", () => true],
    ["period=last-30", "2026-02-14", "2026-03-15", () => true],
    ["period=this-month", "2026-03-01", "2026-03-31", () => true],
    ["period=last-month", "2026-02-01", "2026-02-28", () => true],
    ["period=this-year", "2026-01-01", "2026-12-31", () => true],
    [
      "period=custom&from=2026-02-16&to=2026-03-15",
      "2026-02-16",
      "2026-03-15",
      () => true,
    ],
    ["symbol=ethusdt", "", "9999", (t) => t.input.symbol === "ETHUSDT"],
    ["direction=SHORT", "", "9999", (t) => t.input.side === "SHORT"],
    ["strategy=unassigned", "", "9999", (t) => !t.input.strategy?.trim()],
    [
      "strategy=name:Breakout",
      "",
      "9999",
      (t) => t.input.strategy?.trim().toLowerCase() === "breakout",
    ],
    [
      "period=this-month&direction=LONG&symbol=btcusdt&strategy=name:Breakout",
      "2026-03-01",
      "2026-03-31",
      (t) =>
        t.input.side === "LONG" &&
        t.input.symbol === "BTCUSDT" &&
        t.input.strategy?.trim().toLowerCase() === "breakout",
    ],
  ];
  for (const [search, start, end, match] of cases) {
    const selected = closed.filter(
      (t) => day(t) >= start && day(t) <= end && match(t),
    );
    assert.ok(selected.length, search);
    const result = await loadReport(
      client,
      { scope: "analytics", search },
      now,
    );
    assert.equal(result.kind, "ok", search);
    const data = result.data;
    reconcile(data, selected);
    checkMonths(data.monthly, selected);
    assert.deepEqual(
      data.summary,
      summarizeRealized(selected.map((t) => t.result)),
      search,
    );
    if (!search) assert.deepEqual(data.summary, overview.data.summary);
  }
  assert.deepEqual(
    await loadReport(client, { scope: "overview" }, now),
    overview,
  );
});
