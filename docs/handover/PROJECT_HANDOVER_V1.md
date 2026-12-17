# Trading Intelligence Terminal — V1 handover

This private, single-owner application records manual Bybit USDT linear perpetual trades and explains realized performance in USDT. The owner enters and corrects historical records. There is no exchange connection or order execution. Stage 6 completes the reporting implementation. Hosted financial reconciliation and recovery readiness remain open.

## Identify the checkpoint

Use [pashathallahh-hub/trading-intelligence-terminal](https://github.com/pashathallahh-hub/trading-intelligence-terminal) on branch [work](https://github.com/pashathallahh-hub/trading-intelligence-terminal/tree/work). This document ships in the combined V1 checkpoint, the direct child of Stage 5 commit `481ea8721c414d92c16be63a47a3163a98b641f8` with subject `feat: integrate overview dashboard and performance analytics`. Resolve it in a full clone even after the branch advances.

```sh
git fetch origin work
git log origin/work --format='%H %P %s' --fixed-strings --grep='feat: integrate overview dashboard and performance analytics'
git status --short --branch
```

Match the full parent and exact subject. Confirm the four documents in this directory are present at that revision. Check for subsequent approvals before choosing a development base. The [task list](../../TASKS.md) records the pre-checkpoint review state. Git history establishes which revisions actually shipped.

## How V1 evolved

| Stage | Deliverable and decision                                                                                                                                                                |
| ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1     | [Original project context](../../Trading_Intelligence_Terminal_Project_Context_V1.md) and architecture review. Its initial status and provisional financial assumptions are historical. |
| 2     | Responsive dark App Router shell, sidebar and four workspace routes in `2c6123d`.                                                                                                       |
| 3     | Decimal engine and validation in `17920cc`. Opening margin and integer leverage determine exposure. Journal and Settings copy followed in `9bf2089`.                                    |
| 4     | Trade schema in `fa147fa`, SSR clients in `e397e53`, private password authentication and ownership policies in `a272cfd`.                                                               |
| 5     | Journal validation, mapping, history, manual lifecycle and recovery guidance in `481ea87`.                                                                                              |
| 6     | Shared reporting, Overview, Analytics, cross-page reconciliation, responsive refinements, regression verification and this handover.                                                    |

## Runtime and conventions

The checkpoint was checked with Node.js 24.22.3 and npm 11.19.1. The project accepts Node.js 22 or 24. Use [package.json](../../package.json) for scripts and [package-lock.json](../../package-lock.json) for reproducible installs. The direct packages below were inspected with `npm ls --depth=0`.

**Runtime**

`@fontsource-variable/geist@5.3.1`, `@radix-ui/react-dialog@1.3.4`, `@radix-ui/react-slot@1.5.3`, `@supabase/ssr@0.12.7`, `@supabase/supabase-js@2.120.0`, `class-variance-authority@0.7.1`, `clsx@2.1.1`, `decimal.js@10.6.0`, `lucide-react@1.91.0`, `next@16.5.1`, `react@19.3.1`, `react-dom@19.3.1`, `tailwind-merge@3.7.3`.

**Development**

`@electric-sql/pglite@0.6.3`, `@tailwindcss/postcss@4.3.5`, `@types/node@24.19.5`, `@types/react@19.3.3`, `@types/react-dom@19.3.0`, `eslint@9.39.5`, `eslint-config-next@16.5.1`, `prettier@3.10.3`, `tailwindcss@4.3.5`, `tsx@4.23.16`, `typescript@5.9.3`.

Use strict TypeScript, the `@/` alias for `src/`, server components for authenticated reads and client components for interaction. Reuse the [design system](../../DESIGN_SYSTEM.md), Tailwind tokens, local UI primitives, Radix dialogs and Lucide icons. Keep decimal calculations outside React. Format edited files with Prettier and keep ESLint warning-free.

## Route and code map

The [terminal layout](<../../src/app/(terminal)/layout.tsx>) wraps protected pages in TerminalShell. The route group does not appear in URLs. Each protected page checks the session again.

| URL        | Behavior and entry points                                                                                                                                                                                                                                                                                                                                                                                 |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| /login     | PasswordForm calls the browser password helper. Verified sessions redirect to Overview.                                                                                                                                                                                                                                                                                                                   |
| /          | [Overview](../../src/components/performance/overview.tsx) loads one all-time report and a separate OPEN count in parallel. Four KPIs show realized gross P&L, closed count, win rate and profit factor. Charts show cumulative results and the latest 12 Jakarta months including this month. Recent trades show five closes ordered by closing instant then UUID descending. View All opens the Journal. |
| /journal   | JournalHistory and TradeTable display up to 25 trades per page, newest opening then UUID descending. AddTradeDialog, TradeActions and DeleteTradeDialog call the [Journal actions](<../../src/app/(terminal)/journal/actions.ts>).                                                                                                                                                                        |
| /analytics | [Analytics](../../src/components/performance/analytics.tsx) uses one selection for the four shared KPIs, maximum drawdown, both charts, outcome counts and percentages, and separate direction, strategy and symbol tables.                                                                                                                                                                               |
| /settings  | Displays workspace defaults. There is no account administration UI.                                                                                                                                                                                                                                                                                                                                       |

### Journal data path

1. Create an OPEN position or enter an already CLOSED trade. Every opening is independent, including repeated symbol and direction. View details before correcting a record. OPEN edits retain status. Closing supplies a positive average exit and a close time at or after opening. Corrections to CLOSED records require explicit historical confirmation. Reopening is forbidden. Individual deletion requires confirmation and is permanent.
2. [Trade repositories](../../src/lib/trades/repository.ts) use the server client. The [mapper](../../src/lib/trades/mapper.ts) requests numeric text casts before JSON parsing, maps database fields to application types, and separates database-managed values from write inputs. Keep original timestamp strings for unchanged inputs and the exact audit version for conflict checks.
3. Create, update and delete independently verify the session. Updates and deletes check owner, ID and exact `updated_at`. Updates also check prior status. Reload stale rows and check history after an unconfirmed write before retrying. Successful mutations revalidate all three data pages.

### Reporting data path

The [server-only repository](../../src/lib/performance/repository.ts) uses React request memoization. [Queries](../../src/lib/performance/queries.ts) verify the owner and scan selected CLOSED rows in ascending close-time and UUID order, up to 500 per batch. Counts and the latest update marker guard against incomplete reads. Detected drift retries once. There is no persistent cache or transactional snapshot across requests. Large selections still require time and memory proportional to history.

[Report aggregation](../../src/lib/performance/report.ts) consumes the complete selection independently of Journal pagination. Analytics defaults to All Time. Other presets are Today, Last 7 Days, Last 30 Days, This Month, Last Month, This Year and Custom. Combine date, symbol, LONG or SHORT and strategy with AND. Apply writes URL parameters. Reset Filters restores All Time. Strategy grouping trims and folds case, preserves stored values and separates blank or null Unassigned from a literal named strategy. See [filter syntax and report checks](../performance-analytics-v1.md).

Suspense shows loading feedback. Empty history, no matches, invalid filters, expired sessions and failed reads have separate handling. A failed scan never supplies partial totals. On Overview either failed read suppresses the dashboard. Monthly gaps represent no trades and a dot marks measured breakeven. Chart tooltips support pointer and keyboard navigation. JavaScript number conversion of money is confined to drawing coordinates.

## Financial contract

The [V1 financial rules](../financial-rules-v1.md) govern all changes. Read [trade.ts](../../src/calculations/trade.ts) and [performance.ts](../../src/calculations/performance.ts) with the corresponding tests.

- Isolated opening margin M in USDT and whole leverage L are fixed entry inputs. Position value V = M × L. Quantity = V ÷ average entry E. Subsequent collateral and leverage changes are outside V1. There is one average entry and one full exit X. No multiple fills or partial exits.
- LONG gross = V × (X − E) ÷ E. SHORT gross = V × (E − X) ÷ E. Divide last. Decimal.js uses 128 significant digits and ROUND_HALF_UP to eight USDT decimals per trade. Classify the canonical sign as WIN, LOSS or BREAKEVEN. Sum canonical values. OPEN positions have no realized outcome.
- Win rate = 100 × wins ÷ all closes including breakevens. Profit factor = positive gross sum ÷ absolute negative gross sum, unavailable without losses. Empty selections have zero counts and total, with unavailable ratios and drawdown.
- Start cumulative P&L and peak at zero for each selection. Sum simultaneous closes before advancing the step line. Maximum drawdown is the largest running peak minus cumulative value in absolute USDT. Counts and ratios still use individual trades.
- Use Asia/Jakarta (WIB, UTC+7) close dates, from inclusive midnight to exclusive midnight after the last day. Compare monthly totals only for equivalent coverage. Compact amounts show at most one decimal unless that would hide a small nonzero amount. Win rate uses at most one decimal and profit factor two. Omit trailing zeros and display unavailable values as —.
- Gross results exclude fees and funding. There is no ROI, unrealized P&L, liquidation calculation or live pricing.

## Storage and security

Follow [Supabase setup](../supabase-setup.md) and [private authentication](../auth-security-v1.md). The environment names are `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Configure a disposable development project separately. Keep local settings out of Git. Never use privileged application keys.

The owner provisions one confirmed email/password account in the Dashboard. Disable public signups, anonymous access and unused providers. There is no UUID allowlist. Another valid account could sign in if provisioned. Browser login uses signInWithPassword. The SSR server client awaits cookies. [Next.js proxy](../../src/proxy.ts) refreshes cookies, verifies claims, redirects visitors and sets private, no-store responses. Server checks reject missing or anonymous identities. Logout signs out locally.

The [schema reference](../../DATABASE_SCHEMA.md) details the two migrations in order.

1. [20261214000000_create_trades.sql](../../supabase/migrations/20261214000000_create_trades.sql) creates public.trades with a UUID ID, user_id referencing auth.users with ON DELETE RESTRICT, symbol, side, initial margin NUMERIC(28,8), leverage, entry and exit prices and optional stop/target NUMERIC(38,18), status, opening and closing timestamps, strategy, notes and audit timestamps. Unscaled NUMERIC checks integer leverage from 1 through 2,147,483,647 without silently rounding fractions. Preserve this design. The trigger maintains timestamps and rejects reopening. Derived results are calculated on read.
2. [20261214000100_trades_owner_policies.sql](../../supabase/migrations/20261214000100_trades_owner_policies.sql) grants authenticated SELECT and DELETE and limited INSERT and UPDATE columns. The four policies trades_select_owner, trades_insert_owner, trades_update_owner and trades_delete_owner require auth.uid() = user_id on applicable rows. UPDATE checks old and new ownership. Clients cannot update ownership or write ID or audit fields. Anonymous and service_role table grants remain revoked.

## Run and verify

From the repository root, run `npm ci` on a fresh checkout. Follow the setup guide before `npm run dev`. Stop the development server before building in the same tree. Use only synthetic data for mutation tests.

```sh
npm test
npm run typecheck
npm run lint
npm run format:check
npm run build
git diff --check
node --import tsx --test tests/journal/create.browser.mjs tests/performance/*.browser.mjs
```

Run `npm start` and then `npm run test:smoke` in another terminal. Browser suites need Playwright and Chromium available in the test environment. The [README](../../README.md) describes the test doubles and local port override.

- **Isolated Stage 6 baseline.** 119 automated tests, nine signed-out smoke tests and five browser regressions. Full-page checks used synthetic data at 1440, 768, 390 and 320 pixels. Preserve exact [cross-page reconciliation](../../tests/performance/cross-page.test.ts), fractional leverage rejection, rounding boundaries, simultaneous closes, stale writes, owner isolation, protected columns and route checks.
- **Hosted evidence.** The owner reported executing both migrations and confirming the table, RLS and four policies. Migration tracking history remains unverified. Full hosted financial reconciliation remains pending. Use the existing owner session only for authorized read-only comparisons. Never infer production totals from fixtures.
- **Recovery pending.** Follow [backup and recovery](../database-backup-and-recovery.md) for private export, identity mapping, disposable restore and post-restore comparisons. No production backup or successful recovery drill is claimed. Confirm coverage, retention and restoration separately.
- **Scope limits.** Journal search and advanced Journal filters are placeholders outside this V1 checkpoint. Analytics filters work independently. Private rollout and operational sign-off remain separate. Refer to the [proposed roadmap](V2_ROADMAP.md) only after explicit direction to plan V2.
