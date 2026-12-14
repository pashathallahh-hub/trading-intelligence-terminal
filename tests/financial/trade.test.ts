import assert from "node:assert/strict";
import { test } from "node:test";
import {
  calculateExposure,
  calculateTrade,
} from "../../src/calculations/trade";
import type { TradeInput } from "../../src/types/trade";

const opening = {
  symbol: "BTCUSDT",
  side: "LONG",
  initialMarginUsdt: "20",
  leverage: 5,
  entryPrice: "100000",
  openedAt: "2026-01-31T23:59:00+07:00",
} as const;

const closed = {
  ...opening,
  status: "CLOSED",
  exitPrice: "105000",
  closedAt: "2026-02-01T00:00:00+07:00",
} as const satisfies TradeInput;

test("20 USDT at 5x gives 100 USDT of exposure and 0.001 BTC", () => {
  assert.deepEqual(calculateExposure(opening), {
    positionValueUsdt: "100",
    baseAssetQuantity: "0.001",
  });
});

for (const [side, exitPrice, grossPnlUsdt, outcome] of [
  ["LONG", "105000", "5.00000000", "WIN"],
  ["LONG", "95000", "-5.00000000", "LOSS"],
  ["SHORT", "95000", "5.00000000", "WIN"],
  ["SHORT", "105000", "-5.00000000", "LOSS"],
  ["LONG", "100000", "0.00000000", "BREAKEVEN"],
  ["SHORT", "100000", "0.00000000", "BREAKEVEN"],
] as const) {
  test(`${side} exits at ${exitPrice} for ${grossPnlUsdt} USDT`, () => {
    assert.deepEqual(calculateTrade({ ...closed, side, exitPrice }), {
      status: "CLOSED",
      closedAt: "2026-01-31T17:00:00.000Z",
      positionValueUsdt: "100",
      baseAssetQuantity: "0.001",
      grossPnlUsdt,
      outcome,
    });
  });
}

test("equal opening exposure always yields the same P&L", () => {
  for (const [initialMarginUsdt, leverage] of [
    ["100", 1],
    ["50", 2],
    ["20", 5],
    ["10", 10],
  ] as const) {
    const result = calculateTrade({ ...closed, initialMarginUsdt, leverage });
    assert.equal(result.positionValueUsdt, "100");
    assert.equal(result.grossPnlUsdt, "5.00000000");
  }
});

test("OPEN has exposure with no realized result or outcome", () => {
  assert.deepEqual(calculateTrade({ ...opening, status: "OPEN" }), {
    positionValueUsdt: "100",
    baseAssetQuantity: "0.001",
    status: "OPEN",
    grossPnlUsdt: null,
    outcome: null,
  });
});

test("decimal inputs retain exact cents and quantities", () => {
  const result = calculateTrade({
    ...closed,
    initialMarginUsdt: "0.1",
    leverage: 3,
    entryPrice: "0.1",
    exitPrice: "0.3",
  });
  assert.equal(result.positionValueUsdt, "0.3");
  assert.equal(result.baseAssetQuantity, "3");
  assert.equal(result.grossPnlUsdt, "0.60000000");
});

test("minimum margin and smallest price retain all significant digits", () => {
  const result = calculateTrade({
    ...closed,
    initialMarginUsdt: "0.00000001",
    leverage: 1,
    entryPrice: "0.000000000000000001",
    exitPrice: "0.000000000000000002",
  });
  assert.equal(result.positionValueUsdt, "0.00000001");
  assert.equal(result.baseAssetQuantity, "10000000000");
  assert.equal(result.grossPnlUsdt, "0.00000001");
});

test("large values beyond Number precision retain the last margin digit", () => {
  const result = calculateTrade({
    ...closed,
    initialMarginUsdt: "99999999999999999999.99999999",
    leverage: 3,
    entryPrice: "0.000000000000000001",
    exitPrice: "0.000000000000000002",
  });
  assert.equal(result.positionValueUsdt, "299999999999999999999.99999997");
  assert.equal(result.grossPnlUsdt, "299999999999999999999.99999997");
});

test("a tiny difference between large prices survives subtraction", () => {
  const result = calculateTrade({
    ...closed,
    initialMarginUsdt: "10000000000000000000",
    leverage: 1,
    entryPrice: "10000000000000000000.000000000000000001",
    exitPrice: "10000000000000000000.000000005000000001",
  });
  assert.equal(result.grossPnlUsdt, "0.00000000");
});

for (const [exitPrice, expected, outcome] of [
  ["3.000000015", "0.00000001", "WIN"],
  ["2.999999985", "-0.00000001", "LOSS"],
  ["2.999999985000000001", "0.00000000", "BREAKEVEN"],
  ["3.000000014999999999", "0.00000000", "BREAKEVEN"],
  ["4", "0.33333333", "WIN"],
  ["5", "0.66666667", "WIN"],
] as const) {
  test(`ROUND_HALF_UP with recurring quantity 1/3 and exit ${exitPrice}`, () => {
    const result = calculateTrade({
      ...closed,
      initialMarginUsdt: "1",
      leverage: 1,
      entryPrice: "3",
      exitPrice,
    });
    assert.equal(result.grossPnlUsdt, expected);
    assert.equal(result.outcome, outcome);
  });
}

test("leverage limit is optional and configurable", () => {
  assert.equal(
    calculateExposure({ ...opening, leverage: 1000 }).positionValueUsdt,
    "20000",
  );
  assert.equal(
    calculateExposure(opening, { maxLeverage: 5 }).positionValueUsdt,
    "100",
  );
  assert.throws(
    () => calculateTrade(closed, { maxLeverage: 4 }),
    /configured maximum/,
  );
  assert.throws(
    () => calculateExposure(opening, { maxLeverage: 2.5 }),
    /maxLeverage/,
  );
});

for (const [field, invalid] of Object.entries({
  leverage: [
    undefined,
    0,
    -1,
    2.5,
    NaN,
    Infinity,
    Number.MAX_SAFE_INTEGER + 1,
    "5",
  ],
  initialMarginUsdt: [
    undefined,
    null,
    "0",
    "-1",
    "1.000000001",
    "100000000000000000000",
    0.1,
  ],
  entryPrice: [
    undefined,
    "0",
    "-1",
    "0.0000000000000000001",
    "NaN",
    "Infinity",
    "1e4",
  ],
  exitPrice: [undefined, null, "", "0", "-1", "0xF", "100000000000000000000"],
  stopLoss: ["0", "-1"],
  takeProfit: ["0", "-1"],
  status: [undefined, "CANCELLED", "closed"],
  side: [undefined, "BUY", "long"],
  symbol: [undefined, "  "],
  openedAt: [undefined, "2026-02-29T00:00Z", "2026-02-01T00:00"],
  closedAt: [undefined, null, "invalid", "2026-01-31T16:58:59Z"],
})) {
  test(`rejects invalid or missing ${field} on a closed trade`, () => {
    for (const value of invalid) {
      const input = { ...closed, [field]: value };
      assert.throws(
        () => calculateTrade(input),
        new RegExp(field),
        String(value),
      );
    }
  });
}

test("rejects partial or complete closing data on OPEN trades", () => {
  for (const fields of [
    { exitPrice: "105000" },
    { closedAt: closed.closedAt },
    closed,
  ]) {
    const invalid = {
      ...opening,
      ...fields,
      status: "OPEN",
    } as unknown as TradeInput;
    assert.throws(() => calculateTrade(invalid), /OPEN trades/);
  }
});
