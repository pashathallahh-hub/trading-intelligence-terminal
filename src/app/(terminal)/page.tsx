import { requireUser } from "@/lib/supabase/session";
import {
  ArrowRight,
  BarChart3,
  ChartNoAxesCombined,
  CircleCheck,
  Scale,
  Target,
  TrendingDown,
  Wallet,
} from "lucide-react";
import Link from "next/link";

import { TradeTable } from "@/components/journal/trade-table";
import { PageHeader } from "@/components/layout/page-header";
import { ChartPlaceholder } from "@/components/performance/chart-placeholder";
import { MetricGrid } from "@/components/performance/metric-grid";
import { Button } from "@/components/ui/button";
import { workspace } from "@/lib/workspace";
import type { MetricDefinition } from "@/types/metric";

const metrics = [
  { label: "Net P&L", detail: "After fees and funding", icon: Wallet },
  { label: "Win rate", detail: "Eligible closed trades", icon: Target },
  { label: "Profit factor", detail: "Winning / losing P&L", icon: Scale },
  { label: "Closed trades", detail: "Completed positions", icon: CircleCheck },
  {
    label: "Max drawdown",
    detail: "Peak-to-trough decline",
    icon: TrendingDown,
  },
] satisfies MetricDefinition[];

export default async function OverviewPage() {
  await requireUser();
  return (
    <>
      <PageHeader
        title="Overview"
        description="A snapshot of your closed trades and realized performance."
        action={
          <Button asChild variant="outline">
            <Link href="/journal">
              Open journal
              <ArrowRight
                aria-hidden="true"
                className="text-muted-foreground"
              />
            </Link>
          </Button>
        }
      />
      <div className="space-y-4 sm:space-y-5">
        <MetricGrid metrics={metrics} />
        <div className="grid gap-4 sm:gap-5 @min-[48rem]/main:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
          <ChartPlaceholder
            title="Cumulative realized P&L"
            description="Net results accumulated across closed trades."
            icon={ChartNoAxesCombined}
            emptyTitle="No realized results yet"
            emptyDescription="The curve appears once you record a closed trade."
            unit={workspace.reportingCurrency}
          />
          <ChartPlaceholder
            title="Monthly performance"
            description="Realized net P&L by reporting month."
            icon={BarChart3}
            emptyTitle="No monthly results yet"
            emptyDescription="Closed trades will be grouped by month."
            unit={workspace.reportingCurrency}
          />
        </div>
        <TradeTable recent />
      </div>
    </>
  );
}
