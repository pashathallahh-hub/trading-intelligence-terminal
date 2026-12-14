# V1 milestones

## Completed

- [x] Stage 1. Review project context, repository and architecture.
- [x] Stage 2. Initialize the terminal shell, responsive navigation, four placeholder routes and route checks.
- [x] Stage 3. Approve the [final financial rules](docs/financial-rules-v1.md), independent decimal calculation engine and unit tests. The rules supersede earlier assumptions about fills, fees, net P&L and ROI.
- [x] Stage 4A. Approve the [trade schema and migration](DATABASE_SCHEMA.md). No remote changes applied.
- [x] Stage 4B. Approve [Supabase configuration](docs/supabase-setup.md) and browser and server client helpers.

## In review

- [ ] Stage 4C. Review [private authentication and trade ownership](docs/auth-security-v1.md), then confirm manual Dashboard settings. No remote migrations applied.

## Optional verification

Historical Bybit reconciliation is optional. V1 uses manual entry and requires no Bybit API integration or synchronization.

## Remaining

- [ ] Before implementing Trading Journal persistence, align TypeScript input and calculation validation with the PostgreSQL symbol constraint. Require a nonempty base, no whitespace and the USDT suffix.
- [ ] Persist independent trade records and test private ownership and access.
- [ ] Implement manual journal entry, full closure, confirmed historical corrections and deletion, search and filters.
- [ ] Update shell terminology to Gross P&L / Before Fees & Funding, replace fill references and show isolated margin and integer leverage.
- [ ] Connect Analytics to closed trades, Jakarta reporting periods and the shared calculations.
- [ ] Connect Overview and verify reconciliation across screens.
- [ ] Verify recovery and export, deploy privately and complete V1 sign-off.
