"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { CheckCircle2, LoaderCircle, Plus, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { createTrade } from "@/app/(terminal)/journal/actions";
import { Button } from "@/components/ui/button";
import { toJakartaLocal } from "@/lib/trades/datetime";
import {
  validateTradeForm,
  type TradeErrors,
  type TradePreview,
} from "@/validation/create-trade";
import { TradeFields } from "./trade-fields";

export function AddTradeDialog() {
  const router = useRouter();
  const saving = useRef(false);
  const [open, setOpen] = useState(false);
  const [openedAt, setOpenedAt] = useState("");
  const [closed, setClosed] = useState(false);
  const [preview, setPreview] = useState<TradePreview>({});
  const [pending, setPending] = useState(false);
  const [errors, setErrors] = useState<TradeErrors>({});
  const [message, setMessage] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    if (!success) return;
    const timer = setTimeout(() => setSuccess(""), 6000);
    return () => clearTimeout(timer);
  }, [success]);

  function changeOpen(next: boolean) {
    if (saving.current) return;
    if (next) {
      setOpenedAt(toJakartaLocal(new Date().toISOString()).slice(0, 16));
      setClosed(false);
      setPreview({});
      setErrors({});
      setMessage("");
      setSuccess("");
    }
    setOpen(next);
  }

  function update(form: HTMLFormElement) {
    const data = new FormData(form);
    const isClosed = data.get("status") === "CLOSED";
    setClosed(isClosed);
    // During the change event the previous status's controls are still mounted.
    if (!isClosed) {
      data.delete("closedAt");
      data.delete("exitPrice");
    }
    const result = validateTradeForm(data);
    setPreview(result.preview);
    if (Object.keys(errors).length) setErrors(result.errors);
    setMessage("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving.current) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const validation = validateTradeForm(data);
    setErrors(validation.errors);
    if (!validation.input) {
      setMessage("Check the highlighted fields.");
      form
        .querySelector<HTMLElement>(
          `[name="${Object.keys(validation.errors)[0]}"]`,
        )
        ?.focus();
      return;
    }
    saving.current = true;
    setPending(true);
    setMessage("");
    try {
      const result = await createTrade(data);
      if (!result.ok) {
        setErrors(result.errors ?? {});
        setMessage(result.message);
        return;
      }
      setOpen(false);
      setSuccess(
        result.page === null
          ? "Trade saved. Could not locate its page."
          : "Trade saved.",
      );
      if (result.page !== null) {
        const destination =
          result.page === 1
            ? ("/journal" as const)
            : (`/journal?page=${result.page}` as const);
        if (location.pathname + location.search !== destination)
          router.replace(destination);
      }
    } catch {
      setMessage(
        "Could not confirm the save. Check trade history before trying again.",
      );
    } finally {
      saving.current = false;
      setPending(false);
    }
  }

  return (
    <Dialog.Root open={open} onOpenChange={changeOpen}>
      <Dialog.Trigger asChild>
        <Button>
          <Plus aria-hidden="true" />
          Add Trade
        </Button>
      </Dialog.Trigger>
      <div role="status" className="fixed right-4 bottom-4 z-40">
        {success && (
          <span className="flex items-center gap-2 rounded-lg border border-border bg-popover px-4 py-3 text-sm shadow-lg">
            <CheckCircle2 className="size-4 text-positive" />
            {success}
          </span>
        )}
      </div>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/65" />
        <Dialog.Content
          className="fixed top-1/2 left-1/2 z-50 flex max-h-[94dvh] w-[min(46rem,calc(100%_-_1.5rem))] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-xl border border-border bg-card shadow-xl outline-none"
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            document.getElementById("trade-symbol")?.focus();
          }}
        >
          <div className="relative border-b border-border px-4 py-4 sm:px-6">
            <Dialog.Title className="text-lg font-semibold tracking-tight">
              Add Trade
            </Dialog.Title>
            <Dialog.Description className="mt-1 pr-7 text-xs text-muted-foreground">
              Isolated margin · Prices in USDT · Times in WIB (UTC+7)
            </Dialog.Description>
            <Dialog.Close asChild>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Close dialog"
                disabled={pending}
                className="absolute top-3 right-3"
              >
                <X />
              </Button>
            </Dialog.Close>
          </div>
          <form
            autoComplete="off"
            noValidate
            onChange={(event) => update(event.currentTarget)}
            onSubmit={submit}
            aria-busy={pending}
            className="flex min-h-0 flex-col"
          >
            <div className="min-h-0 overflow-y-auto overscroll-contain">
              <fieldset
                disabled={pending}
                className="min-w-0 space-y-4 px-4 py-5 sm:px-6"
              >
                <TradeFields
                  closed={closed}
                  openedAt={openedAt}
                  errors={errors}
                  preview={preview}
                />
              </fieldset>
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border px-4 py-3 sm:px-6">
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
                  Cancel
                </Button>
              </Dialog.Close>
              <Button type="submit" disabled={pending}>
                {pending ? (
                  <>
                    <LoaderCircle aria-hidden className="animate-spin" />
                    Saving…
                  </>
                ) : (
                  "Save Trade"
                )}
              </Button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
