# SponSays chat migration index

Inventory snapshot: 2026-08-28, Australia/Adelaide.

Chat titles and content are historical evidence. They do not override current Git, `AGENTS.md`, `docs/build-state.md`, or the canonical migration pack.

## Status vocabulary

- **Migrated** — linked or readable and its durable content is represented in the pack.
- **Evidence preserved** — attachments were copied under `migration-evidence/` with checksums.
- **Indexed** — conversation metadata and relevance are recorded; no unique durable attachment was found.
- **Partial** — only a cached preview or incomplete artifact was recoverable.
- **Context only** — relevant principles were extracted, but unrelated or sensitive content was deliberately excluded.
- **Duplicate** — material overlaps another conversation or attachment set.
- **Historical claim** — branch, SHA, test, deployment, or task status has not been accepted as current without independent verification.

## ChatGPT conversations

| Conversation title | Conversation ID | Approximate date range | Subjects covered | Attachments | Implementation tasks mentioned | Last known branch/SHA in chat | Possible overlap | Migration status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| SponSays Explore | `6a771aa4-6ec0-83ec-b3d4-abaff2685084` | 2026-08-08 to 2026-08-28 | Founder playbook, market/funding, Kickstarter, UX directions, research methods, latent demand | Generated guide/playbook DOCX/PDF, graphs, and UX content references were not downloadable | MVP scope, research, pitch, Adelaide launch | No authoritative engineering branch | Overlaps Research and Explanation | Migrated; generated artifacts Partial |
| SponSays Research | `6a771a52-2d74-83ec-8f04-3eb7aa6dc015` | 2026-08-08 to 2026-08-24 | Industry, marketing, competitors, AI probability, Adelaide-to-London plan, multi-source discovery | No exposed uploads | Proposed multi-source ingestion and `ActivityCandidate`; global portability | No authoritative engineering branch | Explore; Whats On; Build specs | Migrated and Indexed |
| Whats On | `6a73db3e-5f78-83ec-87d8-924637d8eb64` | 2026-08-05 to 2026-08-28 | Live activity/event discovery, missing search-intelligence layer, AI limitations | No exposed uploads | Search planner, query expansion, temporal/geographic resolver, evidence-aware ranking | No authoritative engineering branch | Research; Adelaide Events Now; recovered discovery spec | Migrated and Indexed |
| Apps for Local Activities | `6a7012d2-5474-83ec-9556-11301f0dd5a7` | 2026-08-02 to 2026-08-24 | Competitor discovery apps and a spontaneous late-night Adelaide recommendation | No exposed uploads | Demonstrates one-choice, open-now, distance-aware behaviour | None | Whats On; Adelaide Events Now | Migrated and Indexed |
| Adelaide Events Now | `6a8aca3f-e7d4-83ec-b754-c22e83d94fce` | 2026-08-23 | Live Adelaide event search and one recommended event | No exposed uploads | Demonstrates event timing, evidence, and choice | None | Whats On; Apps for Local Activities | Migrated and Indexed |
| SponSays Build | `6a86fee6-3700-83ec-befc-4ae40bf6908b` | 2026-08-20 to 2026-08-28 | Primary historical build planning/review, Around Me, filters, Search Intelligence, portability, testing, task prompts | Two markdown specs and eight screenshots | Numerous Task 4B-4F milestones and corrections | Many historical SHAs through portability/filter work; repository now controls | Branch `6a9076...`; Task Build | Migrated; Evidence preserved |
| Branch · SponSays Build | `6a9076b0-b4d4-83ec-83ed-94e575b962af` | 2026-08-28 | Workspace recovery, stabilisation, build-state handoff, branch discipline | Same two markdown files and eight screenshots as SponSays Build | Recovery and Task 4F.1C.4 stabilisation | `2c0c3fa6...` historical stabilisation head | SponSays Build attachment duplicate | Migrated; Duplicate attachments |
| Branch · SponSays Build | `6a906de5-c180-83ec-8fe7-9e962e4d6a8f` | August 2026; exact range unavailable | Conversation continuity, branch timing advice, Expo QR command | Attachment state unavailable | Testing-stage Expo command and branching guidance | Unverified | Other Build conversations | Partial cached preview only |
| SponSays Build - Active | `6a90e912-ae44-83ec-a691-bc6520612b4d` | 2026-08-28 | PR #7 retirement, PR #8 correction, CI, Main Reconciliation Gate 1, migration pause | One active-build handoff text | Reconciliation governance and read-only Gate 1 | `769523a...` against `25d82761...` | BuildReview and current Migration Control | Migrated; Evidence preserved |
| SponSays BuildReview/CompetitorWatch | `6a88e2c3-cd18-83ec-a652-750c9e6cb0b1` | 2026-08-22 to 2026-08-28 | Repository/build reviews, competitor monitoring, positioning and integration risk | No exposed uploads | Tracks PR #6, legacy branch, reconciliation need | `2c0c3fa...` was last chat-reviewed baseline; now historical | Build and Build - Active | Migrated and Indexed |
| SponSays Explanation Update | `6a885e79-40e0-83ec-867d-0ba3f55f798d` | 2026-08-21 to 2026-08-28 | Concise user, investor, and pitch explanations; result-controls prompt | No exposed uploads | Discovery/eligibility/result-control infrastructure prompt | No authoritative engineering branch | Explore and product requirements | Migrated and Indexed |
| Export Memory Data | `6a8699fa-e3f0-83ec-93da-8be8ed2c6354` | 2026-08-20 | Response preferences, project principles, personal/context export | No exposed uploads | Preserves one-choice and validation-before-scale principles | None | Explore and Business Qualities | Context only; sensitive personal data excluded |
| Business Qualities Assessment | `6a867f3d-895c-83ec-89a4-18f25b366cdd` | 2026-08-20 | Founder strengths, execution risks, scope/validation discipline | No exposed uploads | None directly | None | Explore and Export Memory Data | Context only; project-relevant lesson indexed |

