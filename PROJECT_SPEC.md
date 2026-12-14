# Trading Intelligence Terminal — Project Context (V1)

**Document purpose:** Source of truth for the V1 product scope, requirements, architecture, and implementation sequence. Use this document as the primary context when working with ChatGPT or Codex.

**Current status:** Product direction and V1 scope defined. Implementation has not yet been confirmed as started. Decisions not yet made are explicitly listed below; do not silently invent them.

---

## 1. Product vision

Build a private, personal cryptocurrency **Trading Intelligence Terminal** for recording trades and understanding trading performance. The first release must prioritize correct data, trustworthy financial calculations, and a useful visual dashboard—not merely a static UI mockup.

### Version 1 — current scope

V1 contains only:

1. **Trading Journal:** manually record, edit, review, and manage trades.
2. **Performance Dashboard & Analytics:** visualize realized trading performance through KPI cards, equity/P&L curves, monthly summaries, and breakdowns.

### Version 2 — explicitly deferred

Do not implement these in V1:

- Market news aggregation or Market Pulse.
- Geopolitics, macroeconomic events, policy updates, or viral narratives.
- Token launches, listings, delistings, or on-chain/whale activity feeds.
- AI news summaries, sentiment, or AI-generated trading signals.
- Event-to-trade analysis and automated market intelligence.

Keep the architecture reasonably extensible, but do not build V2 tables, APIs, integrations, or UI merely in anticipation of future features. Revisit them only after V1 is stable and the user explicitly starts V2.

---

## 2. Confirmed product decisions

- Product: personal/private dashboard.
- Exchange context: Bybit.
- Account model: one account / one portfolio.
- Trade data entry: manual.
- No Bybit API connection in V1.
- No automatic order placement or trade execution.
- No public registration or multi-user SaaS product requirements.
- Visual direction: **professional Trading Terminal** (direction A), with modern SaaS cleanliness where useful.
- Primary appearance: dark mode.
- Interface should be dense but readable, with clear numerical hierarchy, persistent sidebar, charts, and filterable tables.

### Visual language

- Near-black/charcoal surfaces.
- Green for positive P&L and red for negative P&L; neutral gray for secondary data.
- Compact typography, aligned numeric columns, restrained borders, clear spacing.
- Professional terminal feel without copying another product's branding.
- Responsive enough for ordinary desktop and tablet use; desktop is the primary design target.

---

## 3. V1 navigation and screens

Recommended sidebar:

- **Overview**
- **Performance Analytics**
- **Trading Journal**
- **Settings** (only essential preferences and data-management options)

### 3.1 Overview dashboard

Show a concise snapshot of closed-trade performance:

- Total Net P&L
- Return/ROI only when its capital basis is explicitly defined; otherwise show a clearly labelled trade-level metric or omit it.
- Win Rate
- Profit Factor
- Total Closed Trades
- Maximum Drawdown
- Cumulative realized P&L / realized equity curve
- Monthly P&L chart
- Win/loss distribution
- Recent closed trades
- Best/worst strategy or symbol only when enough data exists
- Long vs. short summary

Do not display fabricated sample values as if they were real account data. Empty states should explain how to add the first trade.

### 3.2 Performance Analytics

Provide filters for date range, symbol/pair, direction, and strategy where available.

Core analytics:

- Cumulative realized P&L and realized equity curve.
- Monthly net P&L.
- Monthly trade count and win rate.
- Winning vs. losing trade distribution.
- Profit factor and expectancy.
- Average win, average loss, and average risk/reward where source data supports it.
- Maximum drawdown on the selected realized-equity series.
- Long vs. short performance.
- Performance by symbol and strategy.
- Trade duration/holding-time analysis if timestamps are complete.

Separate realized results from open-position unrealized P&L. Do not mix open positions into closed-trade win rate or realized equity calculations.

### 3.3 Trading Journal

Manual trade management:

