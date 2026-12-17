import type { TradeDirection, TradeInput, TradeStatus } from "./trade";

// The write allowlist excludes the owner, generated columns and derived results.
export interface TradeFields {
  symbol: string;
  side: TradeDirection;
  initial_margin_usdt: string;
  leverage: number;
  entry_price: string;
  exit_price: string | null;
  stop_loss: string | null;
  take_profit: string | null;
  status: TradeStatus;
  opened_at: string;
  closed_at: string | null;
  strategy: string | null;
  notes: string | null;
}

// PostgREST projection with all six NUMERIC columns cast to text.
export interface TradeRow extends Omit<TradeFields, "leverage"> {
  id: string;
  user_id: string;
  leverage: string;
  created_at: string;
  updated_at: string;
}

export interface JournalTrade {
  readonly id: string;
  readonly userId: string;
  readonly createdAt: string;
  readonly updatedAt: string;
  input: TradeInput;
}
