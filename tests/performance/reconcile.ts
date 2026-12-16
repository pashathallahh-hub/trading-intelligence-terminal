import assert from "node:assert/strict";
import {
  FinancialDecimal,
  canonicalUsdt,
} from "../../src/calculations/decimal";
import type { ReportingTrade } from "../../src/lib/performance/queries";
import type { aggregateReport } from "../../src/lib/performance/report";

export function reconcile(
  report: ReturnType<typeof aggregateReport>,
  rows: ReportingTrade[],
  sameMonths = true,
) {
  const { summary: s } = report;
  const sum = (amounts: (string | null)[]) =>
    canonicalUsdt(
      amounts.reduce((a, v) => a.plus(v ?? "0"), new FinancialDecimal(0)),
    );
  assert.equal(s.closedTrades, rows.length);
  assert.equal(s.closedTrades, s.wins + s.losses + s.breakevens);
  assert.equal(
    s.totalGrossPnlUsdt,
    sum(rows.map((t) => t.result.grossPnlUsdt)),
  );
  assert.equal(
    s.totalGrossPnlUsdt,
    s.events.at(-1)?.cumulativeGrossPnlUsdt ?? "0.00000000",
  );
  for (const groups of [
    report.byDirection,
    report.byStrategy,
    report.bySymbol,
    ...(sameMonths ? [report.monthly] : []),
  ]) {
    assert.equal(
      s.closedTrades,
      groups.reduce((a, g) => a + g.closedTrades, 0),
    );
    assert.equal(
      s.totalGrossPnlUsdt,
      sum(groups.map((g) => g.totalGrossPnlUsdt)),
    );
  }
}
