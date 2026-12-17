import assert from "node:assert/strict";
import { test } from "node:test";
import { PGlite } from "@electric-sql/pglite";

import { calculateTrade } from "../../src/calculations/trade";
import {
  fromTradeRow,
  toTradeFields,
  TRADE_SELECT,
} from "../../src/lib/trades/mapper";
import type { TradeRow } from "../../src/types/journal";
import type { TradeInput } from "../../src/types/trade";

const metadata = {
  id: crypto.randomUUID(),
  user_id: crypto.randomUUID(),
  created_at: "2026-01-31T16:45:01.000009+00:00",
  updated_at: "2026-02-01T01:02:03.123456+07:00",
};

const open = {
  symbol: "BTCUSDT",
  side: "LONG",
  initial_margin_usdt: "20.00000000",
  leverage: "5.00",
  entry_price: "100000.000000000000000000",
  exit_price: null,
  stop_loss: null,
  take_profit: null,
  status: "OPEN",
  opened_at: "2026-01-31T16:45:01.120+00:00",
  closed_at: null,
  strategy: null,
  notes: null,
} as const;

const closed = {
  ...open,
  side: "SHORT",
  exit_price: "95000.000000000000000001",
  stop_loss: "104000.000000000000000010",
  take_profit: "93000.000000000000000040",
  status: "CLOSED",
  closed_at: "2026-02-01T00:00:00+07:00",
  strategy: "Reversal",
  notes: "Line one\nLine two",
} as const;

test("OPEN rows keep metadata separate and preserve null optionals", () => {
  const record = fromTradeRow({ ...metadata, ...open });
  assert.deepEqual(record, {
    id: metadata.id,
    userId: metadata.user_id,
    createdAt: metadata.created_at,
    updatedAt: metadata.updated_at,
    input: {
      symbol: "BTCUSDT",
      side: "LONG",
      status: "OPEN",
      initialMarginUsdt: open.initial_margin_usdt,
      leverage: 5,
      entryPrice: open.entry_price,
      openedAt: open.opened_at,
      exitPrice: null,
      closedAt: null,
      stopLoss: null,
      takeProfit: null,
      strategy: null,
      notes: null,
    },
  });
  assert.equal(calculateTrade(record.input).grossPnlUsdt, null);
  assert.deepEqual(toTradeFields(record.input), { ...open, leverage: 5 });
});

test("CLOSED rows preserve price scale, text and original timestamps across edits", () => {
  const { input, updatedAt } = fromTradeRow({ ...metadata, ...closed });
  assert.equal(updatedAt, metadata.updated_at);
  assert.equal(input.closedAt, closed.closed_at);
  assert.equal(input.exitPrice, closed.exit_price);
  assert.equal(input.stopLoss, closed.stop_loss);
  assert.equal(input.takeProfit, closed.take_profit);
  assert.equal(calculateTrade(input).grossPnlUsdt, "5.00000000");
  assert.deepEqual(toTradeFields({ ...input, notes: "Corrected" }), {
    ...closed,
    leverage: 5,
    notes: "Corrected",
  });
});

test("write mapping normalizes symbols, fills absent optional fields and excludes extra properties", () => {
  const supplied = {
    ...metadata,
    userId: metadata.user_id,
    createdAt: metadata.created_at,
    updatedAt: metadata.updated_at,
    grossPnlUsdt: "999",
    positionValueUsdt: "100",
    symbol: "  btcusdt ",
    side: "LONG",
    status: "OPEN",
    leverage: 5,
    initialMarginUsdt: open.initial_margin_usdt,
    entryPrice: open.entry_price,
    openedAt: open.opened_at,
  } as const;
  assert.deepEqual(toTradeFields(supplied), { ...open, leverage: 5 });
});

test("reject uncast numbers even if they appear to be safe integers", () => {
  for (const field of [
    "initial_margin_usdt",
    "leverage",
    "entry_price",
    "exit_price",
    "stop_loss",
    "take_profit",
  ]) {
    assert.throws(
      () => fromTradeRow({ ...metadata, ...closed, [field]: 1 }),
      /text|decimal string/,
    );
  }
});

test("reject invalid numeric, status and time combinations at both boundaries", () => {
  for (const change of [
    { leverage: "2.000000000000000001" },
    { leverage: "0" },
    { leverage: "2147483648" },
    { entry_price: "1.1234567890123456789" },
    { initial_margin_usdt: "0.000000001" },
    { exit_price: null },
    { closed_at: null },
    { status: "OPEN" },
    { status: "CANCELLED" },
    { closed_at: "2025-01-01T00:00:00Z" },
    { updated_at: null },
  ]) {
    assert.throws(() =>
      fromTradeRow({ ...metadata, ...closed, ...change } as TradeRow),
    );
  }
  const { input } = fromTradeRow({ ...metadata, ...open });
  for (const change of [
    { entryPrice: 100 },
    { initialMarginUsdt: 1 },
    { stopLoss: "0" },
    { exitPrice: "1" },
    { symbol: "USDT" },
    { leverage: 2.5 },
    { notes: 1 },
  ]) {
    assert.throws(() => toTradeFields({ ...input, ...change } as TradeInput));
  }
});

test("PostgreSQL text projection preserves every decimal through JSON parsing", async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  const exact = {
    initial_margin_usdt: "99999999999999999999.99999999",
    leverage: "2147483647",
    entry_price: "10000000000000000000.000000000000000001",
    exit_price: "10000000000000000000.000000000000000002",
    stop_loss: "0.000000000000000001",
    take_profit: "99999999999999999999.999999999999999999",
  };
  // Exercise casts in PostgreSQL before serializing, as in a Data API response.
  const { rows } = await db.query<{ payload: string }>(
    `
    WITH fixture AS (
      SELECT $1::numeric(28,8) AS initial_margin_usdt, $2::numeric AS leverage,
             $3::numeric(38,18) AS entry_price, $4::numeric(38,18) AS exit_price,
             $5::numeric(38,18) AS stop_loss, $6::numeric(38,18) AS take_profit,
             $7::uuid AS id, $8::uuid AS user_id, $9::timestamptz AS created_at,
             $10::timestamptz AS updated_at, 'BTCUSDT' AS symbol, 'LONG' AS side,
             'CLOSED' AS status, now()::timestamptz(3) AS opened_at,
             now()::timestamptz(3) AS closed_at, null AS strategy, null AS notes
    )
    SELECT row_to_json(projected)::text AS payload FROM (SELECT ${TRADE_SELECT} FROM fixture) projected
  `,
    [
      ...Object.values(exact),
      metadata.id,
      metadata.user_id,
      metadata.created_at,
      metadata.updated_at,
    ],
  );
  const row: TradeRow = JSON.parse(rows[0].payload);
  for (const [key, value] of Object.entries(exact)) {
    assert.equal(row[key as keyof TradeRow], value);
  }
  const { input } = fromTradeRow(row);
  const fields = toTradeFields(input);
  assert.equal(fields.leverage, 2147483647);
  assert.equal(fields.entry_price, exact.entry_price);
  assert.equal(fields.exit_price, exact.exit_price);
  assert.equal(fields.initial_margin_usdt, exact.initial_margin_usdt);
  assert.equal(fields.stop_loss, exact.stop_loss);
  assert.equal(fields.take_profit, exact.take_profit);
});
