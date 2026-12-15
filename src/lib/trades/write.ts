import type { SupabaseClient } from "@supabase/supabase-js";
import { FinancialDecimal } from "@/calculations/decimal";
import type { TradeRow } from "@/types/journal";
import type { TradeInput } from "@/types/trade";
import { PAGE_SIZE } from "./queries";
import { fromTradeRow } from "./mapper";
export function matches(row: TradeRow, owner: string, expected: TradeInput) {
  const { id, userId, input } = fromTradeRow(row);
  // PostgreSQL pads decimal scales and may serialize the same instant with an offset.
  for (const field of [
    "initialMarginUsdt",
    "entryPrice",
    "exitPrice",
    "takeProfit",
    "stopLoss",
  ] as const) {
    const a = input[field],
      b = expected[field];
    if (
      a == null || b == null
        ? (a ?? null) !== (b ?? null)
        : !new FinancialDecimal(a).eq(b)
    )
      return false;
  }
  return (
    /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(id) &&
    userId === owner &&
    row.symbol === expected.symbol &&
    input.side === expected.side &&
    input.status === expected.status &&
    input.leverage === expected.leverage &&
    input.strategy === expected.strategy &&
    input.notes === expected.notes &&
    Date.parse(input.openedAt) === Date.parse(expected.openedAt) &&
    (!input.closedAt ||
      (!!expected.closedAt &&
        Date.parse(input.closedAt) === Date.parse(expected.closedAt)))
  );
}

// Locate backdated entries in the same descending (opened_at, id) order as the journal.
// A failed count must never turn a confirmed insertion into a retry.
export async function journalPage(
  client: SupabaseClient,
  owner: string,
  opened: string,
  id: string,
) {
  try {
    const { count, error } = await client
      .from("trades")
      .select("id", { count: "exact", head: true })
      .eq("user_id", owner)
      .or(`opened_at.gt.${opened},and(opened_at.eq.${opened},id.gt.${id})`)
      .abortSignal(AbortSignal.timeout(5000));
    if (!error && count !== null && Number.isSafeInteger(count) && count >= 0) {
      return Math.floor(count / PAGE_SIZE) + 1;
    }
  } catch {
    // The journal will still refresh the current page.
  }
  return null;
}
