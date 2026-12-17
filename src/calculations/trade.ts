import type {
  CalculationOptions,
  Exposure,
  ExposureInput,
  TradeInput,
  TradeResult,
} from "@/types/trade";
import { validateLeverage } from "@/validation/leverage";
import { normalizeSymbol } from "@/validation/symbol";
import { timestamp } from "@/validation/timestamp";
import { FinancialDecimal, canonicalUsdt } from "./decimal";

export function positiveDecimal(field: string, value: string, scale: number) {
  // Both NUMERIC(28,8) margins and NUMERIC(38,18) prices allow 20 whole digits.
  if (typeof value !== "string" || !/^\d+(?:\.\d+)?$/.test(value)) {
    throw new TypeError(`${field} must be a plain decimal string`);
  }
  const [whole, fraction = ""] = value.split(".");
  if (whole.replace(/^0+/, "").length > 20 || fraction.length > scale) {
    throw new RangeError(`${field} exceeds supported precision`);
  }
  const amount = new FinancialDecimal(value);
  if (!amount.gt(0)) {
    throw new RangeError(`${field} must be positive`);
  }
  return amount;
}

export function calculatePositionValue(
  input: Pick<ExposureInput, "initialMarginUsdt" | "leverage">,
  options: CalculationOptions = {},
) {
  validateLeverage(input.leverage, "leverage");
  if (options.maxLeverage !== undefined) {
    validateLeverage(options.maxLeverage, "maxLeverage");
    if (input.leverage > options.maxLeverage) {
      throw new RangeError("leverage exceeds the configured maximum");
    }
  }
  const margin = positiveDecimal(
    "initialMarginUsdt",
    input.initialMarginUsdt,
    8,
  );
  return margin.times(input.leverage);
}

function openingValues(input: ExposureInput, options: CalculationOptions) {
  const value = calculatePositionValue(input, options);
  const entry = positiveDecimal("entryPrice", input.entryPrice, 18);
  const exposure: Exposure = {
    positionValueUsdt: value.toFixed(),
    baseAssetQuantity: value.div(entry).toFixed(),
  };
  return { entry, value, exposure };
}

export function calculateExposure(
  input: ExposureInput,
  options: CalculationOptions = {},
): Exposure {
  return openingValues(input, options).exposure;
}

export function calculateTrade(
  trade: TradeInput,
  options: CalculationOptions = {},
): TradeResult {
  if (trade.status !== "OPEN" && trade.status !== "CLOSED") {
    throw new TypeError("status must be OPEN or CLOSED");
  }
  if (trade.side !== "LONG" && trade.side !== "SHORT") {
    throw new TypeError("side must be LONG or SHORT");
  }
  normalizeSymbol(trade.symbol);
  const opened = timestamp("openedAt", trade.openedAt);
  if (trade.stopLoss != null) positiveDecimal("stopLoss", trade.stopLoss, 18);
  if (trade.takeProfit != null)
    positiveDecimal("takeProfit", trade.takeProfit, 18);

  const { entry, value, exposure } = openingValues(trade, options);
  if (trade.status === "OPEN") {
    if (trade.exitPrice != null || trade.closedAt != null) {
      throw new TypeError("OPEN trades cannot have exitPrice or closedAt");
    }
    return { ...exposure, status: "OPEN", grossPnlUsdt: null, outcome: null };
  }

  const exit = positiveDecimal("exitPrice", trade.exitPrice, 18);
  const closed = timestamp("closedAt", trade.closedAt);
  if (closed < opened) {
    throw new RangeError("closedAt must be at or after openedAt");
  }

  const movement =
    trade.side === "LONG" ? exit.minus(entry) : entry.minus(exit);
  // Divide last so a recurring base quantity cannot affect a half-way result.
  const grossPnlUsdt = canonicalUsdt(value.times(movement).div(entry));
  const pnl = new FinancialDecimal(grossPnlUsdt);
  return {
    ...exposure,
    status: "CLOSED",
    closedAt: closed.toISOString(),
    grossPnlUsdt,
    outcome: pnl.isZero() ? "BREAKEVEN" : pnl.gt(0) ? "WIN" : "LOSS",
  };
}
