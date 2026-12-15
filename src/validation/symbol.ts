// Manual symbol format only. No exchange listing lookup.
export function normalizeSymbol(value: string): string {
  if (typeof value !== "string") throw new TypeError("symbol is required");
  const symbol = value
    .trim()
    .replace(/[a-z]/g, (letter) => letter.toUpperCase());
  if (!/^[\p{L}\p{N}]+USDT$/u.test(symbol)) {
    throw new TypeError(
      "symbol must be a base asset followed by USDT without separators",
    );
  }
  return symbol;
}