## Codex conversations

| Conversation title | Conversation ID | Approximate date range | Subjects covered | Attachments | Implementation tasks mentioned | Last known branch/SHA | Possible overlap | Migration status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Plan SponSays Migration & Agents | `01a0461b-cf63-7211-b9ac-939cf00bad01` | 2026-08-28 | ChatGPT-to-Codex plan; proposed specialist agent roster and handoffs | Migration plan later pasted into Migration Control | Future agent configuration after pack approval | Projectless planning task | Migration Control; Build | Migrated and Indexed |
| SponSays Migration Control | `01a0463f-6911-7df3-a04d-d125015059f3` | 2026-08-28 onward | Inventory, chat linking, attachment recovery, canonical pack, reconciliation control | User-pasted migration plan; current task context | Steps 1-7 of controlled migration | Started from `769523a...`; docs branch `codex/chat-migration-pack` | Planning task | Active migration authority |
| SponSays Task Build | `01a023ff-d146-77a1-8ec1-7df2162b34d9` | 2026-08-21 to 2026-08-28 | Main Codex implementation task history across discovery, map, decision, web, route, moderation, globalisation, filters, and reconciliation | 68 recovered task/specification text attachments | Tasks 1-4G and reconciliation work | Many Git-backed milestones; use `docs/task-ledger.md` | Build and archived implementation tasks | Migrated; Evidence preserved |
| Review SponSays Architecture | `01a02244-0d0c-7991-afe5-abcf9de6863f` | 2026-08-21 | Planning-only production architecture review, Supabase, recommendation contracts, resilience, privacy, tests | No unique recovered attachment | Architecture gate before early implementation | Separate architecture checkout; historical SDK 57 assumptions | Create prompt / early build tasks | Indexed; historical architecture evidence |
| Fix stale Expo SponSays UI | `01a02482-8cf1-7b23-9874-3803bbaf542c` | 2026-08-21 | Diagnose stale Expo UI, cache, Git state, and merged build | No unique recovered attachment | Diagnostic/recovery task | Historical; exact authoritative SHA not retained here | Build Expo Test | Archived and Indexed |
| Build SponSays Expo Test | `01a02354-2156-75f1-8acd-84922a283a73` | 2026-08-21 | Expo testing and Milestone 2 Supabase physical acceptance | No unique recovered attachment | Physical test journey | Historical; see Git ledger | Task Build and stale UI | Archived and Indexed |
| Build Sponsays M0 foundation | `01a0227b-3bc3-7e00-b16e-8dc72c7743c3` | 2026-08-21 | Milestone 0 Expo foundation, repository/branch/PR setup | Historical prompt/spec preserved in task evidence set | M0 foundation | Historical; see Git history | Build mobile MVP | Archived; Evidence represented |
| Build SponSays mobile MVP | `01a02297-d506-7843-b63f-4ca72d8d212e` | 2026-08-21 | End-to-end initial iOS/Android MVP implementation | One of two archived master prompt artifacts | Early MVP implementation | Historical; superseded by current repository | M0 and Create prompt | Archived; Evidence preserved |
| Create SponSays mobile MVP prompt | `01a0228f-fec5-78a1-8429-f41c1bfce91b` | 2026-08-21 | Developer-ready master prompt for complete MVP | One of two archived master prompt artifacts | Early architecture/build plan | None authoritative | Architecture review and Build MVP | Archived; Evidence preserved |

## Attachment accounting

The repository evidence directory contains:

- 11 unique ChatGPT attachment files: two markdown specifications, eight screenshots, and one active-build handoff;
- `codex-task-specifications.tar.gz`, containing 71 hash-verified Codex text attachments and their checksum file: 68 main Task Build specifications, two archived master prompts, and the migration execution plan;
- `codex-task-specifications.SHA256SUMS.txt` for independent verification of the 71 task files;
- the preservation manifest with hashes and recovery notes.

The readable Build branch references the same ten attachments as the main Build conversation; only one copy is preserved.

## Files not recovered

- SponSays Create & Launch Guide generated file;
- 52-page Master Founder Playbook and regenerated DOCX/PDF;
- graphs and generated UX images exposed only through ChatGPT content-reference indexes;
- any attachments belonging solely to partial conversation `6a906de5...`.

These are accounted for as unavailable. Their absence does not block canonical migration because they are derivative historical outputs, while their durable product decisions are represented in this pack.

## Retention rule

Step 9 retention is active. The original chats are intentionally being kept and
must not be deleted or archived without a later explicit founder instruction.
The conditions establishing the current retention baseline are complete:

1. this index and the canonical pack were approved;
2. attachment gaps were accepted or recovered as documented;
3. Step 6 repository/environment reconciliation completed;
4. the continuation checkpoint was approved.
