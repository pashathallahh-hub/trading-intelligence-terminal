# Trading Intelligence Terminal

Personal crypto journal and performance dashboard for manually recorded Bybit USDT linear perpetual trades. The project includes an authenticated Trading Journal and a shared decimal calculation engine. The [V1 financial rules](docs/financial-rules-v1.md) supersede earlier financial and trade model assumptions in the project context.

## Local setup

Use Node.js 24 LTS and npm. Node.js 22 is also supported.

```sh
npm ci
# Configure the two public settings before starting the server.
npm run dev
```

Follow the [private authentication guide](docs/auth-security-v1.md) and open [Sign in](http://localhost:3000/login).

| Route        | Screen                |
| ------------ | --------------------- |
| `/`          | Overview              |
| `/analytics` | Performance Analytics |
| `/journal`   | Trading Journal       |
| `/settings`  | Settings              |

All four pages require a verified session. Configure the [Supabase public settings](docs/supabase-setup.md) before building. Never commit `.env.local`. Journal history uses the [trade schema and ownership policies](DATABASE_SCHEMA.md). Each page shows up to 25 records, newest opening first. You can enter OPEN or historical CLOSED trades, view details, correct entries and close an entire position. Closed corrections require confirmation. Confirmed deletion is permanent. If a save is unconfirmed, check history before retrying. Refresh and review stale records before submitting another change.

## Realized performance

Overview shows all-time realized gross P&L, closed count, win rate and profit factor. It also shows the cumulative result, the last 12 Jakarta calendar months and the five latest closes. A separate count tracks open trades.

Performance Analytics adds absolute maximum drawdown, outcome distribution and direction, strategy and symbol breakdowns. Select a close period and optional filters, then choose **Apply**. The URL preserves the selection. **Reset Filters** restores All Time. Overview stays independent. Both pages use the [same reporting service](docs/performance-analytics-v1.md), including trades beyond the first Journal page. Results exclude fees and funding.

Journal search and filters remain placeholders. Settings displays workspace defaults. Partial exits, multiple fills, ROI, unrealized results, exchange synchronization, automated trading and AI or market intelligence are outside V1.

## Verification status

Stage 6 regression uses isolated data. Authenticated reconciliation against the hosted owner's records is pending. The [backup and recovery runbook](docs/database-backup-and-recovery.md) still needs a restore rehearsal.

## Checks

```sh
npm test
npm run lint
npm run typecheck
npm run format:check
npm run build
```

The financial, journal, reporting, authentication and local PostgreSQL policy tests use the Node.js test runner through `tsx` and run independently of the server.

To smoke-test the production build, run `npm start` in one terminal and `npm run test:smoke` in another. The route checks use `http://127.0.0.1:3000` by default. Set `TERMINAL_TEST_BASE_URL` to test a different local listener.

After the production build, run the offline browser suites in an environment with Playwright and Chromium available.

```sh
node --import tsx --test tests/journal/create.browser.mjs tests/performance/*.browser.mjs
git diff --check
```

These check Journal dialogs with simulated actions, Analytics filter navigation with a test router, and Overview layout using the compiled styles. Never use hosted records for mutation tests.

Run `npm run format` to format project files. The original project context document is excluded from autoformatting.

## Project references

- [V1 project context](Trading_Intelligence_Terminal_Project_Context_V1.md)
- [Database backup and recovery](docs/database-backup-and-recovery.md)
- [Design system](DESIGN_SYSTEM.md)
- [Milestone status](TASKS.md)
