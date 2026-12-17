// Run each size in its own process for an independent high-water mark.
import assert from "node:assert/strict";
import { fixture } from "./fixture";
import { reconcile } from "./reconcile";
import { reportFilters } from "../../src/lib/performance/filters";
import { readClosedTrades } from "../../src/lib/performance/queries";
import { aggregateReport } from "../../src/lib/performance/report";
import { FinancialDecimal } from "../../src/calculations/decimal";

async function measure(n: number) {
  assert.ok([1000, 10000, 100000].includes(n));
  const db = fixture(n);
  const now = new Date("2026-12-15T00:00Z");
  const filters = reportFilters({ scope: "analytics" }, now);
  const start = performance.now();
  const result = await readClosedTrades(db.client, filters);
  const fetched = performance.now();
  assert.equal(result.kind, "ok");
  assert.deepEqual(db.stats(), { markers: 2, batches: n / 500 });
  const report = aggregateReport(result.data, filters, "analytics", now);
  const aggregated = performance.now();
  const peak = process.resourceUsage().maxRSS;
  reconcile(report, result.data);
  // Each four-row cycle represents +5, -2, 0, +4 USDT.
  assert.equal(
    report.summary.totalGrossPnlUsdt,
    new FinancialDecimal(n).div(4).times(7).toFixed(8),
  );
  assert.equal(report.summary.events.length, n);
  console.log({
    n,
    ...db.stats(),
    retrievalMs: Math.round(fetched - start),
    aggregationMs: Math.round(aggregated - fetched),
    peakKiB: peak,
    total: report.summary.totalGrossPnlUsdt,
  });
}
void measure(Number(process.argv[2]));
