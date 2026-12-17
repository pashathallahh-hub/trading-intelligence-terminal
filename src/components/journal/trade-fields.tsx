import type { ComponentProps } from "react";
import { toJakartaLocal } from "@/lib/trades/datetime";
import { decimalInput } from "@/lib/trades/display";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { normalizeSymbol } from "@/validation/symbol";
import type { TradeInput } from "@/types/trade";
import type { TradeErrors, TradePreview } from "@/validation/create-trade";

function Hint({ name, error }: { name: string; error?: string }) {
  return (
    error && (
      <span className="mt-1 block text-xs text-negative" id={`error-${name}`}>
        {error}
      </span>
    )
  );
}

type FieldProps = ComponentProps<typeof Input> & {
  name: keyof TradeInput;
  label: string;
  error?: string;
  unit?: string;
};

export function Field({
  name,
  label,
  error,
  unit,
  className,
  required = true,
  ...props
}: FieldProps) {
  const common = {
    id: `trade-${name}`,
    name,
    required,
    "aria-invalid": !!error,
    "aria-describedby": error ? `error-${name}` : undefined,
    className: "bg-background tabular-nums aria-invalid:border-negative",
  };
  return (
    <div className={cn("min-w-0", className)}>
      <label htmlFor={common.id} className="mb-1.5 block text-xs font-medium">
        {label}
        {unit && <span className="text-muted-foreground"> ({unit})</span>}
        {!required && (
          <span className="ml-1 font-normal text-muted-foreground">
            Optional
          </span>
        )}
      </label>
      {name === "notes" ? (
        <textarea
          defaultValue={props.defaultValue}
          {...common}
          rows={2}
          className={cn(
            common.className,
            "block w-full resize-y rounded-md border border-input px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
          )}
        />
      ) : (
        <Input {...common} {...props} />
      )}
      <Hint name={name} error={error} />
    </div>
  );
}

function Selector({
  selected,
  name,
  error,
}: {
  selected?: string;
  name: "side" | "status";
  error?: string;
}) {
  const choices = name === "side" ? ["LONG", "SHORT"] : ["OPEN", "CLOSED"];
  return (
    <fieldset className="min-w-0">
      <legend className="mb-1.5 text-xs font-medium">
        {name === "side" ? "Direction" : "Status"}
      </legend>
      <div
        className={cn(
          "flex h-9 rounded-md border border-input bg-background p-0.5",
          error && "border-negative",
        )}
      >
        {choices.map((value) => (
          <label key={value} className="flex-1 cursor-pointer">
            <input
              className="peer sr-only"
              type="radio"
              name={name}
              value={value}
              defaultChecked={value === (selected ?? "OPEN")}
              required
              aria-describedby={error ? `error-${name}` : undefined}
            />
            <span
              className={cn(
                "flex h-full items-center justify-center rounded-sm text-xs font-medium text-muted-foreground hover:text-foreground peer-focus-visible:outline-2 peer-focus-visible:outline-ring",
                name === "status"
                  ? "peer-checked:bg-primary/15 peer-checked:text-primary"
                  : value === "LONG"
                    ? "peer-checked:bg-positive/15 peer-checked:text-positive"
                    : "peer-checked:bg-negative/15 peer-checked:text-negative",
              )}
            >
              {value}
            </span>
          </label>
        ))}
      </div>
      <Hint name={name} error={error} />
    </fieldset>
  );
}

function Quantity({ value }: { value?: string }) {
  if (!value || value.length <= 21) return value ?? "—";
  return (
    <details className="group">
      <summary className="cursor-pointer marker:text-muted-foreground">
        <span className="group-open:hidden">{value.slice(0, 18)}…</span>
        <span className="hidden text-xs text-muted-foreground group-open:inline">
          Full quantity
        </span>
      </summary>
      {value}
    </details>
  );
}

