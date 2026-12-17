"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { presets, type Period } from "@/lib/performance/periods";
import { strategyKey } from "@/lib/performance/filters";

const periods: Record<Period, string> = {
  all: "All Time",
  today: "Today",
  "last-7": "Last 7 Days",
  "last-30": "Last 30 Days",
  "this-month": "This Month",
  "last-month": "Last Month",
  "this-year": "This Year",
  custom: "Custom Date Range",
};
const field =
  "mt-1.5 block h-9 w-full min-w-0 rounded-md border border-border bg-background px-2 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-ring";

export function AnalyticsFilters({
  search,
  symbols,
  strategies,
}: {
  search: string;
  symbols: string[];
  strategies: string[];
}) {
  const params = new URLSearchParams(search);
  const router = useRouter();
  const [version, reset] = useState(0);
  const [pending, start] = useTransition();
  const [period, setPeriod] = useState(params.get("period") ?? "all");
  const raw = params.get("strategy") ?? "";
  const selected = raw.startsWith("name:") ? raw.slice(5).trim() : "";
  const names = new Map(strategies.map((name) => [strategyKey(name), name]));
  if (selected && !names.has(strategyKey(selected)))
    names.set(strategyKey(selected), selected);
  const [strategy, setStrategy] = useState(
    selected ? "name:" + names.get(strategyKey(selected)) : raw,
  );
  return (
    <Card className="p-4">
      <form
        aria-label="Analytics filters"
        onSubmit={(event) => {
          event.preventDefault();
          const fields = new FormData(event.currentTarget);
          const query = new URLSearchParams();
          for (const [key, value] of fields) {
            const text = String(value).trim();
            if (text && !(key === "period" && text === "all"))
              query.set(key, text);
          }
          if (strategy === "other")
            query.set("strategy", "name:" + (query.get("strategy") ?? ""));
          const next = query.toString();
          start(() => {
            if (next === search) router.refresh();
            else
              router.push(next ? `/analytics?${next}` : "/analytics", {
                scroll: false,
              });
          });
        }}
      >
        <fieldset
          key={version}
          disabled={pending}
          className={
            "grid min-w-0 grid-cols-2 items-end gap-3 text-xs font-medium text-muted-foreground " +
            (period === "custom" || strategy === "other"
              ? "@min-[52rem]/main:grid-cols-4"
              : "@min-[52rem]/main:grid-cols-[1.3fr_1fr_1fr_1.3fr_auto]")
          }
        >
          <label className="min-w-0">
            Date range
            <select
              className={field}
              name="period"
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
            >
              {presets.map((p) => (
                <option key={p} value={p}>
                  {periods[p]}
                </option>
              ))}
            </select>
          </label>
          <label className="min-w-0">
            Symbol
            <input
              className={field}
              name="symbol"
              list="symbols"
              placeholder="All symbols"
              defaultValue={params.get("symbol") ?? ""}
            />
          </label>
          <datalist id="symbols">
            {symbols.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
          <label className="min-w-0">
            Direction
            <select
              name="direction"
              className={field}
              defaultValue={params.get("direction") ?? ""}
            >
              <option value="">All directions</option>
              <option>LONG</option>
              <option>SHORT</option>
            </select>
          </label>
          <label className="min-w-0">
            Strategy
            <select
              name={strategy === "other" ? undefined : "strategy"}
              className={field}
              value={strategy}
              onChange={(e) => setStrategy(e.target.value)}
            >
              <option value="">All strategies</option>
              <option value="unassigned">Unassigned</option>
              {[...names.values()].map((name) => (
                <option key={name} value={"name:" + name}>
                  {name}
                  {strategyKey(name) === "unassigned" ? " (named)" : ""}
                </option>
              ))}
              <option value="other">Enter strategy…</option>
            </select>
          </label>
          {period === "custom" && (
            <>
              {["from", "to"].map((name) => (
                <label key={name} className="min-w-0">
                  {name === "from" ? "From" : "Through"} (WIB)
                  <input
                    type="date"
                    required
                    className={field}
                    name={name}
                    defaultValue={params.get(name) ?? ""}
                  />
                </label>
              ))}
            </>
          )}
          {strategy === "other" && (
            <label className="min-w-0">
              Strategy name
              <input required name="strategy" className={field} />
            </label>
          )}
          <div className="col-span-2 flex flex-wrap gap-1 @min-[52rem]/main:col-auto">
            <Button type="submit">{pending ? "Updating…" : "Apply"}</Button>
            <Button
              variant="ghost"
              type="button"
              onClick={() => {
                if (!search) {
                  setPeriod("all");
                  setStrategy("");
                  reset((v) => v + 1);
                  return;
                }
                start(() => router.push("/analytics", { scroll: false }));
              }}
            >
              Reset Filters
            </Button>
          </div>
        </fieldset>
      </form>
    </Card>
  );
}
