import type { SupabaseClient } from "@supabase/supabase-js";
import { verifiedUserId } from "@/lib/supabase/claims";
import {
  TRADE_LIST_SELECT,
  fromTradeListRow,
  type TradeListRow,
} from "@/lib/trades/mapper";
import { strategyKey, type ReportFilters } from "./filters";

export type ReportingTrade = ReturnType<typeof fromTradeListRow>;
export type ReadResult<T> =
  | { kind: "ok"; data: T }
  | { kind: "unauthenticated" | "unavailable" | "inconsistent" };
const batchSize = 500;
class Changed extends Error {}

async function scan(
  client: SupabaseClient,
  owner: string,
  filters: ReportFilters,
) {
  const { bounds, symbol, direction, strategy } = filters;
  function select(columns: string, count = false) {
    const q = client
      .from("trades")
      .select(columns, count ? { count: "exact" } : {})
      .eq("user_id", owner)
      .eq("status", "CLOSED");
    if (bounds.start)
      q.gte("closed_at", bounds.start).lt("closed_at", bounds.end);
    if (symbol) q.eq("symbol", symbol);
    if (direction) q.eq("side", direction);
    return q;
  }
  // Detect count changes and ordinary in-place corrections without counting every cursor suffix.
  async function marker() {
    const { data, count, error } = await select("id,updated_at", true)
      .order("updated_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(1)
      .abortSignal(AbortSignal.timeout(15000))
      .overrideTypes<{ id: string; updated_at: string }[], { merge: false }>();
    if (
      error ||
      !Array.isArray(data) ||
      count === null ||
      !Number.isSafeInteger(count) ||
      count < 0 ||
      data.length !== Math.min(count, 1)
    )
      throw new Error();
    if (count && (!data[0].id || !data[0].updated_at)) throw new Error();
    return { count, id: data[0]?.id, version: data[0]?.updated_at };
  }
  const before = await marker();
  const seen = new Set<string>();
  const trades: ReportingTrade[] = [];
  let cursor: { time: string; id: string } | undefined;
  let sawMarker = false;
  while (seen.size < before.count) {
    const q = select(TRADE_LIST_SELECT)
      .order("closed_at")
      .order("id")
      .limit(batchSize);
    if (cursor) {
      const { time, id } = cursor;
      q.or(`closed_at.gt.${time},and(closed_at.eq.${time},id.gt.${id})`);
    }
    const { data, error } = await q
      .abortSignal(AbortSignal.timeout(15000))
      .overrideTypes<TradeListRow[], { merge: false }>();
    if (error || !Array.isArray(data)) throw new Error();
    // A lower server row cap may yield a short page. Only the exact count ends the scan.
    if (
      !data.length ||
      data.length > batchSize ||
      seen.size + data.length > before.count
    )
      throw new Changed();
    for (const row of data) {
      if (
        row.user_id !== owner ||
        row.status !== "CLOSED" ||
        typeof row.id !== "string" ||
        !/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/.test(row.id)
      )
        throw new Error();
      const trade = fromTradeListRow(row);
      if (trade.result.status !== "CLOSED") throw new Error();
      const time = trade.result.closedAt;
      if (
        (bounds.start && (time < bounds.start || time >= bounds.end)) ||
        (symbol && trade.input.symbol !== symbol) ||
        (direction && trade.input.side !== direction)
      )
        throw new Error();
      if (
        seen.has(row.id) ||
        (cursor &&
          (time < cursor.time || (time === cursor.time && row.id <= cursor.id)))
      )
        throw new Changed();
      seen.add(row.id);
      if (row.id === before.id && row.updated_at === before.version)
        sawMarker = true;
      cursor = { id: row.id, time };
      if (
        strategy === undefined ||
        strategy === strategyKey(trade.input.strategy)
      )
        trades.push(trade);
    }
  }
  if (before.count) {
    const after = await marker();
    if (
      !sawMarker ||
      before.count !== after.count ||
      before.id !== after.id ||
      before.version !== after.version
    )
      throw new Changed();
  }
  return trades;
}

export async function readClosedTrades(
  client: SupabaseClient,
  filters: ReportFilters,
): Promise<ReadResult<ReportingTrade[]>> {
  const owner = await verifiedUserId(client);
  if (!owner) return { kind: "unauthenticated" };
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      return { kind: "ok", data: await scan(client, owner, filters) };
    } catch (error) {
      if (!(error instanceof Changed)) return { kind: "unavailable" };
    }
  }
  return { kind: "inconsistent" };
}

export async function readOpenCount(
  client: SupabaseClient,
): Promise<ReadResult<number>> {
  const owner = await verifiedUserId(client);
  if (!owner) return { kind: "unauthenticated" };
  try {
    const { count, error } = await client
      .from("trades")
      .select("id", { head: true, count: "exact" })
      .eq("user_id", owner)
      .eq("status", "OPEN")
      .abortSignal(AbortSignal.timeout(15000));
    if (error || count === null || !Number.isSafeInteger(count) || count < 0)
      return { kind: "unavailable" };
    return { kind: "ok", data: count };
  } catch {
    return { kind: "unavailable" };
  }
}
