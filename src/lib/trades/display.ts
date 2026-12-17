import { FinancialDecimal } from "@/calculations/decimal";
import { toJakartaLocal } from "./datetime";

export function decimalInput(value?: string | null) {
  return value == null ? "" : new FinancialDecimal(value).toFixed();
}

// Prices and detail values retain every significant decimal place.
export function formatDecimal(value: string) {
  const [whole, fraction] = decimalInput(value).split(".");
  return (
    whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",") +
    (fraction ? "." + fraction : "")
  );
}

export function formatUsdt(value: string) {
  const amount = new FinancialDecimal(value);
  const rounded = amount.toDecimalPlaces(1);
  return formatDecimal((rounded.isZero() ? amount : rounded).toFixed());
}

export function displayWib(value: string) {
  // Audit timestamps may have microseconds. Convert whole seconds only.
  const fraction = value.match(/\.\d+(?=Z|[+-]\d\d:\d\d$)/)?.[0] ?? "";
  const whole = toJakartaLocal(value.replace(fraction, "")).slice(0, 19);
  return (
    whole.replace("T", " ") +
    fraction.replace(/0+$/, "").replace(/\.$/, "") +
    " WIB"
  );
}
