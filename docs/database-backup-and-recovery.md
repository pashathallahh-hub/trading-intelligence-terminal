# Trading Journal backup and recovery

**Rehearsal pending.** No production export or restore drill was performed during Stage 5A.6 or Stage 6 verification. Local policy tests and synthetic report reconciliation do not prove backup availability or recoverability.

## Choose a recovery method

- **Managed recovery.** In the Supabase Dashboard, check Database → Backups for available snapshots, retention, restore options and point-in-time recovery (PITR). Availability depends on the plan and project. Review the [Supabase backup guide](https://supabase.com/docs/guides/platform/backups). A managed restore can affect the whole database and interrupt access. Prefer a new, isolated project for rehearsal. A physical backup may be restore-only.
- **Portable logical export.** Follow the [Supabase CLI backup and restore guide](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore) for separate role, schema and data exports. Use a trusted workstation and the CLI's authenticated project link. Check the selected project before exporting. Review exclusions for managed schemas such as Auth and Storage. CLI SQL files use `psql` for restoration. Restrict role exports as sensitive material.
- **Journal only.** The procedure below uses PostgreSQL tools and the two versioned migrations. It preserves the trade rows and audit timestamps. It excludes Auth accounts, grants, database-wide configuration, other schemas, managed services and Storage objects. A CSV from the table editor alone cannot recreate the database.

## Prepare a protected export

Use a trusted workstation with an encrypted backup directory **outside the repository**, restricted to the operator. Never put dumps, access tokens, passwords, service definitions or screenshots of connection details in Git, CI logs, tickets or chat. Disable shell tracing. Keep a second encrypted copy in a separate location and store decryption keys separately. Rotate backups according to an agreed retention window, including copies containing deleted trades.

Use a matching PostgreSQL major version for the client tools. Configure local libpq service profiles named `journal_source` and `journal_drill` outside Git. Use the Dashboard Connect panel for direct connection settings or the session pooler if IPv4 is necessary. Avoid transaction pooling. Verify TLS with the provider CA. Use a system password store or a private PostgreSQL password file (Unix permissions 0600). Never pass a password on the command line. Application publishable keys are not database credentials.

The source profile needs authorized read access to **all** expected rows. Use a read-only session and stop on RLS or permissions errors. Do not use `--enable-row-security` to suppress incomplete export warnings. The drill profile must point to a separate disposable database. Confirm project identity independently in the Dashboard and inspect the database and role locally before any write.

Pause journal writes during comparison, or take comparison measurements in the same exported snapshot. Start in a new private directory for each run. The commands assume Bash, GNU checksum tools and a protected directory already set as `BACKUP_DIR`.

```sh
set -eu
umask 077
cd "${BACKUP_DIR:?Set an unused, private backup directory}"
export PGSERVICE=journal_source
export PGOPTIONS='-c default_transaction_read_only=on'
psql -X -v ON_ERROR_STOP=1 -c 'SELECT current_database(), current_user, current_setting($$transaction_read_only$$)'
pg_dump --format=custom --table=public.trades --no-privileges --file=journal.dump
pg_restore --list journal.dump > contents.txt
pg_restore --data-only --file=/dev/null journal.dump
sha256sum journal.dump > journal.dump.sha256
unset PGOPTIONS PGSERVICE
```

Verify a successful exit for each step. Inspect the inventory for the table and its data. Archive the exact reviewed SQL files, their hashes, the application revision, PostgreSQL version, UTC export time and comparison results alongside the dump. Keep a trusted copy of the checksum separately. A readable archive and a valid checksum are necessary but insufficient.

A table-scoped dump does not include every dependency. Preserve both migrations in order.

1. [Create trades](../supabase/migrations/20261214000000_create_trades.sql) defines the UUID key, owner reference, numeric and lifecycle checks, indexes, update function and trigger, RLS and revocations.
2. [Owner policies](../supabase/migrations/20261214000100_trades_owner_policies.sql) defines restricted grants and four authenticated policies.

Compare the source catalog to the migration files. Investigate drift or missing SQL before relying on the export. A manual SQL Editor deployment may lack CLI migration history.

## Restore rehearsal on a disposable target

1. Start with an empty, private test project or database. Disable outgoing mail, webhooks and other integrations. Use synthetic rows and identities for routine drills. A real archive requires an authorized, equivalently protected recovery environment.
2. Verify the target has Supabase roles, `auth.users` and `auth.uid()`. Restore the owner identity through supported Auth migration procedures first. The referenced UUID must exist. The same email alone does not restore the UUID. If the UUID changes, follow the mapping procedure below.
3. Run from the reviewed repository root in a fresh shell. Confirm that the target is disposable and has no existing trades table. Stop on a mismatch. Never run these commands against the live project.

```sh
set -eu
export PGSERVICE=journal_drill
psql -X -v ON_ERROR_STOP=1 -c "SELECT current_database(), current_user, to_regclass('public.trades')"
```

After checking the target identity and confirming a null table lookup, use an authorized migration and restore role. PostgreSQL must be able to load all rows under RLS. If permission is denied, stop and resolve the target role with the administrator. Keep RLS and triggers enabled.

```sh
(cd "${BACKUP_DIR:?}" && sha256sum --check journal.dump.sha256)
psql -X -v ON_ERROR_STOP=1 --single-transaction \
  -f supabase/migrations/20261214000000_create_trades.sql \
  -f supabase/migrations/20261214000100_trades_owner_policies.sql
pg_restore --dbname=service=journal_drill --data-only --table=trades \
  --no-owner --no-privileges --single-transaction --exit-on-error \
  "$BACKUP_DIR/journal.dump"
unset PGSERVICE
```

The migrations provide the schema and security. Restore only the data from this archive. For a reviewed plain SQL export use `psql -X -v ON_ERROR_STOP=1 -f` with its file path and the correct target profile instead. Do not combine full schema restoration with replaying the same migrations. On failure, investigate and repeat on a fresh target. Do not clean or drop objects on the source.

**Changed UUID or provider.** Restore into isolated staging with the original identity dependencies available. Verify the one-to-one old and new owner mapping. Transfer an explicit list of all trade columns, substituting only the verified owner ID during insertion into the new target. Preserve IDs, exact NUMERIC values and timestamps. Reject orphaned or ambiguous mappings. Do not grant ownership updates to application users. For plain PostgreSQL replace the Supabase roles, Auth FK, `auth.uid()` and session mechanism with trusted equivalents before applying adapted migrations. Review extensions, UUID generation, schema privileges, RLS and connection security. Replace or provide a compatible PostgREST and Supabase SSR authentication layer. Repeat cross-owner denial tests before enabling access.

## Verify recovery

Run these read-only checks privately on the source and restored copy using their respective authorized profiles. Compare counts, status totals and opening and closing ranges. Compare every row by ID in a secured offline process, including nullable fields, owner mapping, notes, audit times and decimal strings. Normalize timestamps to UTC and use the same PostgreSQL version and settings when comparing exports. Do not publish raw results.

```sql
SELECT status, count(*), min(opened_at), max(opened_at), max(closed_at)
FROM public.trades GROUP BY status ORDER BY status;

SELECT count(*) AS orphan_count
FROM public.trades t LEFT JOIN auth.users u ON t.user_id = u.id
WHERE u.id IS NULL;

SELECT relrowsecurity FROM pg_class WHERE oid = 'public.trades'::regclass;
SELECT policyname, roles, cmd, qual, with_check FROM pg_policies
WHERE schemaname = 'public' AND tablename = 'trades';
SELECT indexdef FROM pg_indexes WHERE schemaname = 'public' AND tablename = 'trades';
SELECT pg_get_constraintdef(oid) FROM pg_constraint WHERE conrelid = 'public.trades'::regclass;
SELECT pg_get_triggerdef(oid), pg_get_functiondef(tgfoid) FROM pg_trigger
WHERE tgrelid = 'public.trades'::regclass AND NOT tgisinternal;
```

- Require zero orphans, RLS enabled, exactly four authenticated ownership policies and the [documented grants, indexes, constraints and trigger](../DATABASE_SCHEMA.md). Compare table and column privileges with both migrations. Test anonymous denial, cross-owner isolation, conflict handling and the ban on reopening with disposable identities and records only.
- Point an isolated application build at the drill project. Check pagination, WIB timestamps, exact prices, margin and leverage. Recompute results with the [financial engine](../src/calculations/trade.ts) from text-cast numeric inputs and compare per ID with pre-export results. OPEN trades have no realized outcome. For CLOSED trades compare signed eight-decimal gross P&L, outcome and summed canonical results. Check LONG, SHORT, breakeven and tiny nonzero results against the [rules](financial-rules-v1.md). Never reconcile using the rounded table labels.
- On the restored copy, reconcile [Overview and Analytics](performance-analytics-v1.md) with all restored Journal pages. Compare canonical CLOSED totals, outcome counts, maximum drawdown, grouped results and latest closes. Verify the separate OPEN count. Use identical Jakarta date coverage when checking monthly results. The reports are derived from trade rows and require no separate export.
- Record the drill date, backup age, elapsed restore time, checks and discrepancies. Retain the last known good backup until a replacement has passed a restore drill. Securely retire test copies when finished. For a real recovery, approve the data-loss window, freeze writes, retain a rollback copy and verify the restored target before switching traffic.

## Separate Auth and platform recovery

Keep a private inventory of the confirmed owner's UUID, email sign-in settings, signup and anonymous access restrictions, approved redirect URLs, SMTP, MFA recovery procedures, provider settings, custom domains and network restrictions. A trades dump contains no passwords or sessions. Use supported Auth migration or account recovery procedures. Keep database credentials, project access, signing material and provider secrets in a separate secret manager. Configure the destination project's URL and publishable key, rebuild the application, rotate credentials as needed and require fresh sign-in. Confirm public signups and anonymous sign-ins remain disabled before reopening the terminal.
