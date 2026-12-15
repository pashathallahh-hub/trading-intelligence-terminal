"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { Eye, Pencil, CircleCheck, X } from "lucide-react";
import { TradeSaved } from "./journal-feedback";
import { useContext, useRef, useState, type FormEvent } from "react";
import {
  closeTrade,
  editTrade,
  viewTrade,
} from "@/app/(terminal)/journal/actions";
import { calculateTrade } from "@/calculations/trade";
import { Button } from "@/components/ui/button";
import { toJakartaLocal } from "@/lib/trades/datetime";
import { formatDecimal, displayWib } from "@/lib/trades/display";
import type { TradeStatus } from "@/types/trade";
import { validateClose } from "@/validation/close-trade";
import {
  validateTradeForm,
  type TradePreview,
  type TradeErrors,
} from "@/validation/create-trade";
import { TradeDetails, type Detail } from "./trade-details";
import { TradeFields, Field, FinancialPreview } from "./trade-fields";

const actions = { View: Eye, Edit: Pencil, Close: CircleCheck };
type Mode = keyof typeof actions;

export function TradeActions({
  id,
  symbol,
  status,
}: {
  id: string;
  symbol: string;
  status: TradeStatus;
}) {
  const saved = useContext(TradeSaved);
  const [mode, setMode] = useState<Mode | null>(null);
  const [trade, setTrade] = useState<Detail | null>(null);
  const [preview, setPreview] = useState<TradePreview>({});
  const [errors, setErrors] = useState<TradeErrors>({});
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);

  const lock = useRef(false);
  const request = useRef(0);
  const buttons = useRef<HTMLDivElement | null>(null);
  const trigger = useRef<HTMLButtonElement | null>(null);
  const closing = mode === "Close";
  const historical = trade?.input.status === "CLOSED";
  const editable = trade && mode !== "View" && !(closing && historical);

  async function open(action: Mode, button: HTMLButtonElement) {
    trigger.current = button;
    const seq = ++request.current;
    setMode(action);
    setTrade(null);
    setErrors({});
    setMessage("");

    try {
      const data = await viewTrade(id);
      if (seq !== request.current) return;
      if (!data) throw new Error();
      setPreview(calculateTrade(data.input));
      setTrade(data);
      if (action === "Close" && data.input.status === "CLOSED")
        setMessage("This trade has already been closed. Refresh the journal.");
    } catch {
      if (seq === request.current)
        setMessage(
          "Could not load this trade. Refresh the journal and try again.",
        );
    }
  }

  function validate(form: FormData, record: Detail) {
    return closing
      ? validateClose(form, record.input)
      : validateTradeForm(form);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (lock.current || !editable || !trade) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const result = validate(data, trade);
    setErrors(result.errors);
    if (!result.input) {
      setMessage("Check the highlighted fields.");
      form
        .querySelector<HTMLElement>(`[name="${Object.keys(result.errors)[0]}"]`)
        ?.focus();
      return;
    }
    if (historical && !data.has("confirmHistory")) {
      setMessage("Confirm the historical correction before saving.");
      form.querySelector<HTMLInputElement>('[name="confirmHistory"]')?.focus();
      return;
    }
    lock.current = true;
    setPending(true);
    setMessage("");
    try {
      const save = closing ? closeTrade : editTrade;
      const response = await save(id, trade.updatedAt, data);
      if (!response.ok) {
        setErrors(response.errors ?? {});
        setMessage(response.message);
        return;
      }
      setMode(null);
      saved(closing ? "Trade closed." : "Trade updated.", response.page);
    } catch {
      setMessage(
        "Could not confirm changes. Check trade history before retrying.",
      );
    } finally {
      lock.current = false;
      setPending(false);
    }
  }

  return (
    <Dialog.Root
      open={!!mode}
      onOpenChange={(next) => {
        if (!next && !lock.current) {
          request.current++;
          setMode(null);
        }
      }}
    >
      <div ref={buttons} className="flex items-center gap-0.5">
        {(Object.keys(actions) as Mode[]).map((action) => {
          if (action === "Close" && status !== "OPEN") return null;
          const Icon = actions[action];
          return (
            <Button
              key={action}
              variant="ghost"
              size="icon"
              className="size-8"
              title={action + " Trade"}
              aria-label={action + " " + symbol + " trade"}
              aria-haspopup="dialog"
              onClick={(e) => open(action, e.currentTarget)}
            >
              <Icon aria-hidden />
            </Button>
          );
        })}
      </div>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/65" />
        <Dialog.Content
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            const button = trigger.current;
            if (button?.isConnected) button.focus();
            else buttons.current?.querySelector("button")?.focus();
          }}
          className="fixed top-1/2 left-1/2 z-50 flex max-h-[94dvh] w-[min(46rem,calc(100%_-_1.5rem))] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-xl border border-border bg-card shadow-xl outline-none"
        >
          <header className="relative border-b border-border px-5 py-4 pr-14">
            <Dialog.Title className="text-lg font-semibold">
              {mode === "View" ? "Trade Details" : mode + " Trade"}
            </Dialog.Title>
            <Dialog.Description className="mt-1 text-xs text-muted-foreground">
              Amounts in USDT · Times in WIB (UTC+7)
            </Dialog.Description>
            <Dialog.Close asChild>
              <Button
                disabled={pending}
                className="absolute top-3 right-3"
                variant="ghost"
                size="icon"
                aria-label="Dismiss dialog"
              >
                <X />
              </Button>
            </Dialog.Close>
          </header>
          <form
            noValidate
            autoComplete="off"
            aria-busy={pending}
            className="flex min-h-0 flex-col"
            onSubmit={submit}
            onChange={(e) => {
              if (!trade) return;
              const result = validate(new FormData(e.currentTarget), trade);
              setPreview(result.preview);
              if (Object.keys(errors).length) setErrors(result.errors);
              setMessage("");
            }}
          >
            <div className="min-h-0 overflow-y-auto overscroll-contain">
              <fieldset disabled={pending} className="min-w-0 space-y-4 p-5">
                {!trade && !message && (
                  <p role="status" className="text-sm text-muted-foreground">
                    Loading trade…
                  </p>
                )}
                {trade &&
                  (!editable ? (
                    <TradeDetails trade={trade} />
                  ) : closing ? (
                    <>
                      <div className="space-y-1 text-sm wrap-anywhere">
                        <strong>
                          {trade.input.symbol} · {trade.input.side}
                        </strong>
                        <p className="text-xs text-muted-foreground">
                          Entry {formatDecimal(trade.input.entryPrice)} · Opened{" "}
                          {displayWib(trade.input.openedAt)}
                        </p>
                      </div>
                      <div className="grid gap-4 sm:grid-cols-2">
                        <Field
                          label="Average Exit Price"
                          name="exitPrice"
                          inputMode="decimal"
                          error={errors.exitPrice}
                        />
                        <Field
                          label="Closed At"
                          unit="WIB"
                          name="closedAt"
                          type="datetime-local"
                          step="any"
                          error={errors.closedAt}
                        />
                      </div>
                      <FinancialPreview
                        closed
                        preview={{
                          ...calculateTrade(trade.input),
                          ...preview,
                          grossPnlUsdt: preview.grossPnlUsdt,
                        }}
                      />
                      <p className="text-sm text-muted-foreground">
                        This closes the entire position. A closed trade cannot
                        be reopened.
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="text-xs text-muted-foreground">
                        Correct the original entry values only. Margin and
                        leverage refer to the opening position.
                      </p>
                      <TradeFields
                        original={trade.input}
                        closed={historical}
                        openedAt={toJakartaLocal(trade.input.openedAt)}
                        errors={errors}
                        preview={preview}
                      />
                      {historical && (
                        <label className="flex items-start gap-3 rounded-md border border-primary/30 bg-primary/5 p-3 text-sm">
                          <input
                            className="mt-1 accent-primary"
                            type="checkbox"
                            name="confirmHistory"
                            required
                            value="yes"
                          />
                          I confirm this historical correction. It may change
                          gross P&amp;L and future performance analytics.
                        </label>
                      )}
                    </>
                  ))}
              </fieldset>
            </div>
            <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-border px-5 py-3">
              {message && (
                <p
                  role="alert"
                  className="mr-auto basis-full text-xs text-negative sm:flex-1"
                >
                  {message}
                </p>
              )}
              <Dialog.Close asChild>
                <Button variant="outline" disabled={pending}>
                  {editable ? "Cancel" : "Done"}
                </Button>
              </Dialog.Close>
              {editable && (
                <Button type="submit" disabled={pending}>
                  {pending
                    ? "Saving…"
                    : closing
                      ? "Close Trade"
                      : "Save Changes"}
                </Button>
              )}
            </footer>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
