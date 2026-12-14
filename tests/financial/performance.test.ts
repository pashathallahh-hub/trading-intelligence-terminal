import assert from "node:assert/strict";
import { test } from "node:test";
import { calculateTrade } from "../../src/calculations/trade";
import { summarizeRealized } from "../../src/calculations/performance";

const entry = {
  symbol: "BTCUSDT",
  side: "LONG",
  initialMarginUsdt: "20",
  leverage: 5,
  entryPrice: "100",
  openedAt: "2026-02-01T00:00Z",
} as const;

function close(exitPrice: string, closedAt: string) {
  return calculateTrade({ ...entry, status: "CLOSED", exitPrice, closedAt });
}

test("empty and OPEN-only selections have no realized metrics", () => {
  const open = calculateTrade({ ...entry, status: "OPEN" });
  for (const selection of [[], [open]]) {
    assert.deepEqual(summarizeRealized(selection), {
      closedTrades: 0,
      wins: 0,
      losses: 0,
      breakevens: 0,
      totalGrossPnlUsdt: "0.00000000",
      winRatePercent: null,
      profitFactor: null,
      maxDrawdownUsdt: null,
      events: [],
    });
  }
});

test("group simultaneous closes by instant, count independent trades and include breakeven", () => {
  const trades = [
    close("92", "2026-02-01T02:00Z"),
    close("109", "2026-02-01T01:00Z"),
    close("100", "2026-02-01T01:00Z"),
    close("96", "2026-02-01T08:00+07:00"),
    calculateTrade({ ...entry, status: "OPEN" }),
  ];
  const summary = summarizeRealized(trades);
  assert.deepEqual(summary, summarizeRealized([...trades].reverse()));
  assert.deepEqual(summary, {
    closedTrades: 4,
    wins: 1,
    losses: 2,
    breakevens: 1,
    totalGrossPnlUsdt: "-3.00000000",
    winRatePercent: "25",
    profitFactor: "0.75",
    maxDrawdownUsdt: "8.00000000",
    events: [
      {
        closedAt: "2026-02-01T01:00:00.000Z",
        grossPnlUsdt: "5.00000000",
        cumulativeGrossPnlUsdt: "5.00000000",
        drawdownUsdt: "0.00000000",
      },
      {
        closedAt: "2026-02-01T02:00:00.000Z",
        grossPnlUsdt: "-8.00000000",
        cumulativeGrossPnlUsdt: "-3.00000000",
        drawdownUsdt: "8.00000000",
      },
    ],
  });
});

test("a selected period starts at zero and retains the worst decline after recovery", () => {
  const summary = summarizeRealized([
    close("95", "2026-02-01T00:00Z"),
    close("98", "2026-02-02T00:00Z"),
    close("109", "2026-02-03T00:00Z"),
  ]);
  assert.equal(summary.maxDrawdownUsdt, "7.00000000");
  assert.equal(summary.totalGrossPnlUsdt, "2.00000000");
  assert.equal(summary.events.at(-1)?.drawdownUsdt, "0.00000000");
});

test("profit factor is unavailable without losses and zero with only losses", () => {
  const time = "2026-02-01T01:00Z";
  assert.equal(summarizeRealized([close("101", time)]).profitFactor, null);
  assert.equal(summarizeRealized([close("100", time)]).profitFactor, null);
  assert.equal(summarizeRealized([close("99", time)]).profitFactor, "0");
});

test("sum canonical trade amounts after rounding each independent position", () => {
  const result = calculateTrade({
    ...entry,
    status: "CLOSED",
    initialMarginUsdt: "1",
    leverage: 1,
    entryPrice: "2",
    exitPrice: "2.00000001",
    closedAt: "2026-02-01T01:00Z",
  });
  const summary = summarizeRealized([result, result]);
  assert.equal(summary.closedTrades, 2);
  assert.equal(summary.wins, 2);
  assert.equal(summary.events.length, 1);
  assert.equal(summary.totalGrossPnlUsdt, "0.00000002");
});
