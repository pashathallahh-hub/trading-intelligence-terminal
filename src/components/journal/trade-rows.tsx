import { DeleteTradeDialog } from "./delete-trade-dialog";
import { formatDecimal, formatUsdt } from "@/lib/trades/display";
import { TradeActions } from "./trade-actions";
import { TableRow } from "@/components/ui/table";
import { toJakartaLocal } from "@/lib/trades/datetime";
import type { TradePage } from "@/lib/trades/queries";
import { cn } from "@/lib/utils";

type Trade = TradePage["trades"][number];

function Unavailable() {
  return (
    <span aria-label="Unavailable" className="text-muted-foreground">
      —
    </span>
  );
}

function TradeTime({ value }: { value?: string | null }) {
  if (!value) return <Unavailable />;
  const [date, time] = toJakartaLocal(value).split("T");
  return (
    <time dateTime={value}>
      {date}
      <span className="block text-xs text-muted-foreground">
        {time.replace(/\.000$/, "")}
      </span>
    </time>
  );
}

function signedPnl(result: Trade["result"]) {
  if (result.status === "OPEN") return null;
  return (
    (result.outcome === "WIN" ? "+" : "") + formatUsdt(result.grossPnlUsdt)
  );
}

function GrossPnl({ result }: Pick<Trade, "result">) {
  if (result.status === "OPEN") return <Unavailable />;
  const { outcome } = result;
  return (
    <span
      title={formatDecimal(result.grossPnlUsdt) + " USDT"}
      className={cn(
        "font-medium",
        outcome === "WIN" && "text-positive",
        outcome === "LOSS" && "text-negative",
      )}
    >
      {signedPnl(result)}
    </span>
  );
}

export function TradeRows({
  trades,
  page,
}: Pick<TradePage, "trades" | "page">) {
  const previousPage = page > 1 && trades.length === 1 ? page - 1 : null;
  return trades.map(({ id, input, result, updatedAt }) => (
    <TableRow
      key={id}
      className="group whitespace-nowrap text-[0.8125rem] tabular-nums last:border-0 hover:bg-muted/50 [&>td]:px-3 [&>td]:py-3"
    >
      <th
        scope="row"
        className="sticky left-0 max-w-44 truncate border-r border-border bg-card px-3 text-left font-semibold group-hover:bg-muted"
        title={input.symbol}
      >
        {input.symbol}
      </th>
      <td
        className={cn(
          "text-xs font-medium",
          input.side === "LONG" ? "text-positive" : "text-negative",
        )}
      >
        {input.side}
      </td>
      <td>
        <span
          className={cn(
            "inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[0.6875rem] font-medium",
            input.status === "OPEN"
              ? "bg-primary/10 text-primary"
              : "bg-muted text-muted-foreground",
          )}
        >
          {input.status}
        </span>
      </td>
      <td>
        <div className="flex items-center gap-0.5">
          <TradeActions id={id} symbol={input.symbol} status={input.status} />
          <DeleteTradeDialog
            trade={{
              id,
              updatedAt,
              symbol: input.symbol,
              side: input.side,
              status: input.status,
              openedAt: input.openedAt,
              grossPnl: signedPnl(result),
              previousPage,
            }}
          />
        </div>
      </td>
      <td className="text-right">
        <GrossPnl result={result} />
      </td>
      <td
        className="text-right"
        title={formatDecimal(input.initialMarginUsdt) + " USDT"}
      >
        {formatUsdt(input.initialMarginUsdt)}
      </td>
      <td className="text-right">{input.leverage}×</td>
      <td
        className="text-right"
        title={formatDecimal(result.positionValueUsdt) + " USDT"}
      >
        {formatUsdt(result.positionValueUsdt)}
      </td>
      <td className="text-right">{formatDecimal(input.entryPrice)}</td>
      <td className="text-right">
        {input.exitPrice ? formatDecimal(input.exitPrice) : <Unavailable />}
      </td>
      <td className="max-w-52 whitespace-normal wrap-anywhere">
        {input.strategy || <Unavailable />}
      </td>
      <td>
        <TradeTime value={input.openedAt} />
      </td>
      <td>
        <TradeTime value={input.closedAt} />
      </td>
    </TableRow>
  ));
}
