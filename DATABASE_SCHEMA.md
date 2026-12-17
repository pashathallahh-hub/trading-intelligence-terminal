# Trade storage and ownership

The [initial migration](supabase/migrations/20261214000000_create_trades.sql) assumes a Supabase database with auth.users and the standard API roles. This document describes the migrations in this repository.

**Hosted deployment.** The project owner confirmed that both SQL files were executed manually through the hosted Supabase SQL Editor. The owner then verified that `public.trades` exists, RLS is enabled and the four expected ownership policies are present. Supabase migration tracking history has not been verified.

Each public.trades row represents one independent manual USDT linear perpetual in isolated mode. Repeated symbols and sides are allowed. The [financial engine](docs/financial-rules-v1.md) derives opening value, quantity, gross P&L and outcome. No fills, costs, ROI or exchange connection are needed.

## Columns

| Column                 | PostgreSQL type | Required    | Rules and defaults                                                                           |
| ---------------------- | --------------- | ----------- | -------------------------------------------------------------------------------------------- |
| id                     | uuid            | Yes         | Primary key, gen_random_uuid()                                                               |
| user_id                | uuid            | Yes         | References auth.users(id). RESTRICT protects trade history when deleting an owner            |
| symbol                 | text            | Yes         | Nonempty base followed by USDT, no whitespace. Format check only, no listing verification    |
| side                   | text            | Yes         | LONG or SHORT                                                                                |
| initial_margin_usdt    | numeric(28,8)   | Yes         | Positive finite initial isolated margin                                                      |
| leverage               | numeric         | Yes         | Whole number from 1 to 2,147,483,647                                                         |
| entry_price            | numeric(38,18)  | Yes         | Positive finite average opening price                                                        |
| exit_price             | numeric(38,18)  | CLOSED only | Positive finite average full exit price                                                      |
| stop_loss, take_profit | numeric(38,18)  | No          | Each positive and finite if present                                                          |
| status                 | text            | Yes         | OPEN by default, or CLOSED                                                                   |
| opened_at              | timestamptz(3)  | Yes         | Finite opening instant                                                                       |
| closed_at              | timestamptz(3)  | CLOSED only | Finite instant at or after opening                                                           |
| strategy, notes        | text            | No          | Optional setup label and journal text                                                        |
| created_at, updated_at | timestamptz     | Yes         | Both default to statement_timestamp(). Updates preserve creation time and refresh updated_at |

OPEN requires both closing fields to be null. CLOSED requires both, including directly entered historical trades. The update trigger prevents reopening. The Journal requires confirmation for historical corrections and individual deletion.

## Precision and transport

The engine and PostgreSQL both enforce a leverage range of 1 through 2,147,483,647. PostgreSQL can round numeric inputs on assignment to INTEGER or numeric(p,0) before a check or row trigger sees them. The migration uses unconstrained numeric with `leverage = trunc(leverage)` and the positive INTEGER bounds. This rejects fractional values on insert and update, including 2.5. Never cast or round before submission. An already rounded input cannot be recovered. The upper bound is a storage limit, independent of exchange limits.

Keep Stage 3 validation before writes. Send exact decimal strings for margin and prices, rejecting excess scale before PostgreSQL rounds it. Supply explicit offsets with at most millisecond precision. Group closed trades by the Asia/Jakarta date of the stored instant.

### Journal mapping

- [TRADE_SELECT](src/lib/trades/mapper.ts) casts the six numeric columns to text before PostgREST serializes JSON. The mapper rejects numeric JSON values. Margin and prices stay strings. Only validated leverage becomes a JavaScript integer. PostgreSQL can return a whole value with trailing fractional zeroes such as `5.00`. Manual leverage input requires digits only.
- [Symbol validation](src/validation/symbol.ts) trims outer whitespace and uppercases ASCII letters. The application requires letters or digits in the base and the USDT suffix. This rejects separators such as `BTC/USDT` that the broader SQL check allows. Neither layer verifies exchange listings.
- [Jakarta form times](src/lib/trades/datetime.ts) use WIB (UTC+07:00). New or changed times become UTC ISO strings. Editing preserves opening and closing instants at the stored millisecond precision. UTC serialization may change their textual offset. Keep `created_at` and `updated_at` as returned, including microseconds.
- `fromTradeRow` separates the ID, owner and audit timestamps from the editable trade input. `toTradeFields` returns only editable columns. Inserts take ownership from the verified session. Updates and deletes match the UUID, owner and original `updated_at` string. Updates also match the existing status. See [backup and recovery](docs/database-backup-and-recovery.md).

The Stage 5A.1 transport check used a disposable PostgreSQL 17 fixture and PostgREST 13.0.7. Prices differing at the 18th decimal place remained distinct after text casts. The uncast JSON control lost the difference. The automated test in [mapper.test.ts](tests/journal/mapper.test.ts) checks the SQL projection and JSON parsing in PGlite.

## Access and indexes

Stage 4A enables RLS with zero policies. The migration revokes all table and trigger function privileges from PUBLIC, anon, authenticated and service_role, including default grants. RLS alone cannot restrict a bypass role. Owners and database administrators remain privileged. The [Stage 4C migration](supabase/migrations/20261214000100_trades_owner_policies.sql) runs second and retains RLS.

Stage 4C grants authenticated users schema USAGE, table SELECT and DELETE, and column-specific INSERT and UPDATE. Only trade inputs are writable. INSERT also requires user_id. The generated id, created_at and updated_at are excluded from both write grants. UPDATE excludes user_id. No grants go to anon or service_role.

Exactly four policies target authenticated users. SELECT and DELETE check the existing owner. INSERT checks the new owner. UPDATE checks both. Each compares user_id with `(select auth.uid())`. See the [authentication guide](docs/auth-security-v1.md) for local isolation tests and required Dashboard restrictions.

In addition to the UUID primary key, three nonunique indexes support per-owner queries.

- `(user_id, opened_at DESC)` for journal history.
- `(user_id, closed_at DESC) WHERE closed_at IS NOT NULL` for realized reporting periods.
- `(user_id, status)` for filtering open and closed trades.

## Reporting access

Overview and Analytics read the existing owner's trades through the authenticated SELECT policy. The [reporting service](docs/performance-analytics-v1.md) scans CLOSED records by closing time and UUID. Overview counts OPEN records separately. No report tables, stored totals, additional privileges or Stage 6 migrations are required.

The isolated PostgreSQL tests exercise the repository migrations. The owner-confirmed hosted deployment above is separate from reconciliation of live results, which remains pending.