- Create, view, edit, and delete a trade.
- Status: open, closed, or cancelled.
- Direction: long or short.
- Symbol/pair and instrument type.
- Opened and closed timestamps.
- Entry and exit prices.
- Quantity/position size.
- Leverage and margin used, when relevant.
- Stop loss and take profit, when relevant.
- Trading fees and funding fees.
- Strategy/setup tag.
- Notes and optional trade rationale.

**Position/fill model:** design for multiple entries and partial exits within one logical trade. A position may contain multiple entry fills and multiple exit fills. Manual entry is sufficient; no exchange synchronization is required. The interface should make it clear whether the user is adding an entry, recording a partial close, or closing the remaining position.

Open trades should be visible in the journal, but their unrealized P&L must remain separate from realized performance. Cancelled trades should not affect realized P&L or win-rate denominators.

### 3.4 Settings

Keep V1 settings minimal:

- Display currency (define supported currency before implementation).
- Reporting timezone, defaulting to `Asia/Jakarta` unless changed by the user.
- Optional strategy/tag management.
- Data export/backup if practical for V1.

---

## 4. Financial definitions and data integrity

Financial calculations are a core requirement. Implement them in a dedicated calculation layer with unit tests. Do not scatter financial formulas throughout UI components.

Initial definitions:

- **Gross P&L:** price/position result before fees and funding, calculated according to instrument type and position direction.
- **Net P&L:** gross P&L minus trading fees and funding costs, with rebates/income represented consistently so they are not accidentally subtracted twice.
- **Win rate:** winning closed trades divided by all eligible closed trades. Define breakeven treatment explicitly before release.
- **Profit factor:** sum of positive net P&L divided by the absolute sum of negative net P&L. Handle zero-loss cases without displaying misleading infinity.
- **Expectancy:** average net P&L per eligible closed trade, or an equivalent win-rate/average-win/average-loss formula using consistent definitions.
- **Maximum drawdown:** largest peak-to-trough percentage decline in the selected equity series.
- **ROI/return:** must identify its capital denominator. Never label net P&L divided by margin as account ROI.

Important rules:

1. Closed trades drive realized performance. Open positions are separate.
2. Partial exits must allocate quantity and cost basis correctly; prevent double counting.
3. Fees and funding must be included exactly once.
4. Monthly grouping uses `Asia/Jakarta`; timestamps may be stored in UTC.
5. Do not sum monthly ROI percentages to calculate cumulative return.
6. A realized P&L curve is not the same as a true account-equity curve.
7. A true account-equity return requires a starting balance and appropriate handling of deposits/withdrawals. Do not imply that a closed-trade P&L curve includes these items.
8. Test edge cases: partial closes, breakeven trades, zero losing trades, cancelled trades, open trades, trades crossing month boundaries, fee-only adjustments, and missing optional values.

### Initial equity-curve approach

For V1, start with a **realized P&L / realized equity curve** based on the cumulative net results of closed trades. Clearly label the chart. Add account-level equity tracking only if/when starting capital and deposits/withdrawals are defined.

---

## 5. Decisions still required before final financial implementation

Do not silently assume the following:

1. **Bybit instrument types used:** USDT linear perpetual, spot, inverse perpetual, or a mixture. P&L formulas differ.
2. **ROI basis:** trade-level return based on margin used, account-level ROI based on account equity, both, or defer ROI until capital tracking exists.
3. **Currency:** whether all trades will be recorded/reported in USDT, USD, or another base currency.
4. **Margin details:** whether to record isolated/cross margin and liquidation price.
5. **Breakeven classification:** whether breakeven trades count in the win-rate denominator or are reported separately.

Ask only the most relevant unresolved question when it blocks the next implementation step. UI scaffolding and non-financial setup can proceed without pretending these decisions are finalized.

---

## 6. Recommended technology stack

Keep the initial architecture simple:

| Layer | Recommendation | Purpose |
|---|---|---|
| Framework | Next.js | React application and server-side functionality |
| Language | TypeScript | Type safety |
| Styling | Tailwind CSS | Custom dark terminal UI |
| Components | shadcn/ui | Accessible, composable UI primitives |
| Charts | Recharts initially; evaluate TradingView Lightweight Charts only if needed | Performance visualizations |
| Database | Supabase PostgreSQL | Persistent journal and analytics data |
| Authentication | Supabase Auth if private sign-in is needed for deployment | Protect private dashboard |
| Hosting | Vercel, with Supabase for database/auth | Simple deployment |

