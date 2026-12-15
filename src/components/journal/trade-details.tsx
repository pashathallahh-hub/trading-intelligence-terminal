import { calculateTrade } from "@/calculations/trade";
import { displayWib, formatDecimal } from "@/lib/trades/display";
import type { JournalTrade } from "@/types/journal";
import { cn } from "@/lib/utils";

export type Detail = Pick<JournalTrade, "input" | "createdAt" | "updatedAt">;

export function TradeDetails({ trade }: { trade: Detail }) {
  const { input, createdAt, updatedAt } = trade;
  const result = calculateTrade(input);
  const fields = [
    ["Symbol", input.symbol],
    ["Direction", input.side],
    ["Status", input.status],
    ["Initial Margin", formatDecimal(input.initialMarginUsdt)],
    ["Leverage", input.leverage + "×"],
    ["Position Value", formatDecimal(result.positionValueUsdt)],
    ["Entry Price", formatDecimal(input.entryPrice)],
    ["Stop Loss", input.stopLoss && formatDecimal(input.stopLoss)],
    ["Take Profit", input.takeProfit && formatDecimal(input.takeProfit)],
    ["Opened At", displayWib(input.openedAt)],
    ["Base Asset Quantity", result.baseAssetQuantity],
    ...(input.status === "CLOSED" && result.status === "CLOSED"
      ? [
          ["Exit Price", formatDecimal(input.exitPrice)],
          ["Closed At", displayWib(input.closedAt)],
          [
            "Gross P&L",
            (result.outcome === "WIN" ? "+" : "") + result.grossPnlUsdt,
          ],
          ["Outcome", result.outcome],
        ]
      : []),
    ["Strategy", input.strategy],
    ["Notes", input.notes],
    ["Created At", displayWib(createdAt)],
    ["Updated At", displayWib(updatedAt)],
  ];
  return (
    <dl className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-3">
      {fields.map(([label, value]) => (
        <div
          key={label}
          className={cn(
            "min-w-0",
            label === "Notes" && "col-span-full border-y border-border py-3",
            label === "Updated At" && "sm:col-span-2",
          )}
        >
          <dt className="mb-1 text-xs text-muted-foreground">{label}</dt>
          <dd
            className={cn(
              "whitespace-pre-wrap wrap-anywhere tabular-nums",
              (label === "Gross P&L" || label === "Outcome") &&
                (result.outcome === "WIN"
                  ? "text-positive"
                  : result.outcome === "LOSS"
                    ? "text-negative"
                    : ""),
            )}
          >
            {value || "—"}
          </dd>
        </div>
      ))}
    </dl>
  );
}
