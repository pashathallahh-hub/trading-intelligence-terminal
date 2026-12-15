import {
  calculateExposure,
  calculatePositionValue,
  calculateTrade,
  positiveDecimal,
} from "@/calculations/trade";
import { fromJakartaLocal } from "@/lib/trades/datetime";
import type { TradeInput, TradeResult } from "@/types/trade";
import { parseLeverage } from "./leverage";
import { normalizeSymbol } from "./symbol";

type Field = keyof TradeInput;
export type TradeErrors = Partial<Record<Field, string>>;
export type TradePreview = Partial<
  Pick<
    TradeResult,
    "positionValueUsdt" | "baseAssetQuantity" | "grossPnlUsdt" | "outcome"
  >
>;

// Read only form fields. Neither ownership nor calculated values come from the form.
export function validateTradeForm(form: FormData) {
  const errors: TradeErrors = {};
  function read(field: Field) {
    const values = form.getAll(field);
    if (!values.length) return "";
    if (
      values.length !== 1 ||
      typeof values[0] !== "string" ||
      values[0].includes("\0")
    ) {
      errors[field] = "Enter a single text value.";
      return "";
    }
    return values[0].trim();
  }
  function parse<T>(
    field: Field,
    convert: (text: string) => T,
    message: string,
  ) {
    try {
      return convert(read(field));
    } catch {
      errors[field] = message;
      return undefined;
    }
  }
  function amount(
    field:
      | "initialMarginUsdt"
      | "entryPrice"
      | "exitPrice"
      | "stopLoss"
      | "takeProfit",
  ) {
    const scale = field === "initialMarginUsdt" ? 8 : 18;
    return parse(
      field,
      (text) => {
        if (!text && (field === "stopLoss" || field === "takeProfit"))
          return null;
        positiveDecimal(field, text, scale);
        return text;
      },
      `Enter a positive decimal with up to 20 whole digits and ${scale} decimal places.`,
    );
  }
  const symbol = parse(
    "symbol",
    normalizeSymbol,
    "Enter a symbol ending in USDT without spaces or separators.",
  );
  const side = read("side");
  const status = read("status");
  if (side !== "LONG" && side !== "SHORT") errors.side = "Select a direction.";
  if (status !== "OPEN" && status !== "CLOSED")
    errors.status = "Select a status.";
  const initialMarginUsdt = amount("initialMarginUsdt");
  const leverage = parse(
    "leverage",
    parseLeverage,
    "Enter a whole number from 1 to 2,147,483,647.",
  );
  const entryPrice = amount("entryPrice");
  const stopLoss = amount("stopLoss");
  const takeProfit = amount("takeProfit");
  const strategy = read("strategy") || null;
  const notes = read("notes") || null;
  const dateError = "Enter a valid date and time in WIB.";
  function wib(text: string) {
    const utc = fromJakartaLocal(text);
    if (utc.startsWith("0000") || utc.startsWith("-"))
      throw new RangeError(dateError);
    return utc;
  }
  const openedAt = parse("openedAt", wib, dateError);
  const closedAt =
    status === "CLOSED" ? parse("closedAt", wib, dateError) : undefined;
  const exitPrice = status === "CLOSED" ? amount("exitPrice") : undefined;
  if (status === "OPEN" && (form.has("exitPrice") || form.has("closedAt"))) {
    errors.status = "Open trades cannot contain exit information.";
  }
  if (openedAt && closedAt && closedAt < openedAt) {
    errors.closedAt = "Close time must be at or after opening.";
  }

  if (
    Object.keys(errors).length ||
    !symbol ||
    !initialMarginUsdt ||
    !leverage ||
    !entryPrice ||
    !openedAt ||
    (side !== "LONG" && side !== "SHORT")
  ) {
    // Show the available exposure even before all fields have been filled in.
    let preview: TradePreview = {};
    if (initialMarginUsdt && leverage) {
      const position = { initialMarginUsdt, leverage };
      preview = entryPrice
        ? calculateExposure({ ...position, entryPrice })
        : { positionValueUsdt: calculatePositionValue(position).toFixed() };
    }
    return { errors, preview, input: null };
  }
  const entry = {
    symbol,
    side,
    initialMarginUsdt,
    leverage,
    entryPrice,
    openedAt,
    stopLoss,
    takeProfit,
    strategy,
    notes,
  } satisfies Omit<TradeInput, "status">;
  let input: TradeInput;
  if (status === "CLOSED" && exitPrice && closedAt) {
    input = { ...entry, status, exitPrice, closedAt };
  } else if (status === "OPEN") {
    input = { ...entry, status };
  } else {
    return { errors, preview: {}, input: null };
  }
  return { errors, preview: calculateTrade(input), input };
}
