import Decimal from "decimal.js";

// The largest exact numerator has at most 28 + 16 + 38 digits.
// Extra division precision protects the final 8-place rounding boundary.
export const FinancialDecimal = Decimal.clone({
  precision: 128,
  rounding: Decimal.ROUND_HALF_UP,
});

export function canonicalUsdt(value: Decimal): string {
  const rounded = value.toDecimalPlaces(8, Decimal.ROUND_HALF_UP);
  return rounded.isZero() ? "0.00000000" : rounded.toFixed(8);
}
