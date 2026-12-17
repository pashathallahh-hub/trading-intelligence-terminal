"use client";

import { useId, useMemo, useState } from "react";
import { FinancialDecimal } from "@/calculations/decimal";
import { Card } from "@/components/ui/card";
import { displayWib, formatDecimal } from "@/lib/trades/display";

type Point = { label: string; value: string | null };
type Props = {
  analytics?: boolean;
  kind: "monthly" | "cumulative";
  points: Point[];
};
const monthName = new Intl.DateTimeFormat("en-US", {
  month: "short",
  year: "numeric",
  timeZone: "Asia/Jakarta",
});
const monthLabel = (month: string) =>
  monthName.format(new Date(month + "-01T00:00:00+07:00"));

// Equal spacing by closing event, or by calendar month. Only drawing coordinates
// use floating point. Labels and tooltips retain the report's decimal strings.
function plot(points: Point[]) {
  let high = 0,
    low = 0;
  const values = points.map(({ value }) => {
    const n = Number(value);
    high = Math.max(high, n);
    low = Math.min(low, n);
    return n;
  });
  const y = (n: number) =>
    high === low ? 50 : (100 * (high - n)) / (high - low);
  const zero = y(0);
  const coords = values.map((v, i) => ({
    x: ((i + 0.5) * 100) / values.length,
    y: y(v),
  }));
  const path =
    "M0 " +
    zero +
    coords.map(({ x, y }) => " H" + x + " V" + y).join("") +
    " H100";
  return { coords, path, zero, high, low };
}

function tick(n: number) {
  return n === 0
    ? "0"
    : Math.abs(n) >= 10000 || Math.abs(n) < 0.01
      ? n.toExponential(1)
      : String(Number(n.toPrecision(3)));
}

export function PerformanceChart({ kind, points, analytics }: Props) {
  const monthly = kind === "monthly";
  const title = monthly
    ? "Monthly realized gross P&L"
    : "Cumulative realized gross P&L";
  return (
    <Card className="min-w-0 p-4 sm:p-5">
      <h2 className="text-sm font-semibold">{title}</h2>
      <p className="mt-1 text-xs text-muted-foreground">
        {analytics
          ? monthly
            ? "By calendar month"
            : "By closing event"
          : monthly
            ? "Last 12 months"
            : "All time · By closing event"}{" "}
        · WIB · USDT
      </p>
      {points.some((p) => p.value !== null) ? (
        <>
          <Plot kind={kind} points={points} />
          {monthly && (
            <p className="pt-2 text-xs text-muted-foreground">
              <span
                aria-hidden="true"
                className="mr-1 inline-block size-2 rounded-full bg-foreground"
              />
              Breakeven · Gaps indicate no trades
            </p>
          )}
        </>
      ) : (
        <p className="grid h-56 place-items-center text-center text-sm text-muted-foreground">
          {monthly
            ? analytics
              ? "No closed trades in this period."
              : "No closed trades in the last 12 months."
            : "Close a trade to see cumulative results."}
        </p>
      )}
    </Card>
  );
}

