import type { ReactNode } from "react";
import { Card } from "@/components/ui/card";
import type { MetricDefinition } from "@/types/metric";

export function MetricGrid({
  metrics,
}: {
  metrics: readonly (MetricDefinition & { value?: ReactNode })[];
}) {
  return (
    <section
      aria-label="Performance metrics"
      className={
        metrics.length === 4
          ? "grid grid-cols-2 gap-3 sm:gap-4 @min-[44rem]/main:grid-cols-4"
          : "grid grid-cols-2 gap-3 sm:gap-4 [&>div:first-child]:col-span-2 @min-[54rem]/main:grid-cols-5 @min-[54rem]/main:[&>div:first-child]:col-span-1"
      }
    >
      {metrics.map(({ icon: Icon, label, detail, value }) => (
        <Card key={label} className="min-w-0 p-3.5 sm:p-4">
          <div
            className={
              metrics.length === 4
                ? "flex min-h-10 items-start justify-between gap-1.5 @min-[60rem]/main:min-h-5"
                : "flex min-h-10 items-start justify-between gap-1.5"
            }
          >
            <h2 className="wrap-anywhere text-xs leading-5 font-medium text-muted-foreground sm:text-[0.8125rem]">
              {label}
            </h2>
            <Icon
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0 text-muted-foreground"
              strokeWidth={1.6}
            />
          </div>
          <p className="mt-3 wrap-anywhere text-2xl leading-none font-semibold tabular-nums">
            {value ?? (
              <>
                <span aria-hidden="true">—</span>
                <span className="sr-only">Unavailable</span>
              </>
            )}
          </p>
          <p className="mt-2.5 text-xs leading-5 text-muted-foreground">
            {detail}
          </p>
        </Card>
      ))}
    </section>
  );
}
