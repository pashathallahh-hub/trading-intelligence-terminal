// Storage ceiling, independent of any exchange-specific limit.
export const MAX_LEVERAGE = 2_147_483_647;

export function validateLeverage(value: number, field = "leverage"): number {
  if (!Number.isInteger(value) || value < 1 || value > MAX_LEVERAGE) {
    throw new RangeError(
      `${field} must be an integer from 1 to ${MAX_LEVERAGE}`,
    );
  }
  return value;
}

export function parseLeverage(text: string): number {
  // Converting first could round e.g. "5.000000000000000001" to 5.
  if (typeof text !== "string" || !/^\d+$/.test(text)) {
    throw new TypeError("leverage must contain only digits");
  }
  return validateLeverage(Number(text));
}
