export type TradeDirection = "LONG" | "SHORT";
export type TradeOutcome = "WIN" | "LOSS" | "BREAKEVEN";

export interface ExposureInput {
  initialMarginUsdt: string;
  leverage: number;
  entryPrice: string;
}

export interface CalculationOptions {
  maxLeverage?: number;
}

interface TradeEntry extends ExposureInput {
  symbol: string;
  side: TradeDirection;
  openedAt: string;
  stopLoss?: string | null;
  takeProfit?: string | null;
  strategy?: string | null;
  notes?: string | null;
}

export type TradeInput = TradeEntry &
  (
    | { status: "OPEN"; exitPrice?: null; closedAt?: null }
    | { status: "CLOSED"; exitPrice: string; closedAt: string }
  );

export type TradeStatus = TradeInput["status"];

export interface Exposure {
  positionValueUsdt: string;
  baseAssetQuantity: string;
}

export type TradeResult = Exposure &
  (
    | { status: "OPEN"; grossPnlUsdt: null; outcome: null }
    | {
        status: "CLOSED";
        closedAt: string;
        grossPnlUsdt: string;
        outcome: TradeOutcome;
      }
  );

export interface RealizedEvent {
  closedAt: string;
  grossPnlUsdt: string;
  cumulativeGrossPnlUsdt: string;
  drawdownUsdt: string;
}

export interface RealizedPerformance {
  closedTrades: number;
  wins: number;
  losses: number;
  breakevens: number;
  totalGrossPnlUsdt: string;
  winRatePercent: string | null;
  profitFactor: string | null;
  maxDrawdownUsdt: string | null;
  events: RealizedEvent[];
}
