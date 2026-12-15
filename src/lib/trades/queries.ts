import type { SupabaseClient } from "@supabase/supabase-js";
import type { JournalTrade, TradeRow } from "@/types/journal";
import {
  fromTradeListRow,
  fromTradeRow,
  TRADE_LIST_SELECT,
  TRADE_SELECT,
  type TradeListRow,
} from "./mapper";

export const PAGE_SIZE = 25;
export type TradePage = {
  trades: ReturnType<typeof fromTradeListRow>[];
  page: number;
  total: number;
};

type ReadFailure = { kind: "expired" | "unavailable" | "failed" };
type ReadResult<T> = { kind: "ok"; data: T } | ReadFailure;
export type JournalResult = ReadResult<TradePage> | { kind: "out-of-range" };

export function parsePage(raw: string | string[] | undefined): number {
  if (typeof raw !== "string" || !/^[1-9]\d*$/.test(raw)) return 1;
  const page = Number(raw);
  return Number.isSafeInteger(page * PAGE_SIZE) ? page : 1;
}

function failure(status: number): ReadFailure {
  if (status === 401) return { kind: "expired" };
  if (status === 0 || status >= 500) return { kind: "unavailable" };
  return { kind: "failed" };
}

// The server repository supplies the verified owner. Check the response too,
// before returning any trade data to the caller.
function checkOwner(row: TradeListRow, owner: string) {
  if (row.user_id !== owner) throw new Error("Unexpected trade owner");
}

export async function readTradePage(
  client: SupabaseClient,
  owner: string,
  rawPage?: string | string[],
): Promise<JournalResult> {
  const page = parsePage(rawPage);
  const start = (page - 1) * PAGE_SIZE;
  try {
    const { data, error, status, count } = await client
      .from("trades")
      .select(TRADE_LIST_SELECT, { count: "exact" })
      .eq("user_id", owner)
      .order("opened_at", { ascending: false })
      .order("id", { ascending: false })
      .range(start, start + PAGE_SIZE - 1)
      .abortSignal(AbortSignal.timeout(15000))
      .overrideTypes<TradeListRow[], { merge: false }>();

    // PostgREST can return a 416 without a parseable error body.
    if (page > 1 && status === 416) return { kind: "out-of-range" };
    if (error || status >= 400) return failure(status);
    if (
      !Array.isArray(data) ||
      count === null ||
      !Number.isSafeInteger(count) ||
      count < 0
    )
      return { kind: "failed" };
    if (page > 1 && start >= count && !data.length)
      return { kind: "out-of-range" };
    // Don't present a partial response (e.g. a lower API row limit) as a full page.
    if (data.length !== Math.min(count - start, PAGE_SIZE))
      return { kind: "failed" };
    const trades = data.map((row) => {
      checkOwner(row, owner);
      return fromTradeListRow(row);
    });
    return { kind: "ok", data: { trades, page, total: count } };
  } catch {
    // Transport and validation errors must never expose the provider response.
    return { kind: "failed" };
  }
}

export async function readTradeById(
  client: SupabaseClient,
  owner: string,
  id: string,
): Promise<ReadResult<JournalTrade | null>> {
  if (!/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(id))
    return { kind: "ok", data: null };
  try {
    const { data, error, status } = await client
      .from("trades")
      .select(TRADE_SELECT)
      .eq("user_id", owner)
      .eq("id", id)
      .abortSignal(AbortSignal.timeout(15000))
      .maybeSingle()
      .overrideTypes<TradeRow | null, { merge: false }>();
    if (error) return failure(status);
    if (data === null) return { kind: "ok", data: null };
    checkOwner(data, owner);
    if (data.id !== id.toLowerCase()) return { kind: "failed" };
    return { kind: "ok", data: fromTradeRow(data) };
  } catch {
    return { kind: "failed" };
  }
}
