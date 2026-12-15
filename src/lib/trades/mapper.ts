import { calculateTrade } from "@/calculations/trade";
import type { JournalTrade, TradeFields, TradeRow } from "@/types/journal";
import type { TradeInput } from "@/types/trade";
import { parseLeverage } from "@/validation/leverage";
import { normalizeSymbol } from "@/validation/symbol";

// Cast before JSON serialization. Calling String() on a JS number is too late.
export const TRADE_LIST_SELECT = `
  id, user_id, symbol, side, initial_margin_usdt::text, leverage::text,
  entry_price::text, exit_price::text, status, opened_at, closed_at, strategy, updated_at
`;
export const TRADE_SELECT = `
  ${TRADE_LIST_SELECT}, stop_loss::text, take_profit::text, notes, created_at
`;

function optionalText(field: string, value: string | null) {
  if (value !== null && typeof value !== "string") {
    throw new TypeError(`${field} must be text or null`);
  }
  return value;
}

function databaseLeverage(text: string) {
  // Unscaled NUMERIC can return "5.00" even with the integer-only constraint.
  if (typeof text !== "string") throw new TypeError("leverage must be text");
  return parseLeverage(text.replace(/\.0+$/, ""));
}

export type TradeListRow = Omit<
  TradeRow,
  "stop_loss" | "take_profit" | "notes" | "created_at"
>;

function listInput(row: TradeListRow): TradeInput {
  for (const field of ["id", "user_id", "updated_at"] as const) {
    if (typeof row[field] !== "string" || !row[field]) {
      throw new TypeError(`${field} is required`);
    }
  }
  const entry = {
    symbol: normalizeSymbol(row.symbol),
    side: row.side,
    initialMarginUsdt: row.initial_margin_usdt,
    leverage: databaseLeverage(row.leverage),
    entryPrice: row.entry_price,
    openedAt: row.opened_at,
    strategy: optionalText("strategy", row.strategy),
  };

  if (
    row.status === "OPEN" &&
    row.exit_price === null &&
    row.closed_at === null
  ) {
    return { ...entry, status: "OPEN", exitPrice: null, closedAt: null };
  } else if (
    row.status === "CLOSED" &&
    row.exit_price != null &&
    row.closed_at != null
  ) {
    return {
      ...entry,
      status: "CLOSED",
      exitPrice: row.exit_price,
      closedAt: row.closed_at,
    };
  }
  throw new TypeError("status, exit_price and closed_at are inconsistent");
}

export function fromTradeListRow(row: TradeListRow) {
  const input = listInput(row);
  return {
    id: row.id,
    updatedAt: row.updated_at,
    input,
    result: calculateTrade(input),
  };
}

export function fromTradeRow(row: TradeRow): JournalTrade {
  if (typeof row.created_at !== "string" || !row.created_at) {
    throw new TypeError("created_at is required");
  }
  const input = {
    ...listInput(row),
    stopLoss: optionalText("stop_loss", row.stop_loss),
    takeProfit: optionalText("take_profit", row.take_profit),
    notes: optionalText("notes", row.notes),
  };
  calculateTrade(input);
  return {
    id: row.id,
    userId: row.user_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    input,
  };
}

export function toTradeFields(input: TradeInput): TradeFields {
  calculateTrade(input);
  return {
    symbol: normalizeSymbol(input.symbol),
    side: input.side,
    initial_margin_usdt: input.initialMarginUsdt,
    leverage: input.leverage,
    entry_price: input.entryPrice,
    exit_price: input.exitPrice ?? null,
    stop_loss: input.stopLoss ?? null,
    take_profit: input.takeProfit ?? null,
    status: input.status,
    opened_at: input.openedAt,
    closed_at: input.closedAt ?? null,
    strategy: optionalText("strategy", input.strategy ?? null),
    notes: optionalText("notes", input.notes ?? null),
  };
}
