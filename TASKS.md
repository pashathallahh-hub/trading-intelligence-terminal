# V1 milestones

## Completed

- [x] Stage 1. Read the V1 project context, inspect the repository, and review the implementation plan.
- [x] Milestone 1. Initialize Next.js, TypeScript, Tailwind CSS, shadcn/ui primitives, linting, formatting, route checks, and the dark terminal shell. Provide Overview, Performance Analytics, Trading Journal, and Settings.

## Approved planning direction

- V1 covers Bybit USDT linear perpetuals only, with manual entry into a single portfolio.
- Use weighted-average cost as the starting cost-basis method. Check it against manually reconciled Bybit examples before building the engine.
- Attribute each closed logical trade to its final close date and retain the timestamps of each fill.
- Use signed adjustments for trading fees and funding. Represent costs as negative and receipts as positive.
- Defer account ROI pending capital and cash-flow definitions. Start with a zero-based cumulative realized net P&L curve. Use absolute drawdown while percentage drawdown is unavailable. Percentage drawdown requires an approved positive equity basis.
- Use USDT and the `Asia/Jakarta` reporting timezone as the values shown in the shell.

## Remaining

- [ ] Milestone 2. Specify the financial rules in detail and reconcile hand-calculated fixtures. Resolve precision, adjustment timing and allocation, breakeven eligibility, zero-loss profit factor, filtered curve baselines, and which margin and risk fields to record.
- [ ] Milestone 3. Define the schema, persist trades and fills, and test ownership and private access.
- [ ] Milestone 4. Implement journal CRUD, search, filtering, and the position and fill lifecycle.
- [ ] Milestone 5. Implement and reconcile the financial calculation engine.
- [ ] Milestone 6. Wire Analytics to saved trades, calculations, and reporting preferences.
- [ ] Milestone 7. Wire Overview to the same results and verify reconciliation across screens.
- [ ] Milestone 8. Verify recovery and export, deploy privately, and complete V1 sign-off.
