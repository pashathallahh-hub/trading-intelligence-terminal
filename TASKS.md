# V1 milestones

## Completed

- [x] Stage 1. Review project context, repository and architecture.
- [x] Stage 2. Initialize the terminal shell, responsive navigation, four placeholder routes and route checks.
- [x] Stage 3. Approve the [final financial rules](docs/financial-rules-v1.md), independent decimal calculation engine and unit tests. The rules supersede earlier assumptions about fills, fees, net P&L and ROI.
- [x] Stage 4A. Approve the [trade schema and migration](DATABASE_SCHEMA.md).
- [x] Stage 4B. Approve [Supabase configuration](docs/supabase-setup.md) and browser and server client helpers.
- [x] Stage 4C. Implement [private authentication and trade ownership](docs/auth-security-v1.md).
- [x] Stages 5A.1–5A.5. Validate and map trades, paginate private history, create, view, correct, close and permanently delete individual records.
- [x] Stage 5A.6. Verify Journal workflows and document recovery. Stage 5 checkpoint `481ea87`.
- [x] Stages 6.1–6.2. Define [realized reporting](docs/performance-analytics-v1.md), owner-scoped retrieval, Jakarta periods and decimal aggregation.
- [x] Stage 6.3. Connect Overview, recent closes and the separate OPEN count.
- [x] Stage 6.4. Connect Analytics, URL filters, drawdown, outcomes and grouped results.
- [x] Stage 6.5. Reconcile all three pages with synthetic data and refine responsive charts and tables.

## In review

- [ ] Stage 6.6. Review final regression results and documentation before authorizing the combined Stage 6 checkpoint.

## Optional verification

Historical Bybit reconciliation is optional. V1 uses manual entry and requires no Bybit API integration or synchronization.

## Remaining

- [ ] Implement Journal search and filters.
- [ ] Reconcile hosted results read-only when the confirmed owner's session is available.
- [ ] Verify backup coverage and rehearse the [recovery runbook](docs/database-backup-and-recovery.md) on a disposable target.
- [ ] Verify export, private deployment and final V1 sign-off.
