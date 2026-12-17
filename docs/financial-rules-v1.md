# V1 financial rules

**Gross P&L / Before Fees & Funding**

This is the financial specification for the Trading Intelligence Terminal. It supersedes the earlier fill, cost allocation, net performance and ROI sections of the V1 project context. The Journal, Overview and Analytics use one Decimal.js engine for gross P&L before fees and funding. See [realized reporting](performance-analytics-v1.md) for page coverage and filters.

## Trade identity and lifecycle

One account and one portfolio cover manually recorded Bybit USDT linear perpetuals in isolated mode. Each opening creates an independent trade, including repeated pairs and directions. Keep one average entry price and one average exit price for the full position.

| State  | Required information                                                                       | Result                                                                                                            |
| ------ | ------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------- |
| OPEN   | Symbol, LONG or SHORT, initial margin, opening leverage, entry price, opening time         | Opening exposure and base quantity. Exit price and close time are absent or null. Gross P&L and outcome are null. |
| CLOSED | All opening fields plus a positive average exit price and closing time at or after opening | Full realized gross P&L and WIN, LOSS or BREAKEVEN                                                                |

Stop loss and take profit are optional positive prices. Strategy and notes are optional text. They do not enter the calculation. A historical trade can be recorded directly as CLOSED. Corrections to CLOSED trades and deletion of any trade require confirmation. Ordinary reopening and partial exits are unsupported.

Use Asia/Jakarta for display and reporting. Supply ISO dates and times with an explicit UTC offset or Z, to millisecond precision or coarser. The engine normalizes close times to UTC. Group calendar periods by the Jakarta close date. For example, 31 January at 17:00 UTC belongs to 1 February in Jakarta.

## Opening exposure

Enter the **pure initial isolated margin** corresponding to opening exposure and the integer leverage selected at entry. Both are fixed opening inputs. Correct data entry mistakes against the original trade record.

- Position Value (USDT) = Initial Margin (USDT) × Leverage
- Base Asset Quantity = Position Value ÷ Average Entry Price

Derive both values on demand. Position Value represents opening notional and has no independently editable field. Later additions or reductions of isolated collateral and changes of leverage are outside V1. Collateral changes alone leave the original traded quantity and price-based P&L intact. The calculation assumes fixed quantity until full closure.

**Optional historical reconciliation.** V1 is fully manual. Comparing results with historical Bybit trades is optional and is outside the V1 implementation requirements. V1 requires no Bybit API integration or synchronization.

An exchange collateral figure can include other amounts or rounding differences. Multiplying that figure by leverage can misstate exposure and every dependent result. When checking an actual trade, compare the reconstructed value with executed quantity × average entry price. Compare P&L with the gross price movement for the same quantity. An account settlement that includes costs can differ.

## Gross realized P&L

For opening value V, average entry E and average exit X, use the following formulas.

| Side  | Gross P&L in USDT |
| ----- | ----------------- |
| LONG  | V × (X − E) ÷ E   |
| SHORT | V × (E − X) ÷ E   |

Apply leverage once when deriving V. Multiply before dividing to avoid using a rounded base quantity. V1 excludes fees, funding, ROI, liquidation price and maintenance margin. Open positions have no unrealized calculation because the journal has no live price source.

### Hand-calculated checks

A BTCUSDT trade with 20 USDT initial margin and 5× leverage has 100 USDT opening value. Entry at 100,000 USDT implies 0.001 BTC. These examples are test expectations only.

| Side  | Exit price | Gross result                                  |
| ----- | ---------: | --------------------------------------------- |
| LONG  |    105,000 | 100 × (105,000 − 100,000) ÷ 100,000 = +5 USDT |
| LONG  |     95,000 | 100 × (95,000 − 100,000) ÷ 100,000 = −5 USDT  |
| SHORT |     95,000 | 100 × (100,000 − 95,000) ÷ 100,000 = +5 USDT  |
| SHORT |    105,000 | 100 × (100,000 − 105,000) ÷ 100,000 = −5 USDT |

## Precision and module contract

The pure TypeScript functions accept the types in [trade.ts](../src/types/trade.ts). Use plain decimal strings for money and prices, with a period as separator, digits before the period and no grouping or exponent. The Journal transports margin and prices as exact decimal strings. Its table displays USDT amounts with at most one decimal unless rounding would hide a nonzero value. Prices retain significant digits. Details show canonical eight-decimal gross P&L. The engine rejects invalid input with a field-specific error.

| Input                           | Engine contract                                          | Stage 4A PostgreSQL storage                                                                 |
| ------------------------------- | -------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Initial margin                  | Positive, up to 20 whole digits and 8 fractional digits  | NUMERIC(28,8)                                                                               |
| Entry, exit and optional prices | Positive, up to 20 whole digits and 18 fractional digits | NUMERIC(38,18)                                                                              |
| Leverage                        | Integer 1–2,147,483,647, optional tighter maxLeverage    | `NUMERIC NOT NULL CHECK (leverage BETWEEN 1 AND 2147483647 AND leverage = trunc(leverage))` |

Leverage remains an integer in the application. Both the TypeScript engine and the database reject fractional leverage. The [Stage 4A migration](../supabase/migrations/20261214000000_create_trades.sql) intentionally uses `NUMERIC` without a fixed scale so the constraint sees the fraction before any rounding. A plain `INTEGER` column can round input before the check runs. Do not switch to `INTEGER` without a separate technical review.

The engine and database share the same storage ceiling of 2,147,483,647. There is no default exchange maximum. Validate leverage before conversion from form text to prevent truncation or rounding of fractional values. Reject excess input scale before database writes.

- [calculateExposure](../src/calculations/trade.ts) returns opening value and quantity as decimal strings. Repeating quotients use 128 significant digits.
- [calculateTrade](../src/calculations/trade.ts) validates trade state and returns exposure, canonical gross P&L and outcome. The isolated decimal.js context uses 128 significant digits. Round gross P&L once to eight decimal places using ROUND_HALF_UP. Exact half units round away from zero. Normalize signed zero to 0.00000000. Classify the canonical amount by sign before display formatting.
- [summarizeRealized](../src/calculations/performance.ts) accepts calculateTrade results for a preselected period. Callers select the reporting period and other filters. The summary operates independently of the server, database and UI.

## Realized reporting

1. Exclude OPEN trades. Count every CLOSED trade individually. Aggregate the rounded per-trade results, preserving eight decimal places.
2. Win rate is 100 × wins ÷ closed trades. Breakeven is a separate outcome included in the denominator.
3. Profit factor is total positive gross P&L divided by the magnitude of total negative gross P&L. With no losses return null. Display **—**. For a nonempty selection without losses, the KPI explains “No losing trades”. With only losses the factor is zero.
4. Group identical closing instants into one event for the cumulative curve and drawdown only. Order events chronologically. Start cumulative P&L and running peak at zero for each selection.
5. Add each event to cumulative gross P&L. Update the peak to the greater of its previous value and the new cumulative amount. Drawdown is peak minus cumulative P&L, in USDT. Maximum drawdown is the largest such decline, including a loss from the initial zero.
6. With no closed trades, return zero counts, an empty series, zero summed P&L and null for win rate, profit factor and maximum drawdown. Use the count to distinguish an empty selection from measured breakeven.

Display USDT totals and drawdown to at most one decimal. Preserve the significant digits of tiny nonzero amounts that would otherwise round to zero. Win rate uses at most one decimal and profit factor at most two. Compact labels omit trailing zeros. Use canonical amounts for comparisons, including after a historical correction.

Run `npm test` to verify financial rules independently of the application shell.
