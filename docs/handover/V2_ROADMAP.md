# Proposed V2 roadmap

**Planning options only.** The [original deferred scope](../../Trading_Intelligence_Terminal_Project_Context_V1.md) describes possible Market Intelligence and AI work. V1 records manual positions and computes realized results. It has no news feeds, market-event database, sentiment model or automated trading. No provider, model, budget, schedule or implementation sequence has been approved.

## Before proposing implementation

Review real V1 usage and the status of hosted reconciliation and recovery rehearsal with the owner. Ask which decision the owner wants to support and what would count as useful evidence. Obtain explicit approval to start V2 planning. A possible evaluation order follows.

| Candidate                            | Question to resolve                                                                             | Evidence for a decision                                                                                                                                  |
| ------------------------------------ | ----------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Market Intelligence and Market Pulse | Which financial and crypto news sources may be read, stored and displayed?                      | Compare licensing, costs, rate limits, publication and retrieval times, attribution, duplicate coverage, corrections and stale-feed behavior.            |
| Macro and geopolitical context       | Which policy decisions, releases or geopolitical events matter to this owner?                   | Check event time zones, scheduled versus actual releases, revisions and source credibility against a sample calendar.                                    |
| Token and exchange events            | Which launches, listings and delistings should be tracked?                                      | Distinguish official announcements from rumors, effective time from publication time and identical tickers across networks.                              |
| Market narratives                    | Can related stories be grouped without counting syndicated copies as independent corroboration? | Review representative clusters, original sources, conflicting accounts, timing and false matches. Assess on-chain activity separately if requested.      |
| AI Insights and sentiment            | Would sourced summaries or sentiment labels help beyond direct reading?                         | Evaluate citations, unsupported claims, uncertainty, abstention, prompt injection, privacy, inference costs and reproducibility on public examples.      |
| Optional event-to-trade research     | Does the owner want retrospective context alongside trades?                                     | Define consent, time alignment and look-ahead safeguards. Avoid inferring causality from timing. Keep private positions isolated from external services. |

## Protect the V1 baseline

Propose one bounded experiment on a feature branch after approval. Explain data retention, failure modes, security review, cost controls and rollback before requesting any integration or schema work. Demonstrate that an unavailable provider leaves login, Journal and both financial reports usable. Rerun the [V1 regression baseline](PROJECT_HANDOVER_V1.md#run-and-verify). Signals and order execution carry separate risks and have no authorization under this roadmap.
