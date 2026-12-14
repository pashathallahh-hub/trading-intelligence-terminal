import {
  ArrowLeftRight,
  BarChart3,
  CalendarDays,
  ChartNoAxesCombined,
  ChartPie,
  Coins,
  Crosshair,
  Layers3,
  Scale,
  Tags,
  Target,
  TrendingDown,
  Wallet,
} from "lucide-react";
import { requireUser } from "@/lib/supabase/session";
import type { Metadata } from "next";

import { PageHeader } from "@/components/layout/page-header";
import { ChartPlaceholder } from "@/components/performance/chart-placeholder";
import { MetricGrid } from "@/components/performance/metric-grid";
import { Card } from "@/components/ui/card";
import { FilterPlaceholder } from "@/components/ui/filter-placeholder";
import { workspace } from "@/lib/workspace";
import type { MetricDefinition } from "@/types/metric";

export const metadata: Metadata = { title: "Performance Analytics" };

const metrics = [
  { label: "Net P&L", detail: "After fees and funding", icon: Wallet },
  { label: "Win rate", detail: "Eligible closed trades", icon: Target },
  { label: "Profit factor", detail: "Winning / losing P&L", icon: Scale },
  { label: "Expectancy", detail: "Net P&L per closed trade", icon: Crosshair },
  {
    label: "Max drawdown",
    detail: "Peak-to-trough decline",
    icon: TrendingDown,
  },
] satisfies MetricDefinition[];

const breakdowns = [
  {
    title: "Long vs. short",
    icon: ArrowLeftRight,
    detail: "Compare results by position direction.",
  },
  {
    title: "By symbol",
    icon: Coins,
    detail: "Review results for each traded pair.",
  },
  {
    title: "By strategy",
    icon: Layers3,
    detail: "Review results for tagged setups.",
  },
];

export default async function AnalyticsPage() {
  await requireUser();
  return (
    <>
      <PageHeader
        title="Performance Analytics"
        description="Review realized results by period, symbol, direction, and strategy."
      />
      <div className="space-y-4 sm:space-y-5">
        <Card
          className="flex flex-wrap items-center gap-2 p-3"
          role="group"
          aria-label="Analytics filters"
        >
          <FilterPlaceholder label="Date range" icon={CalendarDays} />
          <FilterPlaceholder label="Symbol" icon={Coins} />
          <FilterPlaceholder label="Direction" icon={ArrowLeftRight} />
          <FilterPlaceholder label="Strategy" icon={Tags} />
        </Card>
        <MetricGrid metrics={metrics} />
        <div className="grid gap-4 sm:gap-5 @min-[48rem]/main:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
          <ChartPlaceholder
            title="Cumulative realized P&L"
            description="Net results across the selected closed trades."
            icon={ChartNoAxesCombined}
            emptyTitle="No results to analyze"
            emptyDescription="Record closed trades to see a realized P&L curve."
            unit={workspace.reportingCurrency}
          />
          <ChartPlaceholder
            title="Monthly net P&L"
            description="Net results grouped by reporting month."
            icon={BarChart3}
            emptyTitle="No monthly results yet"
            emptyDescription="Closed trades will be grouped by month."
            unit={workspace.reportingCurrency}
          />
        </div>
        <section aria-labelledby="analytics-breakdowns">
          <h2
            id="analytics-breakdowns"
            className="mb-3 text-base font-semibold"
          >
            Performance breakdowns
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-4">
            {[
              {
                title: "Win / loss distribution",
                icon: ChartPie,
                detail: "Review the outcome of eligible closed trades.",
              },
              ...breakdowns,
            ].map(({ title, icon: Icon, detail }) => (
              <Card key={title} className="p-4">
                <Icon
                  aria-hidden="true"
                  className="size-4 text-muted-foreground"
                />
                <h3 className="mt-3 text-sm font-medium text-foreground">
                  {title}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  {detail}
                </p>
              </Card>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}
