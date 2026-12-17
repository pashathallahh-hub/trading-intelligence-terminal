import { FinancialDecimal } from "@/calculations/decimal";
import { formatDecimal, formatUsdt } from "@/lib/trades/display";

export function Pnl({ value }: { value: string }) {
  const amount = new FinancialDecimal(value);
  const positive = amount.gt(0);
  return (
    <span
      title={formatDecimal(value) + " USDT"}
      className={
        positive ? "text-positive" : amount.lt(0) ? "text-negative" : undefined
      }
    >
      {positive ? "+" : ""}
      {formatUsdt(value)}
    </span>
  );
}