Do not add FastAPI, a separate microservice, a queue, or AI APIs unless a demonstrated V1 requirement justifies them. No news provider or exchange API is needed for V1.

### Architecture principles

- Keep UI, database access, validation, and financial calculations separated.
- Use TypeScript types and schema validation for trade input.
- Store timestamps consistently (UTC) and convert for display/reporting.
- Keep database migrations in version control.
- Protect private data. If Supabase is used, enable and test Row Level Security for user-owned records even if V1 has one intended user.
- Never put service-role secrets or private API keys in client-side code.
- Provide export/backup capability before relying on the app as the only journal copy.

---

## 7. Suggested data model direction

The final schema should be designed after the instrument type and P&L rules are confirmed. A likely V1 model:

- `profiles` or a minimal owner/account configuration table, if required by the chosen auth approach.
- `strategies` for user-defined strategy/setup labels.
- `trades` for the logical position: symbol, instrument type, direction, status, leverage/margin metadata, notes, and lifecycle timestamps.
- `trade_fills` for individual entry and exit executions: side/action, price, quantity, fees, funding allocation if appropriate, and execution timestamp.

Do not treat denormalized entry price, exit price, quantity, or P&L fields as independent sources of truth if they can be derived from fills. If cached aggregates are introduced for performance, document how they are recalculated and validated against the canonical fills.

For all user-owned records, enforce ownership consistently in foreign-key relationships and RLS policies. Test that one user cannot read or modify another user's rows.

V1 must not include news, market-events, news-category, or trade-event-link tables. Those belong to a later V2 design.

---

## 8. Step-by-step development plan

Work in small, reviewable increments. Codex should inspect the repository and explain its plan before making broad changes. Do not ask it to build the entire application in one prompt.

### Step 0 — Prepare the workspace

1. Create a GitHub repository named `trading-intelligence-terminal` (or another user-approved name).
2. Add this document to the repository root as `PROJECT_SPEC.md`.
3. Open the repository in Codex and ask it to read the entire specification.
4. Ask Codex to inspect the repository state and propose a staged plan. It must not start implementation until the plan is reviewed.

**Codex prompt:**

> Read `PROJECT_SPEC.md` completely. This project is V1 of a private Bybit trading journal and performance dashboard. Confirm the in-scope and explicitly deferred features. Inspect the repository, then propose the architecture, folder structure, milestones, key risks, and the first small implementation task. Do not write application code yet. Identify any decisions that block financial correctness and do not invent answers.

### Step 1 — Initialize the application

- Create the Next.js + TypeScript project.
- Configure Tailwind CSS and shadcn/ui.
- Establish linting, formatting, environment-variable conventions, and basic tests.
- Create the application shell with persistent sidebar and dark theme.
- Add placeholder routes for Overview, Performance Analytics, Trading Journal, and Settings.

**Acceptance criteria:** application starts locally; navigation works; responsive shell is consistent; no V2 screens or fake live data are presented.

### Step 2 — Define the data model and database

- Resolve instrument type and the minimum trade fields needed for correct P&L.
- Design `trades`, `trade_fills`, and optional `strategies` tables.
- Write migrations and TypeScript/domain types.
- Configure Supabase and authentication only as needed for the private deployment model.
- Implement and test ownership/RLS policies.

**Acceptance criteria:** schema supports multiple entries and partial exits; constraints prevent invalid quantities/status transitions where practical; database access is protected; migrations are reproducible.

### Step 3 — Build the Trading Journal

- Build trade list/table with search and filters.
- Build create/edit trade flow.
- Add entry-fill and partial-exit-fill workflows.
- Add open/closed/cancelled status handling.
- Add trade detail view with notes, fills, fees, and calculated summary.
- Add empty, loading, validation, and error states.

