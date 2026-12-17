import assert from "node:assert/strict";
import { test } from "node:test";
import { fixture, sample, owner } from "./fixture";
import { reconcile } from "./reconcile";
import { loadReport, aggregateReport } from "../../src/lib/performance/report";
import { reportFilters } from "../../src/lib/performance/filters";
import {
  readClosedTrades,
  readOpenCount,
} from "../../src/lib/performance/queries";

const now = new Date("2026-06-01T00:00Z");
const filters = reportFilters({ scope: "analytics" }, now);
async function analytics(db: ReturnType<typeof fixture>, search = "") {
  const result = await loadReport(
    db.client,
    { scope: "analytics", search },
    now,
  );
  assert.equal(result.kind, "ok");
  return result.data;
}
test("empty or OPEN-only history has no realized metrics, OPEN count uses a separate HEAD", async () => {
  for (const open of [0, 9]) {
    const db = fixture(0, { open });
    const r = await analytics(db);
    assert.equal(r.summary.closedTrades, 0);
    assert.equal(r.summary.winRatePercent, null);
    assert.equal(r.summary.profitFactor, null);
    assert.equal(r.summary.maxDrawdownUsdt, null);
    assert.deepEqual(r.summary.events, []);
    assert.deepEqual(await readOpenCount(db.client), {
      kind: "ok",
      data: open,
    });
    assert.equal(db.requests[0].get("status"), "eq.CLOSED");
    assert.equal(db.requests[1].get("status"), "eq.OPEN");
    assert.equal(db.requests[1].get("select"), "id");
    assert.equal(db.requests[1].get("user_id"), "eq." + owner);
  }
});

test("only wins, losses and breakevens retain distinct zero and unavailable ratios", async () => {
  for (const [i, rate, factor] of [
    [0, "100", null],
    [1, "0", "0"],
    [2, "0", null],
  ] as const) {
    const r = await analytics(fixture(1, { row: () => sample(i) }));
    assert.equal(r.summary.winRatePercent, rate);
    assert.equal(r.summary.profitFactor, factor);
  }
});
test("all-time reports reconcile with individual canonical values and each group", async () => {
  const db = fixture(1004);
  const rows = await readClosedTrades(db.client, filters);
  assert.equal(rows.kind, "ok");
  const full = aggregateReport(rows.data, filters, "analytics", now);
  reconcile(full, rows.data);
  const overview = await loadReport(db.client, { scope: "overview" }, now);
  assert.equal(overview.kind, "ok");
  assert.deepEqual(overview.data.summary, full.summary);
  reconcile(overview.data, rows.data);
  assert.equal(full.summary.winRatePercent, "50");
  assert.equal(full.summary.profitFactor, "4.5");
  assert.equal(full.byDirection[0].winRatePercent, "50");
  assert.equal(
    full.byStrategy.find((g) => g.key === "range")?.winRatePercent,
    "100",
  );
  assert.equal(full.recent.length, 5);
  assert.equal(full.recent[0].grossPnlUsdt, "4.00000000");
});
test("case and whitespace normalize without changing source labels or colliding with literal Unassigned", async () => {
  const values = [" swing ", "Swing", "SWING", null, "", "  ", "Unassigned"];
  const db = fixture(values.length, {
    row: (i) => ({ ...sample(i), strategy: values[i] }),
  });
  const r = await analytics(db);
  assert.equal(r.byStrategy.length, 3);
  assert.equal(r.byStrategy.find((x) => x.key === null)?.closedTrades, 3);
  assert.equal(r.byStrategy.find((x) => x.key === "swing")?.label, "SWING");
  assert.equal(
    (await analytics(db, "strategy=unassigned")).summary.closedTrades,
    3,
  );
  assert.equal(
    (await analytics(db, "strategy=name%3AUnassigned")).summary.closedTrades,
    1,
  );
  const swing = await analytics(db, "strategy=name%3ASwing");
  assert.equal(swing.summary.closedTrades, 3);
  assert.equal(swing.recent[2].strategy, " swing ");
});

test("custom WIB periods apply all database predicates, reset the peak and fill empty months", async () => {
  const dates = [
    "2025-12-31T17:00:00.000Z",
    "2026-02-28T17:00:00Z",
    "2026-03-31T16:59:59.999Z",
  ];
  const db = fixture(3, {
    row: (i) => ({
      ...sample(i),
      closed_at: dates[i],
      symbol: "BTCUSDT",
      side: "LONG",
      strategy: " Test ",
      exit_price: ["95", "100", "110"][i],
    }),
  });
  const r = await analytics(
    db,
    "period=custom&from=2026-01-01&to=2026-03-31&direction=LONG&symbol=btcusdt&strategy=name:test",
  );
  for (const q of db.requests) {
    assert.deepEqual(q.getAll("closed_at"), [
      "gte.2025-12-31T17:00:00.000Z",
      "lt.2026-03-31T17:00:00.000Z",
    ]);
    assert.equal(q.get("symbol"), "eq.BTCUSDT");
    assert.equal(q.get("side"), "eq.LONG");
  }
  assert.deepEqual(
    r.monthly.map((m) => [m.month, m.closedTrades, m.totalGrossPnlUsdt]),
    [
      ["2026-01", 1, "-5.00000000"],
      ["2026-02", 0, null],
      ["2026-03", 2, "10.00000000"],
    ],
  );
  assert.equal(r.summary.events[0].drawdownUsdt, "5.00000000");
  assert.equal(r.summary.maxDrawdownUsdt, "5.00000000");
  assert.equal(r.summary.events.at(-1)?.drawdownUsdt, "0.00000000");
  const flat = await analytics(
    fixture(1, { row: () => sample(2) }),
    "period=this-year",
  );
  assert.equal(flat.monthly[0].totalGrossPnlUsdt, "0.00000000");
  assert.equal(flat.monthly[1].totalGrossPnlUsdt, null);
});