export function FinancialPreview({
  preview,
  closed,
}: {
  preview: TradePreview;
  closed: boolean;
}) {
  return (
    <dl
      aria-label="Trade preview"
      aria-live="polite"
      className={cn(
        "grid gap-3 rounded-lg border border-border bg-background px-4 py-3 text-xs text-muted-foreground [&_dd]:mt-1 [&_dd]:text-sm [&_dd]:font-semibold [&_dd]:wrap-anywhere [&_dd]:tabular-nums",
        closed ? "sm:grid-cols-3" : "sm:grid-cols-2",
      )}
    >
      <div>
        <dt>Position Value (USDT)</dt>
        <dd className="text-foreground">{preview.positionValueUsdt ?? "—"}</dd>
      </div>
      <div>
        <dt>Base Asset Quantity</dt>
        <dd className="text-foreground">
          <Quantity value={preview.baseAssetQuantity} />
        </dd>
      </div>
      {closed && (
        <div>
          <dt>Gross P&amp;L (USDT)</dt>
          <dd
            className={cn(
              "text-foreground",
              preview.outcome === "WIN" && "text-positive",
              preview.outcome === "LOSS" && "text-negative",
            )}
          >
            {preview.outcome === "WIN" ? "+" : ""}
            {preview.grossPnlUsdt ?? "—"}
          </dd>
        </div>
      )}
    </dl>
  );
}

export function TradeFields({
  original,
  closed,
  openedAt,
  errors,
  preview,
}: {
  closed: boolean;
  original?: TradeInput;
  openedAt: string;
  errors: TradeErrors;
  preview: TradePreview;
}) {
  return (
    <>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        <Field
          name="symbol"
          defaultValue={original?.symbol ?? ""}
          label="Symbol"
          placeholder="BTCUSDT"
          autoCapitalize="characters"
          onBlur={({ currentTarget }) => {
            try {
              currentTarget.value = normalizeSymbol(currentTarget.value);
            } catch {
              // Keep the original text visible for correction.
            }
          }}
          spellCheck={false}
          error={errors.symbol}
          className="col-span-2 sm:col-span-1"
        />
        <Selector selected={original?.side} name="side" error={errors.side} />
        {original ? (
          <Field
            name="status"
            label="Status"
            readOnly
            defaultValue={original.status}
          />
        ) : (
          <Selector name="status" error={errors.status} />
        )}
        <Field
          name="initialMarginUsdt"
          defaultValue={decimalInput(original?.initialMarginUsdt)}
          label="Initial Margin"
          unit="USDT"
          inputMode="decimal"
          error={errors.initialMarginUsdt}
        />
        <Field
          name="leverage"
          defaultValue={original?.leverage ?? ""}
          label="Leverage"
          unit="×"
          inputMode="numeric"
          error={errors.leverage}
        />
        <Field
          name="entryPrice"
          defaultValue={decimalInput(original?.entryPrice)}
          label="Entry Price"
          inputMode="decimal"
          error={errors.entryPrice}
          className="col-span-2 sm:col-span-1"
        />
        <Field
          name="openedAt"
          label="Opened At"
          unit="WIB"
          type="datetime-local"
          step="any"
          defaultValue={openedAt}
          error={errors.openedAt}
          className="col-span-2 sm:col-span-1"
        />
        <Field
          name="stopLoss"
          defaultValue={decimalInput(original?.stopLoss)}
          label="Stop Loss"
          required={false}
          inputMode="decimal"
          error={errors.stopLoss}
        />
        <Field
          name="takeProfit"
          defaultValue={decimalInput(original?.takeProfit)}
          label="Take Profit"
          required={false}
          inputMode="decimal"
          error={errors.takeProfit}
        />
        {closed && (
          <>
            <Field
              name="closedAt"
              defaultValue={
                original?.closedAt ? toJakartaLocal(original.closedAt) : ""
              }
              label="Closed At"
              unit="WIB"
              type="datetime-local"
              step="any"
              error={errors.closedAt}
              className="col-span-2 sm:col-span-1"
            />
            <Field
              name="exitPrice"
              defaultValue={decimalInput(original?.exitPrice)}
              label="Exit Price"
              inputMode="decimal"
              error={errors.exitPrice}
              className="col-span-2"
            />
          </>
        )}
      </div>
      <FinancialPreview closed={closed} preview={preview} />
      <Field
        name="strategy"
        defaultValue={original?.strategy ?? ""}
        label="Strategy"
        required={false}
        error={errors.strategy}
      />
      <Field
        name="notes"
        defaultValue={original?.notes ?? ""}
        label="Notes"
        required={false}
        error={errors.notes}
      />
    </>
  );
}