**Acceptance criteria:** user can create, edit, inspect, and delete trades; partial exits preserve correct remaining quantity; data persists after refresh; cancelled/open trades are not incorrectly counted as closed results.

### Step 4 — Implement the financial calculation engine

- Implement instrument-specific gross P&L.
- Calculate fees, funding, and net P&L without duplication.
- Calculate win rate, profit factor, expectancy, average win/loss, and drawdown.
- Implement monthly aggregation using `Asia/Jakarta`.
- Separate realized metrics from open-position unrealized metrics.
- Add unit tests using hand-calculated examples, including edge cases.

**Acceptance criteria:** calculations are covered by tests and reconciled against manually calculated examples before being used by charts or KPI cards.

### Step 5 — Build Performance Analytics

- Add date, symbol, direction, and strategy filters.
- Add cumulative realized P&L/equity curve.
- Add monthly P&L and trade-count charts.
- Add win/loss distribution and KPI summaries.
- Add long/short, symbol, and strategy breakdowns.
- Add clear empty states and explanatory labels for every metric.

**Acceptance criteria:** all charts respond to filters and use the same tested calculation layer; chart labels distinguish realized P&L from account equity and trade-level ROI.

### Step 6 — Build the Overview Dashboard

- Add KPI cards for Net P&L, Win Rate, Profit Factor, Closed Trades, and Maximum Drawdown.
- Add realized equity/P&L curve and monthly P&L chart.
- Add recent trades and useful performance breakdowns.
- Ensure the dashboard is a summary of the same source data used in Analytics.

**Acceptance criteria:** no conflicting figures between Overview, Analytics, and Journal; all numbers trace back to stored trades/fills.

### Step 7 — Quality assurance and deployment

- Test CRUD, validation, filters, and persistence.
- Test financial calculations and timezone/month-boundary behavior.
- Test RLS and private environment variables.
- Add database backup/export guidance.
- Deploy to the selected hosting provider.
- Verify the deployed application with real manually entered sample trades.

**Acceptance criteria:** production build passes; private data is protected; calculations are verified; user can export or back up journal data.

### Step 8 — V1 sign-off, then plan V2

Only after V1 is stable, used, and financially validated should the user decide whether to start V2 Market Intelligence. V2 planning should separately assess news-source access, API limits, data freshness, deduplication, provenance, and AI-summary reliability.

---

## 9. How to work with ChatGPT and Codex

Use ChatGPT for product decisions, requirement clarification, financial formula review, UI/UX critique, test-case design, and explaining errors. Use Codex for repository inspection, implementation, refactoring, running tests, and fixing code.

For every Codex task:

1. Ask it to read `PROJECT_SPEC.md` and the relevant existing code.
2. Ask for a short implementation plan before editing.
3. Keep the task to one coherent feature or milestone.
4. Require it to run relevant tests, lint, and type checks.
5. Ask for a summary of changed files, decisions, and any unresolved issues.
6. Update `TASKS.md` and relevant documentation.
7. Commit a working Git checkpoint before moving to the next milestone.

Suggested repository documentation:

- `PROJECT_SPEC.md` — this document; product requirements and scope.
- `DATABASE_SCHEMA.md` — final schema, relationships, and migrations.
- `DESIGN_SYSTEM.md` — colors, typography, spacing, and components.
- `TASKS.md` — milestone checklist and current status.
- `README.md` — setup, environment variables, and local run instructions.

### General Codex guardrails

- Do not implement V2 features in V1.
- Do not fabricate market data or account performance.
- Do not silently decide unresolved financial definitions.
- Do not make financial calculations solely in presentation components.
- Do not remove tests to make a build pass.
- Prefer the smallest maintainable implementation over speculative abstractions.
- Explain trade-offs and ask before making a consequential product or data-model decision.

---

## 10. Immediate next action

Start at **Step 0**: place this document in the repository root as `PROJECT_SPEC.md`, connect/open the repository in Codex, and use the Step 0 prompt. The first deliverable from Codex should be a proposed implementation plan—not a large code dump.
