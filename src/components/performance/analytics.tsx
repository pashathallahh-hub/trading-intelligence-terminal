import { CircleCheck, Scale, Target, TrendingDown, Wallet } from "lucide-react";
import Link from "next/link";
import { FinancialDecimal } from "@/calculations/decimal";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableHead,
  TableHeader,
  TableBody,
  TableRow,
} from "@/components/ui/table";
import type { getPerformanceReport } from "@/lib/performance/repository";
import type { aggregateReport } from "@/lib/performance/report";
import { formatDecimal, formatUsdt } from "@/lib/trades/display";
import { AnalyticsFilters } from "./analytics-filters";
import { MetricGrid } from "./metric-grid";
import { PerformanceChart } from "./performance-chart";
import { Pnl } from "./pnl";

type Report = ReturnType<typeof aggregateReport>;
type Result = Awaited<ReturnType<typeof getPerformanceReport>>;
const percent = (value: string | null) =>
  value === null
    ? "—"
    : new FinancialDecimal(value).toDecimalPlaces(1).toFixed() + "%";
const factor = (value: string | null) =>
  value === null
    ? "—"
    : new FinancialDecimal(value).toDecimalPlaces(2).toFixed();

function Outcomes({ summary }: { summary: Report["summary"] }) {
  const { wins, losses, breakevens, closedTrades } = summary;
  const outcomes = [
    { name: "Win", count: wins, color: "bg-positive" },
    { name: "Loss", count: losses, color: "bg-negative" },
    { name: "Breakeven", count: breakevens, color: "bg-muted-foreground" },
  ];
  return (
    <Card className="p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold">Outcome distribution</h2>
        <span className="text-xs text-muted-foreground">
          {closedTrades.toLocaleString("en-US")}{" "}
          {closedTrades === 1 ? "closed trade" : "closed trades"}
        </span>
      </div>
      <div
        aria-hidden="true"
        className="my-4 flex h-2 overflow-hidden rounded-full"
      >
        {outcomes.map((o) => (
          <div key={o.name} className={o.color} style={{ flex: o.count }} />
        ))}
      </div>
      <dl className="flex flex-wrap justify-between gap-3 text-sm tabular-nums">
        {outcomes.map((o) => (
          <div key={o.name} className="flex items-center gap-2">
            <dt className="flex items-center gap-2 text-muted-foreground">
              <span className={"size-2 rounded-full " + o.color} />
              {o.name}
            </dt>
            <dd>
              {o.count.toLocaleString("en-US")} ·{" "}
              {percent(
                new FinancialDecimal(o.count)
                  .times(100)
                  .div(closedTrades)
                  .toFixed(),
              )}
            </dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}

function Breakdown({
  title,
  column,
  rows,
}: {
  title: string;
  column: string;
  rows: Report["bySymbol"];
}) {
  return (
    <Card>
      <h2 className="px-4 py-4 text-sm font-semibold">{title}</h2>
      <div
        role="region"
        aria-label={title}
        tabIndex={0}
        className="overflow-x-auto border-t border-border focus-visible:outline-2 focus-visible:outline-ring"
      >
        <Table className="whitespace-nowrap text-right text-[0.8125rem] tabular-nums">
          <caption className="sr-only">
            {title} · Gross P&L — Before Fees & Funding (USDT)
          </caption>
          <TableHeader className="bg-background/35">
            <TableRow>
              {[
                column,
                "Closed trades",
                "Wins",
                "Losses",
                "Breakevens",
                "Win rate",
                "Gross P&L",
                "Profit factor",
              ].map((label, i) => (
                <TableHead
                  key={label}
                  className={i ? "text-right" : "sticky left-0 bg-background"}
                >
                  {label}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow
                key={row.key === null ? "missing" : "group:" + row.key}
                className="last:border-0 hover:bg-muted/40 [&>td]:px-4 [&>td]:py-3 sm:[&>td]:px-5"
              >
                <th
                  scope="row"
                  className="sticky left-0 min-w-32 max-w-44 bg-card px-4 text-left font-medium whitespace-normal wrap-anywhere sm:px-5"
                >
                  {row.label}
                  {column === "Strategy" && row.key === "unassigned"
                    ? " (named)"
                    : ""}
                </th>
                <td>{row.closedTrades.toLocaleString("en-US")}</td>
                <td>{row.wins.toLocaleString("en-US")}</td>
                <td>{row.losses.toLocaleString("en-US")}</td>
                <td>{row.breakevens.toLocaleString("en-US")}</td>
                <td>{percent(row.winRatePercent)}</td>
                <td>
                  <Pnl value={row.totalGrossPnlUsdt} />
                </td>
                <td>{factor(row.profitFactor)}</td>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </Card>
  );
}

function Results({ data, filtered }: { data: Report; filtered: boolean }) {
  const { summary: s, monthly, byDirection, byStrategy, bySymbol } = data;
  return (
    <>
      <MetricGrid
        metrics={[
          {
            label: "Total realized gross P&L",
            icon: Wallet,
            value: <Pnl value={s.totalGrossPnlUsdt} />,
            detail: "USDT · Before fees and funding",
          },
          {
            label: "Closed trades",
            icon: CircleCheck,
            value: s.closedTrades.toLocaleString("en-US"),
            detail: "Completed positions",
          },
          {
            label: "Win rate",
            icon: Target,
            value: percent(s.winRatePercent),
            detail: "Wins / closed trades",
          },
          {
            label: "Profit factor",
            icon: Scale,
            value: factor(s.profitFactor),
            detail:
              s.profitFactor === null && s.closedTrades
                ? "No losing trades"
                : "Gross profit / gross loss",
          },
          {
            label: "Maximum drawdown",
            icon: TrendingDown,
            value:
              s.maxDrawdownUsdt === null ? (
                "—"
              ) : (
                <span title={formatDecimal(s.maxDrawdownUsdt) + " USDT"}>
                  {formatUsdt(s.maxDrawdownUsdt)}
                </span>
              ),
            detail: "USDT · Peak to trough",
          },
        ]}
      />
      {s.closedTrades === 0 ? (
        <Card className="p-12 text-center text-sm" role="status">
          {filtered
            ? "No closed trades match these filters. Try a wider date range or reset the filters."
            : "No closed trades yet. Close a trade in the journal to see performance."}
        </Card>
      ) : (
        <>
          <div className="grid gap-4 sm:gap-5 @min-[48rem]/main:grid-cols-2">
            <PerformanceChart
              analytics
              kind="cumulative"
              points={s.events.map((e) => ({
                label: e.closedAt,
                value: e.cumulativeGrossPnlUsdt,
              }))}
            />
            <PerformanceChart
              analytics
              kind="monthly"
              points={monthly.map((m) => ({
                label: m.month,
                value: m.totalGrossPnlUsdt,
              }))}
            />
          </div>
          <Outcomes summary={s} />
          <p className="text-xs text-muted-foreground @min-[58rem]/main:hidden">
            Scroll each table sideways to see all metrics.
          </p>
          <Breakdown
            title="LONG vs SHORT"
            column="Direction"
            rows={byDirection}
          />
          <Breakdown
            title="Performance by strategy"
            column="Strategy"
            rows={byStrategy}
          />
          <Breakdown
            title="Performance by symbol"
            column="Symbol"
            rows={bySymbol}
          />
        </>
      )}
    </>
  );
}

export function Analytics({
  report,
  search,
}: {
  report: Result;
  search: string;
}) {
  const params = new URLSearchParams(search);
  const filtered =
    params.get("period") === "all" ? params.size > 1 : params.size > 0;
  const data = report.kind === "ok" ? report.data : null;
  if (report.kind === "unauthenticated")
    return (
      <Card role="alert" className="p-6 text-sm">
        Your session expired.{" "}
        <Link href="/login" className="text-primary underline">
          Sign in
        </Link>
      </Card>
    );
  return (
    <div className="space-y-4 sm:space-y-5">
      <AnalyticsFilters
        key={search}
        search={search}
        symbols={data?.bySymbol.map((g) => g.label) ?? []}
        strategies={
          data?.byStrategy.filter((g) => g.key !== null).map((g) => g.label) ??
          []
        }
      />
      {data ? (
        <Results data={data} filtered={filtered} />
      ) : (
        <Card role="alert" className="p-6 text-sm">
          {report.kind === "invalid-filters"
            ? "Invalid filters. Use each filter once, enter a USDT symbol, and select valid custom dates with the start on or before the end."
            : report.kind === "inconsistent"
              ? "Trades changed while loading. Apply the filters again to refresh the report."
              : "Performance data is unavailable. Apply the filters again to retry."}
        </Card>
      )}
    </div>
  );
}
