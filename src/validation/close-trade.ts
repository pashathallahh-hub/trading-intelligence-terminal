import { calculateTrade, positiveDecimal } from "@/calculations/trade";
import { fromJakartaLocal } from "@/lib/trades/datetime";
import type { TradeInput } from "@/types/trade";
import type { TradeErrors } from "./create-trade";

export function validateClose(form: FormData, original: TradeInput) {
  const errors: TradeErrors = {};
  const read = (name: string) => {
    const values = form.getAll(name);
    return values.length === 1 && typeof values[0] === "string"
      ? values[0].trim()
      : "";
  };
  const exitPrice = read("exitPrice");
  try {
    positiveDecimal("exitPrice", exitPrice, 18);
  } catch {
    errors.exitPrice =
      "Enter a positive price with up to 20 whole digits and 18 decimal places.";
  }
  let closedAt = "";
  try {
    closedAt = fromJakartaLocal(read("closedAt"));
    if (Date.parse(closedAt) < Date.parse(original.openedAt))
      errors.closedAt = "Close time must be at or after opening.";
  } catch {
    errors.closedAt = "Enter a valid closing date and time in WIB.";
  }
  if (original.status !== "OPEN")
    errors.status = "This trade is already closed.";
  if (Object.keys(errors).length) return { errors, input: null, preview: {} };
  const input: TradeInput = {
    ...original,
    status: "CLOSED",
    exitPrice,
    closedAt,
  };
  return { errors, input, preview: calculateTrade(input) };
}