test("cursor spans equal timestamps, counts individual trades and produces one event with stable recent IDs", async () => {
  const time = "2026-01-01T00:00:00.000Z";
  const db = fixture(1001, { row: (i) => ({ ...sample(i), closed_at: time }) });
  const r = await analytics(db);
  assert.equal(r.summary.events.length, 1);
  assert.equal(r.summary.closedTrades, 1001);
  assert.deepEqual(
    r.recent.map((t) => t.id),
    [1000, 999, 998, 997, 996].map((i) => sample(i).id),
  );
  assert.deepEqual(db.stats(), { markers: 2, batches: 3 });
  for (const q of db.requests.slice(1, -1)) {
    assert.equal(q.get("limit"), "500");
    assert.equal(q.get("order"), "closed_at.asc,id.asc");
    assert.equal(q.get("user_id"), "eq." + owner);
    assert.equal(q.get("status"), "eq.CLOSED");
    assert.match(
      q.get("select") ?? "",
      /initial_margin_usdt::text,leverage::text,entry_price::text,exit_price::text/,
    );
  }
  assert.equal(
    db.requests[2].get("or"),
    `(closed_at.gt.${time},and(closed_at.eq.${time},id.gt.${sample(499).id}))`,
  );
});
test("lower row cap, tiny price differences and exact timestamp transport", async () => {
  const db = fixture(63, {
    cap: 20,
    row: (i) => ({
      ...sample(i),
      entry_price: "100.000000000000000001",
      exit_price: "100.000000000000000002",
      initial_margin_usdt: "10000000000000000000",
    }),
  });
  const rows = await readClosedTrades(db.client, filters);
  assert.equal(rows.kind, "ok");
  assert.equal(db.stats().batches, 4);
  assert.equal(rows.data.length, 63);
  assert.equal(rows.data[0].input.entryPrice, "100.000000000000000001");
  assert.equal(rows.data[0].updatedAt, sample(0).updated_at);
  assert.equal(rows.data[0].result.grossPnlUsdt, "0.50000000");
});
test("reject unauthenticated and malformed requests before accessing data", async () => {
  const db = fixture(3, { signedOut: true });
  assert.equal(
    (await readClosedTrades(db.client, filters)).kind,
    "unauthenticated",
  );
  assert.equal((await readOpenCount(db.client)).kind, "unauthenticated");
  assert.equal(
    (
      await loadReport(db.client, {
        scope: "analytics",
        search: "direction=BAD",
      })
    ).kind,
    "invalid-filters",
  );
  assert.equal(db.requests.length, 0);
});
test("owner mismatch, OPEN leakage, numeric JSON, invalid IDs and interrupted reads return no report", async () => {
  for (const changes of [
    { user_id: crypto.randomUUID() },
    { status: "OPEN" },
    { entry_price: 100 },
    { id: "" },
    null,
  ]) {
    const db = fixture(501, {
      change: (page, start) => {
        if (start) {
          if (!changes) throw new Error("private details");
          Object.assign(page[0], changes);
        }
      },
    });
    assert.deepEqual(await loadReport(db.client, { scope: "analytics" }), {
      kind: "unavailable",
    });
  }
});
test("duplicates, truncated scans, changed counts and missing counts never publish partial results", async () => {
  for (const db of [
    fixture(501, {
      change: (p, start) => {
        if (start) p[0] = sample(499);
      },
    }),
    fixture(501, {
      change: (p, start) => {
        if (start) p.splice(0);
      },
    }),
    fixture(4, { marker: (i) => (i % 2 ? 4 : 5) }),
    fixture(4, { marker: () => null }),
  ]) {
    const result = await loadReport(db.client, { scope: "analytics" });
    assert.notEqual(result.kind, "ok");
    assert.ok(!("data" in result));
  }
});
test("a changed marker causes one fresh scan, never concatenating two attempts", async () => {
  const db = fixture(6, { marker: (i) => (i === 2 ? 7 : 6) });
  assert.equal((await analytics(db)).summary.closedTrades, 6);
  assert.deepEqual(db.stats(), { markers: 4, batches: 2 });
});

test("a correction with unchanged row count invalidates the previous scan", async () => {
  let revision = 0;
  const db = fixture(3, {
    row: (i) => ({
      ...sample(i),
      updated_at:
        revision === 0
          ? sample(i).updated_at
          : "2026-12-01T01:00:00.123457+00:00",
      exit_price: revision === 0 ? "105" : "100",
    }),
    change: () => {
      revision++;
    },
  });
  const r = await analytics(db);
  assert.equal(r.summary.breakevens, 3);
  assert.deepEqual(db.stats(), { markers: 4, batches: 2 });
});

test("Jakarta year rollover and compact coverage stay independent of overview totals", async () => {
  const db = fixture(2, {
    row: (i) => ({
      ...sample(i),
      closed_at: i ? "2025-12-31T17:00:00Z" : "2025-12-31T16:59:59.999Z",
    }),
  });
  const all = await analytics(db);
  assert.deepEqual(
    all.monthly.map((x) => x.month),
    ["2025-12", "2026-01"],
  );
  const overview = await loadReport(
    db.client,
    { scope: "overview" },
    new Date("2026-12-10T00:00:00Z"),
  );
  assert.equal(overview.kind, "ok");
  assert.equal(
    overview.data.summary.totalGrossPnlUsdt,
    all.summary.totalGrossPnlUsdt,
  );
  assert.equal(overview.data.monthly.length, 12);
  assert.equal(overview.data.monthly[0].totalGrossPnlUsdt, "-2.00000000");
  assert.equal(overview.data.monthly[1].totalGrossPnlUsdt, null);
});
