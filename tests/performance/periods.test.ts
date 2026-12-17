import assert from "node:assert/strict";
import { test } from "node:test";
import {
  periodBounds,
  overviewMonths,
} from "../../src/lib/performance/periods";
import { reportFilters } from "../../src/lib/performance/filters";

const now = new Date("2025-12-31T17:00:00Z");
test("Jakarta midnight rolls day, month and year together including the current day", () => {
  assert.deepEqual(periodBounds("all", now), { start: null, end: null });
  const dates = [
    ["today", "2025-12-31", "2026-01-01"],
    ["last-7", "2025-12-25", "2026-01-01"],
    ["last-30", "2025-12-02", "2026-01-01"],
    ["this-month", "2025-12-31", "2026-01-31"],
    ["last-month", "2025-11-30", "2025-12-31"],
    ["this-year", "2025-12-31", "2026-12-31"],
  ] as const;
  for (const [period, start, end] of dates)
    assert.deepEqual(periodBounds(period, now), {
      start: start + "T17:00:00.000Z",
      end: end + "T17:00:00.000Z",
    });
  assert.equal(overviewMonths(now).length, 12);
  assert.equal(overviewMonths(now)[0], "2025-02");
  assert.equal(overviewMonths(now).at(-1), "2026-01");
  assert.equal(
    periodBounds("today", new Date(now.getTime() - 1)).end,
    now.toISOString(),
  );
});

test("custom includes the entire final day, including leap day", () => {
  assert.deepEqual(periodBounds("custom", now, "2024-02-28", "2024-02-29"), {
    start: "2024-02-27T17:00:00.000Z",
    end: "2024-02-29T17:00:00.000Z",
  });
  assert.equal(
    periodBounds("last-month", new Date("2024-03-01T00:00Z")).end,
    "2024-02-29T17:00:00.000Z",
  );
});
test("reject invalid or ambiguous URL selections", () => {
  for (const search of [
    "period=no",
    "period=custom",
    "period=custom&from=2023-02-29&to=2023-03-01",
    "period=custom&from=2025-02-02&to=2025-02-01",
    "from=2025-01-01",
    "direction=both",
    "symbol=B/USDT",
    "strategy=name:",
    "period=all&period=today",
    "user_id=other",
  ])
    assert.throws(() => reportFilters({ scope: "analytics", search }, now));
});
