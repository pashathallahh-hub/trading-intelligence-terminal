import { type LucideIcon } from "lucide-react";

import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";

interface ChartPlaceholderProps {
  title: string;
  description: string;
  icon: LucideIcon;
  emptyTitle: string;
  emptyDescription: string;
  unit?: string;
}

export function ChartPlaceholder({
  title,
  description,
  icon: Icon,
  emptyTitle,
  emptyDescription,
  unit,
}: ChartPlaceholderProps) {
  return (
    <section>
      <Card className="h-full">
        <header className="flex items-start justify-between gap-3 px-4 pt-4 pb-3.5 sm:px-5 sm:pt-5">
          <div>
            <h2 className="text-sm font-semibold text-foreground">{title}</h2>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              {description}
            </p>
          </div>
          {unit && (
            <span className="rounded-md border border-border bg-background px-2 py-1 text-[0.6875rem] leading-none font-medium text-muted-foreground">
              {unit}
            </span>
          )}
        </header>
        <div className="relative mx-3 mb-3 grid min-h-52 place-items-center overflow-hidden rounded-lg border border-border/70 bg-background/50 sm:mx-4 sm:mb-4 sm:min-h-56">
          <div
            aria-hidden="true"
            className="chart-grid pointer-events-none absolute inset-0 opacity-70"
          />
          <EmptyState
            icon={Icon}
            title={emptyTitle}
            description={emptyDescription}
            className="relative py-6"
          />
        </div>
      </Card>
    </section>
  );
}
