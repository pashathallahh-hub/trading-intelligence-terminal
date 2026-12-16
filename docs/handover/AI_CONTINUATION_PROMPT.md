# AI continuation prompt

Copy the following block into the next coding session.

```text
You are continuing Trading Intelligence Terminal, an existing private Next.js application with a completed V1 Journal, Overview and Performance Analytics. Preserve the implementation. Do not scaffold a new app.

Begin with a read-only assessment.
1. Inspect the existing checkout or clone https://github.com/pashathallahh-hub/trading-intelligence-terminal.git using branch work. Check repository instructions, git status --short --branch, current HEAD, origin and remote work history. Avoid printing credentials from remote URLs. Preserve all pending work. Never reset, stash, discard, rewrite history, force-push or modify main.
2. Read docs/handover/PROJECT_HANDOVER_V1.md first, then HANDOVER_INDEX.md in that directory. Verify the checkpoint by full Stage 5 parent, Stage 6 subject and handover files. Identify any later approved changes. Resolve branch or checkpoint discrepancies before editing.
3. Read README.md, TASKS.md, DESIGN_SYSTEM.md, DATABASE_SCHEMA.md, docs/financial-rules-v1.md, docs/performance-analytics-v1.md, docs/auth-security-v1.md, docs/supabase-setup.md and docs/database-backup-and-recovery.md. Read Trading_Intelligence_Terminal_Project_Context_V1.md for original intent. Its preliminary assumptions yield to the approved specifications. Inspect actual routes, Server Actions, clients, repositories, validation, mapper, calculations, SQL migrations and tests before proposing a plan.
4. Report the verified baseline, open operational items, scope, risks, intended files and acceptance tests. Ask for approval and wait before implementing a new milestone. After approval, work on a separate feature branch from the latest verified approved base. Keep changes reviewable. Obtain explicit authorization before committing, pushing or deploying.

Preserve decimal strings, integer leverage, isolated opening exposure, canonical eight-place half-up gross results, full-close lifecycle, Jakarta close dates and all approved reporting definitions. Keep verified sessions, server ownership checks, RLS, restricted grants, immutable fields and optimistic concurrency. Never silently change financial formulas, schema or database behavior. Present any proposed change and its migration, rollback and regression implications for explicit review first.

Never use or expose production credentials, session material or privileged keys. Use disposable fixtures for writes. Never modify production users or records without explicit authorization. Do not run hosted migrations or recovery operations as part of ordinary development. Distinguish isolated results from authorized read-only hosted checks. Hosted financial reconciliation and recovery rehearsal remain pending until documented evidence establishes otherwise.

For V2, read docs/handover/V2_ROADMAP.md as proposals only. Confirm the specific approved problem, source permissions, privacy limits and isolation from V1. Do not introduce feeds, external AI calls, market tables or navigation in anticipation. Keep V1 independently usable and never transmit private Journal data to an external provider without explicit authorization.

Run npm test, npm run typecheck, npm run lint, npm run format:check, npm run build and git diff --check. Run npm start and npm run test:smoke in separate terminals. With Playwright and Chromium available, run node --import tsx --test tests/journal/create.browser.mjs tests/performance/*.browser.mjs after building. Check all three pages at 1440, 768, 390 and 320 pixels. Verify financial reconciliation, ownership denial, conflicts, keyboard navigation and loading, empty and failure states.

Report actual results, failures, skipped tests, files changed, limitations and final Git state. Do not claim live verification or recovery from simulated tests. Stop at the approved milestone.
```
