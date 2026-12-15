# V1 milestones

## Completed

- [x] Stage 1. Review project context, repository and architecture.
- [x] Stage 2. Initialize the terminal shell, responsive navigation, four placeholder routes and route checks.
- [x] Stage 3. Approve the [final financial rules](docs/financial-rules-v1.md), independent decimal calculation engine and unit tests. The rules supersede earlier assumptions about fills, fees, net P&L and ROI.
- [x] Stage 4A. Approve the [trade schema and migration](DATABASE_SCHEMA.md).
- [x] Stage 4B. Approve [Supabase configuration](docs/supabase-setup.md) and browser and server client helpers.
- [x] Stage 4C. Implement [private authentication and trade ownership](docs/auth-security-v1.md).
- [x] Stages 5A.1–5A.5. Validate and map trades, paginate private history, create, view, correct, close and permanently delete individual records.

## In review

- [ ] Stage 5A.6. Review final verification and the [recovery runbook](docs/database-backup-and-recovery.md) before the combined Stage 5 checkpoint.

## Optional verification

Historical Bybit reconciliation is optional. V1 uses manual entry and requires no Bybit API integration or synchronization.

## Remaining

- [ ] Implement Journal search and filters.
- [ ] Align remaining Overview and Analytics placeholder terminology with gross P&L.
- [ ] Connect Analytics to closed trades, Jakarta reporting periods and the shared calculations.
- [ ] Connect Overview and verify reconciliation across screens.
- [ ] Verify recovery and export, deploy privately and complete V1 sign-off.
