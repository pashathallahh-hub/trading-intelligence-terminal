import { AlertCircle, LoaderCircle } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { JournalResult } from "@/lib/trades/queries";
import { TradeTable } from "./trade-table";
import { RetryButton } from "./retry-button";

export function JournalLoading() {
  return (
    <Card className="flex min-h-60 items-center justify-center">
      <p
        role="status"
        className="flex items-center gap-2 text-sm text-muted-foreground"
      >
        <LoaderCircle
          aria-hidden="true"
          className="size-4 motion-safe:animate-spin"
        />
        Loading trade history…
      </p>
    </Card>
  );
}

const messages = {
  expired: "Your session expired. Sign in to view your trades.",
  unavailable: "The trade database is unavailable. Try again in a moment.",
  failed: "We couldn’t load your trade history. Please try again.",
  "out-of-range": "This page is outside your trade history.",
};

export function JournalHistory({ result }: { result: JournalResult }) {
  if (result.kind === "ok") return <TradeTable history={result.data} />;
  return (
    <Card className="flex min-h-60 flex-col items-center justify-center gap-4 p-6 text-center">
      <AlertCircle aria-hidden="true" className="size-6 text-primary" />
      <p role="alert" className="text-sm">
        {messages[result.kind]}
      </p>
      {result.kind === "expired" ? (
        <Button asChild>
          <Link href="/login">Sign in</Link>
        </Button>
      ) : result.kind === "out-of-range" ? (
        <Button asChild variant="outline">
          <Link href="/journal">Go to first page</Link>
        </Button>
      ) : (
        <RetryButton />
      )}
    </Card>
  );
}
