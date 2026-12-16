# V1 realized performance reporting

Overview and Performance Analytics share the authenticated read-only reporting service. The [financial rules](financial-rules-v1.md) remain authoritative.

## Server boundary

Use [getPerformanceReport](../src/lib/performance/repository.ts) with `"overview"` or `"analytics"` and an optional URL query string. Overview ignores Analytics parameters. The independent `getOpenTradeCount()` uses an owner-filtered HEAD request for OPEN rows. It contributes nothing to the financial summary. Its result can reflect a different instant.

The server-only entry points use React request memoization with primitive arguments and the existing cookie-bound Supabase SSR client. No report persists between requests. The [queries](../src/lib/performance/queries.ts) derive the owner with `verifiedUserId`, apply an explicit owner predicate and rely on the existing authenticated SELECT policy. Never pass an owner from a URL. Results carry a `kind` of `ok`, `invalid-filters`, `unauthenticated`, `unavailable` or `inconsistent`. Only success includes data. Consumers must distinguish a failed read from a successful empty selection.

The reporting scan uses the Journal repository's projection and [mapper](../src/lib/trades/mapper.ts), independently of its 25-row history query. It excludes notes, stop loss, take profit and creation metadata. Numeric text casts precede JSON serialization. Margin and prices stay exact strings. Only validated integer leverage becomes a number. The mapper calculates each position once per scan and retains original timestamps. Report consumers receive summaries, monthly totals, recent trades and group results. Do not send the underlying dataset to clients.

## Filters and calendar

Example analytics selection:

```text
period=custom&from=2026-01-01&to=2026-01-31&symbol=BTCUSDT&direction=LONG&strategy=name%3ABreakout
```

- Omit filters for All Time. Supported `period` values are `all`, `today`, `last-7`, `last-30`, `this-month`, `last-month`, `this-year` and `custom`. Unknown or repeated keys, invalid presets, malformed dates and reversed ranges fail validation. Supply both YYYY-MM-DD dates only for custom periods.
- Use the closing instant, regardless of opening date. Evaluate calendar labels in Asia/Jakarta, fixed UTC+07:00 for this application. Start at inclusive midnight and end at exclusive midnight after the final day. January 2026 spans [2025-12-31T17:00Z, 2026-01-31T17:00Z). Rolling periods include today and the previous six or 29 days. Month and year presets use complete calendar boundaries.
- All active predicates use AND. The database filters CLOSED records by owner, close bounds, normalized USDT symbol and LONG or SHORT direction. The application applies the optional strategy predicate after mapping, so database counts include all strategy variants in the underlying selection.
- Use `strategy=unassigned` for null, empty or whitespace-only names. Encode `name:<strategy>` with URLSearchParams for named strategies, including one literally named Unassigned. Group by trimmed lowercase names. The lexicographically first trimmed spelling in each selection is the stable label. A null group key distinguishes missing labels from named strategies. Stored values remain unchanged.

## Retrieval integrity

1. Request an exact filtered count and the latest (updated_at, id) pair. Missing counts fail closed. A verified zero count yields an empty dataset.
2. Read up to 500 rows per request ordered by `closed_at ASC, id ASC`. Advance past the last closing instant or, on a tie, past its UUID. The cursor uses normalized UTC instants at the schema's millisecond precision. A short batch can indicate a lower API limit. Continue until the expected number of unique records is reached.
3. Check owner, status, UUID, order, selected time and dimensions, decimal mapping and financial validity. Reject duplicates, excess rows, missing IDs, premature empty batches or invalid data. Confirm the initial latest record was observed with its original timestamp.
4. For nonempty scans, repeat the count and latest-record check. On observed drift or inconsistent pagination, discard the scan and restart once. Propagate unresolved inconsistencies and transport failures without exposing provider details or partial totals.

These checks do not provide a transactional snapshot. Concurrent writes that preserve both count and marker, changes after the final check, or updates invisible to the latest timestamp can evade detection. Strict point-in-time reporting would require a separate snapshot design. Every request has a 15-second abort signal. This is not an overall report deadline.

## Metrics and reconciliation

The [report service](../src/lib/performance/report.ts) passes mapped results directly to [summarizeRealized](../src/calculations/performance.ts). Decimal.js uses 128 significant digits. Gross results exclude fees and funding. There is no account ROI or mark-to-market calculation.

