"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { Trash2 } from "lucide-react";
import { useContext, useRef, useState } from "react";
import { deleteTrade } from "@/app/(terminal)/journal/actions";
import { Button } from "@/components/ui/button";
import { displayWib } from "@/lib/trades/display";
import type { TradeInput } from "@/types/trade";
import { TradeSaved } from "./journal-feedback";

type Selection = Pick<TradeInput, "symbol" | "side" | "status" | "openedAt"> & {
  id: string;
  updatedAt: string;
  grossPnl: string | null;
  previousPage: number | null;
};

export function DeleteTradeDialog({ trade }: { trade: Selection }) {
  const saved = useContext(TradeSaved);
  // Do not replace the selection or its version if the parent refreshes.
  const [selected, setSelected] = useState<Selection | null>(null);
  const [pending, setPending] = useState(false);
  const lock = useRef(false);
  const [error, setError] = useState("");

  async function confirm() {
    if (!selected || lock.current) return;
    lock.current = true;
    setPending(true);
    setError("");
    try {
      const result = await deleteTrade(selected.id, selected.updatedAt);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      setSelected(null);
      saved("Trade deleted.", selected.previousPage);
    } catch {
      setError(
        "Could not confirm deletion. Check the journal before trying again.",
      );
    } finally {
      lock.current = false;
      setPending(false);
    }
  }

  return (
    <Dialog.Root
      open={selected !== null}
      onOpenChange={(open) => {
        if (lock.current) return;
        setError("");
        setSelected(open ? trade : null);
      }}
    >
      <Dialog.Trigger asChild>
        <Button
          variant="ghost"
          size="icon"
          title="Delete Trade"
          aria-label={`Delete ${trade.symbol} ${trade.side} trade opened ${displayWib(trade.openedAt)}`}
          className="size-8 hover:bg-destructive/10 hover:text-destructive"
        >
          <Trash2 aria-hidden />
        </Button>
      </Dialog.Trigger>
      {selected && (
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-40 bg-black/65" />
          <Dialog.Content
            role="alertdialog"
            className="fixed top-1/2 left-1/2 z-50 max-h-[94dvh] w-[min(28rem,calc(100%_-_1.5rem))] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-xl border border-border bg-card p-5 shadow-xl outline-none"
          >
            <Dialog.Title className="flex items-center gap-2 text-lg font-semibold">
              <Trash2 aria-hidden className="size-5 text-destructive" />
              Delete this trade?
            </Dialog.Title>
            <Dialog.Description className="mt-2 text-sm leading-relaxed text-muted-foreground">
              This permanently removes the selected trade from your journal and
              future performance calculations.{" "}
              <strong className="font-medium text-foreground">
                This action cannot be undone.
              </strong>
            </Dialog.Description>
            <div className="my-5 space-y-2 rounded-lg border border-border bg-background p-4 text-sm tabular-nums">
              <div className="flex flex-wrap items-center gap-2">
                <strong className="wrap-anywhere">{selected.symbol}</strong>
                <span
                  className={
                    selected.side === "LONG" ? "text-positive" : "text-negative"
                  }
                >
                  {selected.side}
                </span>
                <span className="ml-auto rounded bg-muted px-2 py-1 text-xs">
                  {selected.status}
                </span>
              </div>
              <p className="flex flex-wrap justify-between gap-1">
                <span className="text-muted-foreground">Opened At</span>
                {displayWib(selected.openedAt)}
              </p>
              {selected.grossPnl !== null && (
                <p className="flex flex-wrap justify-between gap-1">
                  <span className="text-muted-foreground">Gross P&amp;L</span>
                  <span className="wrap-anywhere">
                    {selected.grossPnl} USDT
                  </span>
                </p>
              )}
            </div>
            {error && (
              <p role="alert" className="mb-4 text-sm text-negative">
                {error}
              </p>
            )}
            <div className="flex flex-wrap justify-end gap-2">
              <Dialog.Close asChild>
                <Button variant="outline" disabled={pending}>
                  Cancel
                </Button>
              </Dialog.Close>
              <Button
                disabled={pending}
                onClick={confirm}
                className="bg-destructive text-background hover:bg-destructive/90 disabled:hover:bg-destructive"
              >
                {pending ? "Deleting…" : "Delete Trade"}
              </Button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      )}
    </Dialog.Root>
  );
}
