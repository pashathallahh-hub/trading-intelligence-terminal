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

Journal search and filters are placeholders. Overview and Analytics do not read trades. Settings displays workspace defaults.

## Checks

```sh
npm test
npm run lint
npm run typecheck
npm run format:check
npm run build
```

The financial, journal, authentication and local PostgreSQL policy tests use the Node.js test runner through `tsx` and run independently of the server.

To smoke-test the production build, run `npm start` in one terminal and `npm run test:smoke` in another. The route checks use `http://127.0.0.1:3000` by default. Set `TERMINAL_TEST_BASE_URL` to test a different local listener.

With Playwright and Chromium already available, run `node --test tests/journal/create.browser.mjs` for the offline dialog tests. They replace the Server Actions with test doubles. Never use hosted records for mutation tests.

Run `npm run format` to format project files. The original project context document is excluded from autoformatting.

## Project references

- [V1 project context](Trading_Intelligence_Terminal_Project_Context_V1.md)
- [Database backup and recovery](docs/database-backup-and-recovery.md)
- [Design system](DESIGN_SYSTEM.md)
- [Milestone status](TASKS.md)