- Opening value V = initial margin × leverage. Quantity = V ÷ entry. LONG gross = V × (exit − entry) ÷ entry. SHORT gross = V × (entry − exit) ÷ entry. Round once per trade to eight USDT decimals, half up. Classify the rounded sign as WIN, LOSS or BREAKEVEN.
- Total realized gross = sum of canonical CLOSED results. Closed count = wins + losses + breakevens. Win rate = 100 × wins ÷ closed count. Profit factor = sum of positive results ÷ absolute sum of negative results. With losses and no profits it is zero. Without losses it is null, displayed as —. Empty selections have zero total and counts, no events and unavailable win rate, profit factor and maximum drawdown.
- Start cumulative P&L and peak at zero for each selection. Sum simultaneous closes into one event, then add each event chronologically. Peak = max(previous peak, cumulative). Drawdown = peak − cumulative. Maximum drawdown is the largest such decline in USDT. Never import an earlier peak. Events represent changes after the initial zero.
- Compute independent summaries for each direction, symbol and strategy. Retain both direction rows even when one is empty. Use individual trades for counts and ratios. Never average ratios to produce overall values.
- Monthly keys use WIB YYYY-MM. Overview shows the latest 12 calendar months including the current month while retaining all-time KPIs. Analytics spans all selected months or the earliest through latest close for All Time. No trades means count 0 and null amount. A measured flat month has a positive count and canonical zero. Recent results reverse the last five ordered records, preserving the descending UUID tie-break.
- For identical coverage, Overview and Analytics totals must equal the sum of canonical trade results, final cumulative value (zero for no events) and each complete partition by direction, strategy, symbol and month. Compare amounts with Decimal.js before any display rounding. Do not compare a 12-month subset with a longer all-time total.

## Using the reports

- Overview shows all-time realized gross P&L, closed count, win rate and profit factor. OPEN positions appear only as a separate count. **View All** opens the full Journal, which sorts by opening time. Recent closes sort by closing time and then ID, both descending.
- Analytics adds maximum drawdown, the outcome distribution and separate direction, strategy and symbol tables. **Apply** updates the URL and all results together. **Reset Filters** returns to All Time. Suggestions reflect the current selection. Use **Enter strategy…** to specify another name. Filter values appear in browser history, so keep shared URLs private.
- Both pages plot a step line with equally spaced closing events. Monthly bars show gains and losses, a dot marks measured zero, and a gap means no trades. Focus a chart and use the arrow keys, Home or End to read exact values. Escape hides the tooltip.
- Successful Journal creates, edits, closes and deletes revalidate all three routes. A read failure omits the report. A successful empty report displays zero totals and unavailable ratios.

## Verification and limits

The [cross-page test](../tests/performance/cross-page.test.ts) reads two synthetic Journal pages with 35 CLOSED and two OPEN trades. All Time reconciles to 54.99999999 USDT on both pages. The test compares exact amounts, outcome counts, event totals, recent IDs and monthly coverage across 13 selections. These are fixture results only.

**Hosted reconciliation is pending.** With the existing owner session, choose All Time and reset all filters. Compare all Journal pages by closing time, including ties, with Overview and Analytics. Use eight-decimal trade details and decimal sums for the directional, symbol and strategy totals. Check the separate OPEN count, the last five closes and a bounded Jakarta period. Restrict the monthly comparison to matching months. Avoid writes during the comparison and do not share trade details or session data.

## Synthetic measurements

Run each size in a fresh process from the repository root:

```sh
for n in 1000 10000 100000; do
  node_modules/.bin/tsx tests/performance/benchmark.ts "$n"
done
```

Single runs on Linux, Node.js 24.22.3. The real Supabase client used a local mock response generator with distinct close times, two symbols and three normalized strategy groups. Retrieval includes synthetic data generation, SDK transport simulation, mapping and per-trade calculations. Aggregation includes overall events, monthly series and grouped summaries. Peak resident memory is the process high-water mark through aggregation, including runtime overhead. Reconciliation runs immediately afterward.

|  Trades | Data batches | Count checks | Retrieval (ms) | Aggregation (ms) | Peak RSS (KiB) | Verified total (USDT) |
| ------: | -----------: | -----------: | -------------: | ---------------: | -------------: | --------------------: |
|   1,000 |            2 |            2 |             75 |               68 |         96,368 |                 1,750 |
|  10,000 |           20 |            2 |            266 |              626 |        167,188 |                17,500 |
| 100,000 |          200 |            2 |          2,571 |            2,604 |        447,872 |               175,000 |

All sizes reconciled. A separate disposable PostgreSQL 17 and PostgREST 13.0.7 check used a simulated authenticated owner, the existing migrations and an API limit of 173. Of 1,005 CLOSED rows, 1,003 shared a selected closing instant. Six batches produced one event and 5,015 USDT. Two out-of-range rows were excluded and a separate OPEN count returned one.

These are not hosted latency estimates. Network round trips, exact counts and latest-update ordering add cost. Memory grows with rows and distinct events. At 100,000 rows the measured 5.175 seconds and roughly 437 MiB before network overhead are a risk for interactive requests. Benchmark deployment limits and query plans before large-history rollout. Consider bounded reporting periods, incremental server-side grouping or a separately approved database reporting design with snapshot guarantees. Never silently cap history or sample financial results.
