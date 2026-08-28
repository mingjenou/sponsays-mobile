# SponSays current system state

Snapshot: 2026-08-28, Australia/Adelaide.

This is a migration snapshot, not a substitute for `npm run context:report` or live environment verification.

## Claim classification

- **Confirmed current** — verified from current Git, repository files, or a live read-only check during migration.
- **Historical** — accurate or reported at an earlier point, but not the present authority.
- **Superseded** — replaced by a later verified implementation or decision.
- **Unverified** — supported only by chat, source presence, or incomplete external evidence.
- **Conflicting** — historical sources disagree and current evidence does not fully resolve the difference.
- **Sensitive placeholder** — a credential/configuration name or status recorded without its value.

## Verified Git state at migration-pack start

| Item | State | Classification |
| --- | --- | --- |
| Repository | `mingjenou/sponsays-mobile` (private) | Confirmed current |
| Product/reconciliation head | `769523a74a4d7eece32c2406e45d64a6381c0382` | Confirmed current |
| Product head message | `test: remove ripgrep dependency from portability check` | Confirmed current |
| Documentation branch | `codex/chat-migration-pack`, created from `769523a...` | Confirmed current |
| `origin/main` | `25d82761d3eb922476e6464662b5044cee9adb6b` | Confirmed current |
| Difference from main at base | 57 commits ahead, 0 behind | Confirmed current |
| Working tree before documentation | Clean | Confirmed current |

`main` is not the current product baseline.

## Pull request and Continuous Integration

- Draft pull request #8, **Main reconciliation: corrected legacy integration review**, is open, unmerged, and was reported mergeable against `main`.
- Its exact head is `769523a...` and base is `25d82761...`.
- GitHub Quality run `33134988493` completed successfully on that exact head.
- The Supabase Preview check on the pull request was skipped.
- A green Quality run does not authorize merge, migration, deployment, or private beta.

These points were verified through GitHub on 2026-08-28 and may change later.

## Implemented application foundations

- Expo SDK 54, React Native, TypeScript, Expo Router, shared Option 1 visual system, and Inter typography.
- Signed-out Adelaide demo and optional Supabase email authentication.
- RLS-backed profiles, preferences, recommendation history, plans, favourites, feedback, reports, personal blocks, and moderation controls.
- Google Places text and nearby discovery through authenticated server boundaries.
- Ticketmaster event discovery and destination lookup with resolved timezone.
- Shared discovery context, multi-source candidate/evidence model, entity resolution, hard eligibility, final validation, decision lanes, and bounded spontaneous selection.
- Around Me native-map lifecycle with current-device authority and explicit viewport refresh.
- Search Intelligence, Brave web gateway, bounded source inspection, schema.org Event extraction, and temporal consistency foundations.
- Route feasibility foundation, central Result Controls, reporting/moderation suppression, global validation, and platform portability seams.
- Low-friction preset and custom filter experience.

## Checked-in server and database surface

Seven Edge Function directories are present:

- `discover-places`
- `discover-nearby`
- `discover-events`
- `lookup-destination`
- `resolve-place-photo`
- `discover-web`
- `compute-route`

Eight tracked migrations are present:

1. `20260821_initial_schema.sql`
2. `20260822_cleanup_duplicate_profile_preference_policies.sql`
3. `20260822_planned_experiences.sql`
4. `20260822_unique_recommendation_feedback.sql`
5. `20260823_destination_event_context.sql`
6. `20260823_source_aware_results.sql`
7. `20260827130741_reports_personal_blocks_moderation.sql`
8. `20260827131005_add_recommendation_reports_recommendation_index.sql`

The obsolete, never-committed `202608210001_milestone_2_accounts.sql` is historical recovery evidence only and must never be applied.

## Step 6 live reconciliation

The following read-only checks were completed on 2026-08-28. No migration,
function deployment, secret change, branch change, merge, or release was made.

