# V1 milestones

## Completed

- [x] Stage 1. Review project context, repository and architecture.
- [x] Stage 2. Initialize the terminal shell, responsive navigation, four placeholder routes and route checks.

## In review

- [ ] Stage 3. Review the [final financial rules](docs/financial-rules-v1.md), independent decimal calculation engine and unit tests. The rules supersede earlier assumptions about fills, fees, net P&L and ROI.

## Optional verification

Historical Bybit reconciliation is optional. V1 uses manual entry and requires no Bybit API integration or synchronization.

## Remaining

- [ ] Define the schema for independent trades, persist records and test private ownership and access.
- [ ] Implement manual journal entry, full closure, confirmed historical corrections and deletion, search and filters.
- [ ] Update shell terminology to Gross P&L / Before Fees & Funding, replace fill references and show isolated margin and integer leverage.
- [ ] Connect Analytics to closed trades, Jakarta reporting periods and the shared calculations.
- [ ] Connect Overview and verify reconciliation across screens.
- [ ] Verify recovery and export, deploy privately and complete V1 sign-off.
