import assert from "node:assert/strict";
import { test } from "node:test";

import {
  calculateExposure,
  calculateTrade,
} from "../../src/calculations/trade";
import { parseLeverage } from "../../src/validation/leverage";
import { normalizeSymbol } from "../../src/validation/symbol";

const trade = {
  symbol: "BTCUSDT",
  side: "LONG",
  status: "OPEN",
  initialMarginUsdt: "20",
  leverage: 5,
  entryPrice: "100000",
  openedAt: "2026-01-01T00:00Z",
} as const;

test("symbols normalize before calculation without changing financial results", () => {
  for (const [raw, canonical] of [
    ["BTCUSDT", "BTCUSDT"],
    ["  ethusdt\t", "ETHUSDT"],
    ["1000PePeUsDt", "1000PEPEUSDT"],
    ["1inchusdt", "1INCHUSDT"],
  ]) {
    assert.equal(normalizeSymbol(raw), canonical);
    assert.deepEqual(
      calculateTrade({ ...trade, symbol: raw }),
      calculateTrade(trade),
    );
  }
});

test("shared validation rejects missing bases, whitespace, separators and other quotes", () => {
  for (const symbol of [
    "",
    " ",
    "USDT",
    " usdt ",
    "BTC",
    "ETHUSDC",
    "BTC USDT",
    "BTC\nUSDT",
    "BT\tCUSDT",
    "BTC/USDT",
    "BTC-USDT",
    "BTCUSDT.P",
    "BTC\0USDT",
  ]) {
    assert.throws(() => normalizeSymbol(symbol), /symbol/);
    assert.throws(() => calculateTrade({ ...trade, symbol }), /symbol/);
  }
});

test("leverage is validated as digits before conversion", () => {
  assert.equal(parseLeverage("1"), 1);
  assert.equal(parseLeverage("2147483647"), 2147483647);
  for (const input of [
    "",
    " ",
    "0",
    "-1",
    "2.5",
    "5.0",
    "5.000000000000000001",
    "2147483647.0000000001",
    "2147483648",
    "5x",
    "1e2",
    "0x10",
    "Infinity",
    "NaN",
  ]) {
    assert.throws(() => parseLeverage(input), /leverage/);
  }
});

test("both calculation entry points enforce the storage ceiling and any tighter limit", () => {
  for (const leverage of [1, 2147483647]) {
    const input = { ...trade, leverage };
    assert.equal(
      calculateTrade(input).positionValueUsdt,
      calculateExposure(input).positionValueUsdt,
    );
  }
  for (const leverage of [0, 1.1, 2147483648, Number.MAX_SAFE_INTEGER]) {
    const input = { ...trade, leverage };
    assert.throws(() => calculateExposure(input), /leverage/);
    assert.throws(() => calculateTrade(input), /leverage/);
  }
  assert.throws(
    () => calculateTrade(trade, { maxLeverage: 4 }),
    /configured maximum/,
  );
});
