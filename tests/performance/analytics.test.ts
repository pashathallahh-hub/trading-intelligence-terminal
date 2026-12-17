import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { Analytics } from "../../src/components/performance/analytics";
import { loadReport } from "../../src/lib/performance/report";
import { presets } from "../../src/lib/performance/periods";
import { fixture, sample } from "./fixture";

const now = new Date("2026-03-15T00:00:00Z");
function render(
  report: ComponentProps<typeof Analytics>["report"],
  search = "",
) {
  return renderToStaticMarkup(
    createElement(
      AppRouterContext.Provider,
      { value: {} as NonNullable<React.ContextType<typeof AppRouterContext>> },
      createElement(Analytics, { report, search }),
    ),
  );
}
async function results(
  size: number,
  search = "",
  options?: Parameters<typeof fixture>[1],
) {
  const db = fixture(size, options);
  const report = await loadReport(
    db.client,
    { scope: "analytics", search },
    now,
  );
  return render(report, search);
}

test("analytics preserves each URL preset, including a custom date range", async () => {
  for (const period of presets) {
    const search =
      "period=" +
      period +
      (period === "custom" ? "&from=2026-01-01&to=2026-03-31" : "");
    const html = await results(0, search);
    assert.match(html, new RegExp('value="' + period + '" selected=""'));
    if (period === "custom") assert.match(html, /value="2026-03-31"/);
    assert.match(html, /Reset Filters/);
    assert.match(
      html,
      period === "all" ? /No closed trades yet/ : /No closed trades match/,
    );
  }
});

test("combined filters preserve selections and apply AND to outcomes, series and breakdowns", async () => {
  const search =
    "period=custom&from=2026-01-01&to=2026-03-31&symbol=BTCUSDT&direction=LONG&strategy=name%3Abreakout";
  // Simulate the database's ordered subset, including a nonmatching strategy.
  const row = (i: number) => ({
    ...sample(i),
    side: "LONG" as const,
    symbol: "BTCUSDT",
    strategy: i === 0 ? null : i === 1 ? " Breakout " : "breakout",
    closed_at: i === 2 ? "2026-03-31T16:59:59.999Z" : sample(i).closed_at,
  });
  const selection = fixture(3, { row });
  const report = await loadReport(
    selection.client,
    { scope: "analytics", search },
    now,
  );
  for (const q of selection.requests) {
    assert.equal(q.get("side"), "eq.LONG");
    assert.equal(q.get("symbol"), "eq.BTCUSDT");
    assert.deepEqual(q.getAll("closed_at"), [
      "gte.2025-12-31T17:00:00.000Z",
      "lt.2026-03-31T17:00:00.000Z",
    ]);
  }
  const html = render(report, search);
  assert.match(html, /2 closed trades/);
  assert.match(html, /name:Breakout" selected/);
  assert.match(html, /Monthly gross P&amp;L"[^>]+aria-valuemax="3"/);
  assert.equal(html.match(/aria-label="Breakeven"/g)?.length, 1);
  assert.match(html, /Mar 2026 · 0 USDT · Breakeven/);
  assert.match(html, /Cumulative gross P&amp;L"[^>]+aria-valuemax="2"/);
  assert.equal(selection.stats().batches, 1);
  assert.match(
    await results(3, "strategy=unassigned", { row }),
    /1 closed trade/,
  );
});

test("KPIs, independent groups and outcomes reconcile, simultaneous closes are one step", async () => {
  const html = await results(4, "", {
    row: (i) => ({
      ...sample(i),
      closed_at: sample(i < 2 ? 0 : i).closed_at,
      exit_price: ["105", "102", "100", "101"][i],
    }),
  });
  const text = html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ");
  assert.match(text, /Total realized gross P&amp;L \+2 /);
  assert.match(text, /Win rate 25%/);
  assert.match(text, /Profit factor 1.67/);
  assert.match(text, /Maximum drawdown 1 /);
  assert.match(text, /Win 1 · 25% Loss 2 · 50% Breakeven 1 · 25%/);
  assert.match(text, /LONG 2 1 0 1 50% \+5 —/);
  assert.match(text, /SHORT 2 0 2 0 0% -3 0/);
  assert.match(text, /Breakout 2 1 1 0 50% \+3 2.5/);
  assert.match(text, /ETHUSDT 2 1 1 0 50% \+4 5/);
  assert.match(html, /Cumulative gross P&amp;L"[^>]+aria-valuemax="3"/);
});

test("tiny canonical results stay wins or losses before compact formatting", async () => {
  const html = await results(2, "", {
    row: (i) => ({ ...sample(i), exit_price: "100.00000001" }),
  });
  assert.match(html, /\+0.00000001/);
  assert.match(html, /-0.00000001/);
  assert.match(html, /1 · 50%/);
  assert.match(html, /0 · 0%/);
});

test("invalid URLs, session failures, database errors and report drift suppress all metrics", async () => {
  for (const search of [
    "period=custom&from=2026-02-01&to=2026-01-01",
    "period=all&period=today",
    "direction=BUY",
    "owner=x",
  ]) {
    const html = await results(1, search);
    assert.match(html, /Invalid filters/);
    assert.doesNotMatch(html, /Performance metrics/);
  }
  for (const kind of [
    "unauthenticated",
    "unavailable",
    "inconsistent",
  ] as const) {
    const html = render({ kind });
    assert.match(html, /role="alert"/);
    assert.doesNotMatch(html, /Performance metrics|No closed trades/);
  }
});
