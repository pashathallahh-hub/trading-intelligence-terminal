# Handover index

Start with [Project handover V1](PROJECT_HANDOVER_V1.md). It identifies the checkpoint, runtime, source paths, lifecycle and verification baseline. Use [AI continuation prompt](AI_CONTINUATION_PROMPT.md) to brief a new agent.

| Question                                         | Authoritative reference                                                                                 |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------------- |
| How do I run the app and tests?                  | [README](../../README.md), [scripts](../../package.json) and [locked versions](../../package-lock.json) |
| Which formulas and precision apply?              | [Financial rules](../financial-rules-v1.md)                                                             |
| How do filters, groups and charts reconcile?     | [Realized reporting](../performance-analytics-v1.md)                                                    |
| Which fields, constraints and permissions exist? | [Database schema](../../DATABASE_SCHEMA.md) and [versioned SQL](../../supabase/migrations)              |
| How are sessions and ownership enforced?         | [Auth security](../auth-security-v1.md) and [Supabase setup](../supabase-setup.md)                      |
| How should restoration be rehearsed?             | [Backup and recovery runbook](../database-backup-and-recovery.md)                                       |
| Which conventions and milestones apply?          | [Design system](../../DESIGN_SYSTEM.md) and [task history](../../TASKS.md)                              |

The [original context](../../Trading_Intelligence_Terminal_Project_Context_V1.md) records early proposals. Use the approved financial rules for business definitions and the migrations for implemented database behavior. Investigate conflicts before editing.

**Open items.** Hosted financial reconciliation and a disposable restore rehearsal remain pending. Journal search and advanced filters fall outside this checkpoint. See the [V2 roadmap](V2_ROADMAP.md) for unapproved proposals.
