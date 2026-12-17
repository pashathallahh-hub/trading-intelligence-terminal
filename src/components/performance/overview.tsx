import { CircleCheck, Scale, Target, Wallet } from "lucide-react";
import Link from "next/link";
import { FinancialDecimal } from "@/calculations/decimal";
import { TradeTable } from "@/components/journal/trade-table";
import { Card } from "@/components/ui/card";
import type {
  getOpenTradeCount,
  getPerformanceReport,
} from "@/lib/performance/repository";
import { MetricGrid } from "./metric-grid";
import { Pnl } from "./pnl";
import { PerformanceChart } from "./performance-chart";

type Props = {
  report: Awaited<ReturnType<typeof getPerformanceReport>>;
  open: Awaited<ReturnType<typeof getOpenTradeCount>>;
};

export function Overview({ report, open }: Props) {
  if (report.kind !== "ok" || open.kind !== "ok") {
    const expired =
      report.kind === "unauthenticated" || open.kind === "unauthenticated";
    return (
      <Card className="p-12 text-center text-sm">
        <p role="alert">
          {expired
            ? "Your session expired."
            : report.kind === "inconsistent"
              ? "Trades changed while loading."
              : "Performance data is unavailable."}
        </p>
        {expired ? (
          <Link className="text-primary underline" href="/login">
            Sign in
          </Link>
        ) : (
          <form method="get" action="/">
            <button className="mt-3 cursor-pointer text-primary underline">
              Retry
            </button>
          </form>
        )}
      </Card>
    );
  }
  const { summary, monthly, recent } = report.data;
  const {
    closedTrades,
    winRatePercent,
    profitFactor,
    totalGrossPnlUsdt,
    events,
  } = summary;
  return (
    <div className="space-y-4 sm:space-y-5">
      <MetricGrid
        metrics={[
          {
            label: "Total realized gross P&L",
            icon: Wallet,
            value: <Pnl value={totalGrossPnlUsdt} />,
            detail: "USDT · All time",
          },
          {
            label: "Closed trades",
            icon: CircleCheck,
            value: closedTrades.toLocaleString("en-US"),
            detail: "Completed positions",
          },
          {
            label: "Win rate",
            icon: Target,
            value:
              winRatePercent === null
                ? null
                : new FinancialDecimal(winRatePercent)
                    .toDecimalPlaces(1)
                    .toFixed() + "%",
            detail: "Wins / closed trades",
          },
          {
            label: "Profit factor",
            icon: Scale,
            value:
              profitFactor === null
                ? null
                : new FinancialDecimal(profitFactor)
                    .toDecimalPlaces(2)
                    .toFixed(),
            detail:
              profitFactor === null && closedTrades
                ? "No losing trades"
                : "Gross profit / gross loss",
          },
        ]}
      />
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <span className="size-1.5 rounded-full bg-primary" />
        Open trades{" "}
        <strong className="text-foreground tabular-nums">
          {open.data.toLocaleString("en-US")}
        </strong>{" "}
        · Excluded from realized results
      </div>
      <div className="grid gap-4 sm:gap-5 @min-[48rem]/main:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
        <PerformanceChart
          kind="cumulative"
          points={events.map((e) => ({
            label: e.closedAt,
            value: e.cumulativeGrossPnlUsdt,
          }))}
        />
        <PerformanceChart
          kind="monthly"
          points={monthly.map((m) => ({
            label: m.month,
            value: m.totalGrossPnlUsdt,
          }))}
        />
      </div>
      <TradeTable recent rows={recent} />
    </div>
  );
}