function Plot({ kind, points }: Props) {
  const hintId = useId();
  const monthly = kind === "monthly";
  const { coords, path, zero, high, low } = useMemo(
    () => plot(points),
    [points],
  );
  const [active, setActive] = useState<number | null>(null);
  const index = Math.min(active ?? points.length - 1, points.length - 1);
  const { x, y } = coords[index];
  const { label, value } = points[index];
  const firstDay = monthly ? "" : displayWib(points[0].label).slice(0, 10);
  const lastDay = monthly ? "" : displayWib(points.at(-1)!.label).slice(0, 10);
  const date = monthly ? monthLabel(label) : displayWib(label);
  const detail =
    value === null
      ? "No trades"
      : formatDecimal(value) +
        " USDT" +
        (monthly && new FinancialDecimal(value).isZero() ? " · Breakeven" : "");
  return (
    <div className="relative mt-7 mr-1 mb-10 ml-12 h-40 text-[11px] text-muted-foreground tabular-nums">
      {[0, 25, 50, 75, 100].map((top) => (
        <div
          key={top}
          style={{ top: top + "%" }}
          className="absolute w-full border-t border-dashed border-border"
        />
      ))}
      {[...new Set([high, low, 0])].map((n) => {
        const top = n === 0 ? zero : n === high ? 0 : 100;
        if (n !== 0 && Math.abs(top - zero) < 10) return null;
        return (
          <span
            key={n}
            className="absolute right-full -translate-y-1/2 pr-2"
            style={{ top: top + "%" }}
          >
            {tick(n)}
          </span>
        );
      })}
      <div
        style={{ top: zero + "%" }}
        className="absolute w-full border-t border-muted-foreground"
      />
      {monthly ? (
        <>
          <svg
            aria-hidden="true"
            className="absolute inset-0 size-full"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
          >
            {points.map(({ label, value }, i) => {
              if (value === null || new FinancialDecimal(value).isZero())
                return null;
              const top = coords[i].y;
              const width = Math.min(9, 65 / points.length);
              return (
                <rect
                  key={label}
                  x={coords[i].x - width / 2}
                  width={width}
                  y={Math.min(top, zero)}
                  height={Math.abs(top - zero)}
                  className={
                    new FinancialDecimal(value).gt(0)
                      ? "fill-positive"
                      : "fill-negative"
                  }
                />
              );
            })}
          </svg>
          {points.map(({ label, value }, i) =>
            value !== null && new FinancialDecimal(value).isZero() ? (
              <span
                key={label}
                aria-label="Breakeven"
                style={{ left: coords[i].x + "%", top: zero + "%" }}
                className="absolute size-2 -translate-1/2 rounded-full bg-foreground"
              />
            ) : null,
          )}
          {Array.from({ length: Math.min(4, points.length) }, (_, i) => {
            const idx = Math.round(
              (i * (points.length - 1)) /
                Math.min(3, Math.max(1, points.length - 1)),
            );
            return (
              <span
                key={idx}
                className="absolute top-full mt-3 w-8 -translate-x-1/2 text-center leading-tight"
                style={{
                  left: "clamp(1rem, " + coords[idx].x + "%, 100% - 1rem)",
                }}
              >
                {monthLabel(points[idx].label)}
              </span>
            );
          })}
        </>
      ) : (
        <>
          <svg
            aria-hidden="true"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="absolute inset-0 size-full overflow-visible text-primary"
          >
            <path
              d={path + " V" + zero + " Z"}
              fill="currentColor"
              opacity=".08"
            />
            <path
              d={path}
              fill="none"
              stroke="currentColor"
              vectorEffect="non-scaling-stroke"
              strokeWidth="2"
            />
          </svg>
          <span className="absolute top-full mt-3">
            {firstDay === lastDay ? "Start" : firstDay}
          </span>
          <span className="absolute top-full right-0 mt-3">{lastDay}</span>
          <span
            className="absolute size-2 -translate-1/2 rounded-full bg-primary"
            style={{ left: x + "%", top: y + "%" }}
          />
        </>
      )}
      <span id={hintId} className="sr-only">
        Use the arrow keys to inspect exact values. Home and End select the
        first and last points.
      </span>
      <div
        role="slider"
        aria-describedby={hintId}
        aria-label={monthly ? "Monthly gross P&L" : "Cumulative gross P&L"}
        aria-valuemin={1}
        aria-valuemax={points.length}
        aria-valuenow={index + 1}
        aria-valuetext={date + " · " + detail}
        tabIndex={0}
        className="absolute inset-0 cursor-crosshair touch-pan-y focus-visible:outline-2 focus-visible:outline-ring"
        onFocus={() => setActive(index)}
        onBlur={() => setActive(null)}
        onKeyDown={(event) => {
          const keys: Record<string, number> = {
            ArrowLeft: index - 1,
            ArrowDown: index - 1,
            ArrowRight: index + 1,
            ArrowUp: index + 1,
            Home: 0,
            End: points.length - 1,
          };
          if (event.key === "Escape") setActive(null);
          if (Object.hasOwn(keys, event.key)) {
            event.preventDefault();
            setActive(
              Math.max(0, Math.min(points.length - 1, keys[event.key])),
            );
          }
        }}
        onPointerLeave={(e) => {
          if (
            e.pointerType === "mouse" &&
            !e.currentTarget.matches(":focus-visible")
          )
            setActive(null);
        }}
        onPointerDown={(e) => {
          e.currentTarget.focus({ preventScroll: true });
          select(e);
        }}
        onPointerMove={select}
      />
      {active !== null && (
        <>
          <div
            className="pointer-events-none absolute inset-y-0 border-l border-muted-foreground/70"
            style={{ left: x + "%" }}
          />
          <div
            role="tooltip"
            className="pointer-events-none absolute -right-1 -left-12 mx-auto w-fit max-w-full rounded-md border border-border bg-background px-3 py-2 text-xs shadow-lg"
            style={y > 50 ? { top: 0 } : { bottom: 0 }}
          >
            {date}
            <div className="mt-1 font-medium wrap-anywhere text-foreground">
              {detail}
            </div>
          </div>
        </>
      )}
    </div>
  );

  function select(event: React.PointerEvent<HTMLDivElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    setActive(
      Math.max(
        0,
        Math.min(
          points.length - 1,
          Math.floor(
            ((event.clientX - rect.left) / rect.width) * points.length,
          ),
        ),
      ),
    );
  }
}
