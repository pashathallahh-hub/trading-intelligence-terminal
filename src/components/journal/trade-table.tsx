import { ArrowLeftRight, BookOpen } from "lucide-react";

import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import {
  Table,
  TableBody,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";

import type { TradePage } from "@/lib/trades/queries";
import { TradeRows } from "./trade-rows";
import { JournalPagination } from "./journal-pagination";

type Column = { label: string; numeric?: boolean };
const recentColumns: Column[] = [
  { label: "Symbol" },
  { label: "Direction" },
  { label: "Strategy" },
  { label: "Closed at" },
  { label: "Net P&L", numeric: true },
];

const journalColumns: Column[] = [
  { label: "Symbol" },
  { label: "Direction" },
  { label: "Status" },
  { label: "Actions" },
  { label: "Gross P&L", numeric: true },
  { label: "Initial Margin", numeric: true },
  { label: "Leverage", numeric: true },
  { label: "Position Value", numeric: true },
  { label: "Entry Price", numeric: true },
  { label: "Exit Price", numeric: true },
  { label: "Strategy" },
  { label: "Opened At" },
  { label: "Closed At" },
];

type TableProps =
  { recent: true; history?: never } | { recent?: false; history: TradePage };

export function TradeTable({ recent, history }: TableProps) {
  const title = recent ? "Recent trades" : "Trade history";
  const description = recent
    ? "Your latest closed positions."
    : "Amounts in USDT · Times in WIB (UTC+7)";
  const columns = recent ? recentColumns : journalColumns;

  return (
    <section aria-labelledby="trade-table-title">
      <Card>
        <header className="px-4 py-4 sm:px-5">
          <h2 id="trade-table-title" className="text-sm font-semibold">
            {title}
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">{description}</p>
          {history && history.total > 0 && (
            <p className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground @min-[68rem]/main:hidden">
              <ArrowLeftRight aria-hidden="true" className="size-3.5" />
              Scroll sideways for more columns
            </p>
          )}
        </header>
        <div
          role="region"
          aria-label={`${title} table`}
          tabIndex={0}
          className="overflow-x-auto border-t border-border focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
        >
          <Table className={recent ? "min-w-[27rem]" : "min-w-[43rem]"}>
            <caption className="sr-only">{title}</caption>
            <TableHeader className="bg-background/35">
              <TableRow>
                {columns.map(({ label, numeric }) => (
                  <TableHead
                    key={label}
                    className={cn(
                      numeric && "text-right",
                      !recent && "h-14 px-3",
                      !recent &&
                        label === "Symbol" &&
                        "sticky left-0 border-r border-border bg-background",
                    )}
                  >
                    {label}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {history && (
                <TradeRows trades={history.trades} page={history.page} />
              )}
            </TableBody>
          </Table>
        </div>
        {history && history.total > 0 ? (
          <JournalPagination page={history.page} total={history.total} />
        ) : (
          <EmptyState
            icon={BookOpen}
            title={recent ? "No closed trades yet" : "No trades recorded"}
            description={
              recent
                ? "Closed trades you record in the journal will appear here."
                : "Your manually entered positions will appear here."
            }
            className="py-6 sm:py-7"
          />
        )}
      </Card>
    </section>
  );
}
