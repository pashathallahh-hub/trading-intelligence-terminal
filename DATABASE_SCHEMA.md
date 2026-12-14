# Stage 4A · Trade storage

[Initial migration](supabase/migrations/20261214000000_create_trades.sql) for a fresh Supabase database with auth.users and the standard API roles. Review only. No remote migration has been applied.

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

OPEN requires both closing fields to be null. CLOSED requires both, including directly entered historical trades. The update trigger prevents reopening. Confirmations for historical edits and deletion belong to the future journal.

## Precision and transport

The Stage 3 INTEGER assumption defines the accepted leverage range. PostgreSQL can round numeric inputs on assignment to INTEGER or numeric(p,0) before a check or row trigger sees them. The migration uses unconstrained numeric with `leverage = trunc(leverage)` and the positive INTEGER bounds. This rejects fractional values on insert and update, including 2.5. Never cast or round before submission. An already rounded input cannot be recovered. The upper bound is a storage limit, independent of exchange limits.

Keep Stage 3 validation before writes. Send exact decimal strings for margin and prices, rejecting excess scale before PostgreSQL rounds it. Supply explicit offsets with at most millisecond precision. Group closed trades by the Asia/Jakarta date of the stored instant.

## Access and indexes

Stage 4A enables RLS with zero policies. The migration revokes all table and trigger function privileges from PUBLIC, anon, authenticated and service_role, including default grants. RLS alone cannot restrict a bypass role. Owners and database administrators remain privileged. The [Stage 4C migration](supabase/migrations/20261214000100_trades_owner_policies.sql) runs second and retains RLS. Neither migration has been applied remotely.

Stage 4C grants authenticated users schema USAGE, table SELECT and DELETE, and column-specific INSERT and UPDATE. Only trade inputs are writable. INSERT also requires user_id. The generated id, created_at and updated_at are excluded from both write grants. UPDATE excludes user_id. No grants go to anon or service_role.

Exactly four policies target authenticated users. SELECT and DELETE check the existing owner. INSERT checks the new owner. UPDATE checks both. Each compares user_id with `(select auth.uid())`. See the [authentication guide](docs/auth-security-v1.md) for local isolation tests and required Dashboard restrictions.

In addition to the UUID primary key, three nonunique indexes support per-owner queries.

- `(user_id, opened_at DESC)` for journal history.
- `(user_id, closed_at DESC) WHERE closed_at IS NOT NULL` for realized reporting periods.
- `(user_id, status)` for filtering open and closed trades.
