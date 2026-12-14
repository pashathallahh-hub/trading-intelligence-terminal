import { BookOpen } from "lucide-react";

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

const recentColumns = [
  { label: "Symbol" },
  { label: "Direction" },
  { label: "Strategy" },
  { label: "Closed at" },
  { label: "Net P&L", numeric: true },
];

const journalColumns = [
  { label: "Symbol" },
  { label: "Direction" },
  { label: "Status" },
  { label: "Strategy" },
  { label: "Opened at" },
  { label: "Closed at" },
  { label: "Net P&L", numeric: true },
];

export function TradeTable({ recent = false }: { recent?: boolean }) {
  const title = recent ? "Recent trades" : "Trade history";
  const description = recent
    ? "Your latest closed positions."
    : "Positions and results from your journal.";
  const columns = recent ? recentColumns : journalColumns;

  return (
    <section aria-labelledby="trade-table-title">
      <Card>
        <header className="px-4 py-4 sm:px-5">
          <h2 id="trade-table-title" className="text-sm font-semibold">
            {title}
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">{description}</p>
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
                    className={cn(numeric && "text-right")}
                  >
                    {label}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody />
          </Table>
        </div>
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
      </Card>
    </section>
  );
}
