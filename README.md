# Trading Intelligence Terminal

Personal crypto journal and performance dashboard for manually recorded Bybit USDT linear perpetual trades. The project includes a four-route terminal shell and a standalone financial engine. The [V1 financial rules](docs/financial-rules-v1.md) supersede earlier financial and trade model assumptions in the project context.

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

All four pages require a verified session. Configure the [Supabase public settings](docs/supabase-setup.md) before building. Never commit `.env.local`. The Journal and Analytics controls are placeholders, and Settings displays the workspace defaults.

## Checks

```sh
npm test
npm run lint
npm run typecheck
npm run format:check
npm run build
```

The financial, authentication and local PostgreSQL policy tests use the Node.js test runner through `tsx` and run independently of the server.

To smoke-test the production build, run `npm start` in one terminal and `npm run test:smoke` in another. The route checks use `http://127.0.0.1:3000` by default. Set `TERMINAL_TEST_BASE_URL` to test a different local listener.

Run `npm run format` to format project files. The original project context document is excluded from autoformatting.

## Project references

- [V1 project context](Trading_Intelligence_Terminal_Project_Context_V1.md)
- [Design system](DESIGN_SYSTEM.md)
- [Milestone status](TASKS.md)
