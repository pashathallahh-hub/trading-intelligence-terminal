import type { SupabaseClient } from "@supabase/supabase-js";
import { summarizeRealized } from "@/calculations/performance";
import { toJakartaLocal } from "@/lib/trades/datetime";
import type { TradeResult } from "@/types/trade";
import {
  reportFilters,
  strategyKey,
  type ReportRequest,
  type ReportFilters,
} from "./filters";
import { monthKeys, overviewMonths } from "./periods";
import { readClosedTrades, type ReportingTrade } from "./queries";

type Bucket = { label: string; results: TradeResult[] };
type Groups = Map<string | null, Bucket>;
function add(
  groups: Groups,
  key: string | null,
  label: string,
  result: TradeResult,
) {
  const bucket = groups.get(key);
  if (!bucket) groups.set(key, { label, results: [result] });
  else {
    bucket.results.push(result);
    // Stable spelling even when database order changes.
    if (label < bucket.label) bucket.label = label;
  }
}
function summarizeGroup(key: string | null, { label, results }: Bucket) {
  const {
    closedTrades,
    wins,
    losses,
    breakevens,
    totalGrossPnlUsdt,
    winRatePercent,
    profitFactor,
    maxDrawdownUsdt,
  } = summarizeRealized(results);
  return {
    key,
    label,
    closedTrades,
    wins,
    losses,
    breakevens,
    totalGrossPnlUsdt,
    winRatePercent,
    profitFactor,
    maxDrawdownUsdt,
  };
}
function breakdown(groups: Groups) {
  return [...groups]
    .sort(([a], [b]) =>
      a === b ? 0 : a === null ? 1 : b === null ? -1 : a < b ? -1 : 1,
    )
    .map(([key, bucket]) => summarizeGroup(key, bucket));
}

// Input is the complete, verified selection in ascending (closed_at, id) order.
export function aggregateReport(
  trades: readonly ReportingTrade[],
  filters: ReportFilters,
  scope: ReportRequest["scope"],
  now: Date,
) {
  const directions: Groups = new Map(
    ["LONG", "SHORT"].map((side) => [side, { label: side, results: [] }]),
  );
  const symbols: Groups = new Map(),
    strategies: Groups = new Map(),
    months = new Map<string, Bucket>();
  const results: TradeResult[] = [];
  for (const { input, result } of trades) {
    if (result.status !== "CLOSED")
      throw new Error("Invalid reporting dataset");
    results.push(result);
    add(directions, input.side, input.side, result);
    add(symbols, input.symbol, input.symbol, result);
    add(
      strategies,
      strategyKey(input.strategy),
      input.strategy?.trim() || "Unassigned",
      result,
    );
    const month = toJakartaLocal(result.closedAt).slice(0, 7);
    add(months, month, month, result);
  }
  const { start, end } = filters.bounds;
  const observed = [...months.keys()];
  const keys =
    scope === "overview"
      ? overviewMonths(now)
      : start
        ? monthKeys(
            toJakartaLocal(start).slice(0, 7),
            toJakartaLocal(new Date(Date.parse(end) - 1).toISOString()).slice(
              0,
              7,
            ),
          )
        : observed.length
          ? monthKeys(observed[0], observed[observed.length - 1])
          : [];
  const monthly = keys.map((key) => {
    const bucket = months.get(key);
    return {
      month: key,
      closedTrades: bucket?.results.length ?? 0,
      totalGrossPnlUsdt: bucket
        ? summarizeRealized(bucket.results).totalGrossPnlUsdt
        : null,
    };
  });
  const recent = trades
    .slice(-5)
    .reverse()
    .map(({ id, input, result }) => ({
      id,
      symbol: input.symbol,
      side: input.side,
      strategy: input.strategy ?? null,
      closedAt: input.closedAt,
      grossPnlUsdt: result.grossPnlUsdt,
    }));
  return {
    summary: summarizeRealized(results),
    monthly,
    recent,
    byDirection: breakdown(directions),
    bySymbol: breakdown(symbols),
    byStrategy: breakdown(strategies),
  };
}

export async function loadReport(
  client: SupabaseClient,
  request: ReportRequest,
  now = new Date(),
) {
  let filters: ReportFilters;
  try {
    filters = reportFilters(request, now);
  } catch {
    return { kind: "invalid-filters" } as const;
  }
  const rows = await readClosedTrades(client, filters);
  if (rows.kind !== "ok") return rows;
  try {
    return {
      kind: "ok",
      data: aggregateReport(rows.data, filters, request.scope, now),
    } as const;
  } catch {
    return { kind: "unavailable" } as const;
  }
}
