import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { PAGE_SIZE, type TradePage } from "@/lib/trades/queries";

export function JournalPagination({
  page,
  total,
}: Pick<TradePage, "page" | "total">) {
  const pages = Math.ceil(total / PAGE_SIZE);
  const start = (page - 1) * PAGE_SIZE;
  return (
    <nav
      aria-label="Trade history pagination"
      className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-3 text-xs text-muted-foreground tabular-nums sm:px-5"
    >
      <span>
        {start + 1}–{Math.min(start + PAGE_SIZE, total)} of {total}{" "}
        {total === 1 ? "trade" : "trades"}
      </span>
      <div className="flex items-center gap-3">
        {page > 1 ? (
          <Button asChild size="icon" variant="outline">
            <Link
              aria-label="Previous page"
              href={{ pathname: "/journal", query: { page: page - 1 } }}
              prefetch={false}
            >
              <ChevronLeft />
            </Link>
          </Button>
        ) : (
          <Button
            disabled
            size="icon"
            variant="outline"
            aria-label="Previous page"
          >
            <ChevronLeft />
          </Button>
        )}
        <span>
          Page {page} of {pages}
        </span>
        {page < pages ? (
          <Button asChild size="icon" variant="outline">
            <Link
              aria-label="Next page"
              href={{ pathname: "/journal", query: { page: page + 1 } }}
              prefetch={false}
            >
              <ChevronRight />
            </Link>
          </Button>
        ) : (
          <Button disabled size="icon" variant="outline" aria-label="Next page">
            <ChevronRight />
          </Button>
        )}
      </div>
    </nav>
  );
}
