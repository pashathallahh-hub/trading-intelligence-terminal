import type Decimal from "decimal.js";
import type { RealizedPerformance, TradeResult } from "@/types/trade";
import { FinancialDecimal, canonicalUsdt } from "./decimal";

// Pass the selected period's calculateTrade results. Each call starts at zero.
export function summarizeRealized(
  trades: readonly TradeResult[],
): RealizedPerformance {
  const byClose = new Map<string, Decimal>();
  const zero = new FinancialDecimal(0);
  let profit = zero;
  let loss = zero;
  let wins = 0;
  let losses = 0;
  let breakevens = 0;

  for (const trade of trades) {
    if (trade.status === "OPEN") continue;
    const pnl = new FinancialDecimal(trade.grossPnlUsdt);
    if (trade.outcome === "WIN") {
      wins++;
      profit = profit.plus(pnl);
    } else if (trade.outcome === "LOSS") {
      losses++;
      loss = loss.minus(pnl);
    } else {
      breakevens++;
    }
    const subtotal = byClose.get(trade.closedAt) ?? zero;
    byClose.set(trade.closedAt, subtotal.plus(pnl));
  }

  const closedTrades = wins + losses + breakevens;
  let cumulative = zero;
  let peak = zero;
  let maxDrawdown = zero;
  const events = [];
  // calculateTrade normalizes every close to UTC with millisecond precision.
  const ordered = [...byClose].sort(([a], [b]) => a.localeCompare(b));
  for (const [closedAt, amount] of ordered) {
    cumulative = cumulative.plus(amount);
    peak = FinancialDecimal.max(peak, cumulative);
    const drawdown = peak.minus(cumulative);
    maxDrawdown = FinancialDecimal.max(maxDrawdown, drawdown);
    events.push({
      closedAt,
      grossPnlUsdt: canonicalUsdt(amount),
      cumulativeGrossPnlUsdt: canonicalUsdt(cumulative),
      drawdownUsdt: canonicalUsdt(drawdown),
    });
  }

  return {
    closedTrades,
    wins,
    losses,
    breakevens,
    totalGrossPnlUsdt: canonicalUsdt(cumulative),
    winRatePercent: closedTrades
      ? new FinancialDecimal(wins).times(100).div(closedTrades).toFixed()
      : null,
    profitFactor: loss.isZero() ? null : profit.div(loss).toFixed(),
    maxDrawdownUsdt: closedTrades ? canonicalUsdt(maxDrawdown) : null,
    events,
  };
}
