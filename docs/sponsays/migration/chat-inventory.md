# SponSays chat and task inventory

Inventory date: 2026-08-28

## Primary ChatGPT conversations

| Conversation | ID | Material migrated | Authority after migration |
|---|---|---|---|
| SponSays Explore | `6a771aa4-6ec0-83ec-b3d4-abaff2685084` | founder strategy, market validation, funding, Kickstarter, UX directions, financial hypotheses, historical master-guide requests | Research and hypothesis source only |
| SponSays Research | `6a771a52-2d74-83ec-8f04-3eb7aa6dc015` | recommendation probability model, discovery-source strategy, competitor analysis, marketing, Adelaide-to-London expansion | Research and architecture rationale; current provider claims require fresh verification |
| SponSays Explanation Update | `6a885e79-40e0-83ec-867d-0ba3f55f798d` | approved concise user, investor and pitch explanations; AI role; result-control rationale | Canonical messaging source, subject to current product capabilities |
| SponSays BuildReview/CompetitorWatch | `6a88e2c3-cd18-83ec-a652-750c9e6cb0b1` | dated build reviews, live-system claims, competitor watch, monitoring design | Historical evidence only; time-sensitive claims must be reverified |
| SponSays Build | `6a86fee6-3700-83ec-befc-4ae40bf6908b` | long-running build prompts, reviews, Around Me location requirement, portability and discovery work | Archive context; repository is authoritative |
| Branch · SponSays Build | `6a9076b0-b4d4-83ec-83ed-94e575b962af` | branched build context and alternate continuation | Archive context; reconcile against repository before reuse |
| SponSays Build - Active | `6a90e912-ae44-83ec-a691-bc6520612b4d` | final ChatGPT-to-Codex handoff, reconciliation governance and one-step-at-a-time workflow | Historical handoff source; superseded by current Git/Codex state |

## Related ChatGPT conversations requiring contextual treatment

| Conversation | ID | Treatment |
|---|---|---|
| Whats On | `6a73db3e-5f78-83ec-87d8-924637d8eb64` | Adjacent product/discovery context. Do not merge assumptions into SponSays without an explicit founder decision. |
| Apps for Local Activities | `6a7012d2-5474-83ec-9556-11301f0dd5a7` | Adjacent market and competitor research. |
| Adelaide Events Now | `6a8aca3f-e7d4-83ec-b754-c22e83d94fce` | Local event-discovery context; provider facts are time-sensitive. |
| GoVeg | `6a7aeeee-4554-83ec-ba29-ae7a75b7fa1e` | Possible adjacent product research; excluded from canonical SponSays decisions unless explicitly linked. |

## Current and recent Codex conversations

| Task | ID | Role in migration |
|---|---|---|
| SponSays Build Control | `01a046dd-b3bb-73c2-b588-691c0ccc99bf` | Current review/control context |
| SponSays Task Build - Gate 2 Remediation | `01a04728-38df-70e2-a83c-379ac8566bbd` | Active sole write owner on `codex/gate-2-ux-remediation`; do not overlap |
| SponSays Task Build - Gate 2 UX Review | `01a046fc-1d78-7543-b24c-ca7705033831` | Read-only UX gate evidence |
| SponSays Migration Control | `01a0463f-6911-7df3-a04d-d125015059f3` | Earlier migration-control context |
| SponSays Task Build | `01a023ff-d146-77a1-8ec1-7df2162b34d9` | Reconciliation, real-location discovery and Gate 1 evidence |
| Review SponSays Architecture | `01a02244-0d0c-7991-afe5-abcf9de6863f` | Read-only production architecture gate |
| Plan SponSays Migration & Agents | `01a0461b-cf63-7211-b9ac-939cf00bad01` | This migration and team-design task |

## Archived Codex conversations

| Task | ID | Material |
|---|---|---|
| Fix stale Expo SponSays UI | `01a02482-8cf1-7b23-9874-3803bbaf542c` | Local Expo/cache and merged-main diagnosis |
| Build SponSays Expo Test | `01a02354-2156-75f1-8acd-84922a283a73` | Physical-phone and Supabase acceptance work |
| Build Sponsays M0 foundation | `01a0227b-3bc3-7e00-b16e-8dc72c7743c3` | Initial repository/foundation work |
| Build SponSays mobile MVP | `01a02297-d506-7843-b63f-4ca72d8d212e` | End-to-end MVP implementation context |
| Create SponSays mobile MVP prompt | `01a0228f-fec5-78a1-8429-f41c1bfce91b` | Historical implementation prompt design |

## Coverage rule

This inventory covers all explicitly named SponSays conversations returned by the active and archived Codex indexes, plus visible adjacent discovery conversations. If an older unpinned ChatGPT conversation is not present in those indexes, it cannot be claimed as migrated until it is surfaced or exported.

## Transcript preservation

Conversation IDs are retained so the original chronology can be reopened. Canonical documents contain decisions and rationale, not copied assistant prose. This reduces contradictory instructions and keeps current engineering state verifiable.