| Historical or repository claim | Live/repository evidence | Classification |
| --- | --- | --- |
| PR #8 is the corrected reconciliation pull request | PR #8 is open, draft, unmerged, `MERGEABLE`, and `CLEAN`; base `25d82761...`, head `769523a...` | Confirmed current |
| The corrected head passed automated Quality | GitHub run `33134988493` succeeded on exact head `769523a...`; install, tests, type-check, and lint all passed | Confirmed current |
| PR #7 is obsolete and closed | PR #7 is closed, unmerged, and still points to legacy head `2c0c3fa...` | Confirmed current |
| `main` has required protection/checks | GitHub's protection and ruleset APIs return `403` because the private repository's current plan does not provide the feature | Superseded by live evidence; protection is unavailable under the current plan |
| Eight migrations are the complete live migration ledger | The repository has eight consolidated files; Supabase records eleven applied migration entries | Conflicting history, with current schema parity substantially confirmed |
| Destination/event schema may be missing because four live entries do not match one repository filename | Live tables contain the destination, timezone, event, candidate-kind, and source-aware columns and constraints represented by the consolidated repository migrations | Confirmed current schema; migration-name/granularity drift remains |
| User data is protected by RLS and Auth ownership | All nine public tables have RLS enabled; every user-owned table has a foreign key to `auth.users` | Confirmed current |
| Seven server functions exist behind authenticated boundaries | All seven checked-in function slugs are deployed `ACTIVE` with `verify_jwt=true` | Confirmed current deployment surface |
| Deployed functions represent current reconciliation source | Deployed source is a mixed historical set. `compute-route` and several function entrypoints match repository history, while `discover-web`, `lookup-destination`, and `discover-events` do not match the current reconciliation source | Superseded by live evidence; deployment parity is not established |
| Supabase is healthy | The project is `ACTIVE_HEALTHY`, but its sole branch reports `MIGRATIONS_FAILED`; no branch-action log in the available 24-hour window explains the failure | Conflicting operational indicators; release-blocking until reconciled |
| Supabase security is release-ready | Advisors report no missing-RLS exposure, but leaked-password protection is disabled | Partially confirmed; authentication hardening remains |
| Database performance/security policies need no follow-up | Advisors flag the unindexed `planned_experiences.recommendation_id` foreign key and four non-initplan planned-experience policies; three unused-index notices are informational only at current scale | Confirmed current follow-up |

Live migration history records eleven applied entries because the destination and
event work was applied as four separate migrations, while the repository preserves
the same resulting work in one consolidated migration file. Reporting/moderation
migration versions `20260827130741` and `20260827131005` match repository filenames.
The resulting schema checks confirm the expected columns and candidate-kind
constraints; the ledger mismatch must still be normalized or explicitly accepted
before a repeatable deployment is claimed.

The live function set must not be described as deployed from `769523a...`.
`discover-web` corresponds to an earlier gateway implementation and does not
contain the later bounded web-evidence inspection/platform-policy source. Other
deployed bundles also predate parts of the current discovery stack. This does not
prove the live app is unavailable; it proves release provenance and current-source
parity are incomplete.

## Current operational truth boundary

Source control and the Step 6 read-only checks now confirm Git/PR/CI state, the live
table/RLS/Auth-FK surface, the applied migration ledger, and function activation/JWT
configuration. They still do not prove:

- which reviewed Git SHA produced every deployed Edge Function bundle;
- why the Supabase branch reports `MIGRATIONS_FAILED`;
- which provider secrets are currently configured or valid;
- whether external APIs are healthy across success and degradation paths;
- whether the current branch has passed the complete physical-device acceptance matrix;
- whether Google Places persistence is compliant for private beta.

Those items remain **Unverified** or **Conflicting** and are explicit release gates.

## Historical conflicts resolved by the repository

- Historical chats referenced Expo SDK 57; the current repository uses Expo SDK 54. The SDK 57 claim is superseded for this codebase.
- Historical chats treated `codex/real-location-discovery` at several older SHAs as current. Those are historical milestones; `769523a...` is the reviewed reconciliation head at this snapshot.
- Historical chats alternated between `SPONSAY ME`, `Sponsays Me`, and `SponSays`; current copy and repository conventions control final casing.
- Earlier prompts proposed larger marketplaces, subscriptions, social systems, and direct AI orchestration. These are not current MVP scope.

## Codex project control

The founder approved the canonical migration checkpoint on 2026-08-28. The
repository now contains a trusted `.codex/config.toml` plus three project-scoped,
read-only custom agents for repository exploration, implementation review, and
release auditing. The root `AGENTS.md` remains the durable authority for product,
engineering, review, approval, and release rules.

The configuration deliberately leaves model/provider selection, credentials,
telemetry, and runtime user permissions out of version control. It does not permit
parallel repository writes or authorize a merge, migration, deployment, secret
change, branch-protection change, or release.
