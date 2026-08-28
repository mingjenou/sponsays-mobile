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

## Current operational truth boundary

Source control confirms checked-in code, migrations, configuration names, and tests. It does not prove:

- which Edge Function SHA is deployed;
- whether every tracked migration is applied to the live database;
- which provider secrets are currently configured or valid;
- whether external APIs are healthy;
- whether the current branch has passed the complete physical-device acceptance matrix;
- whether Google Places persistence is compliant for private beta.

Those items remain **Unverified** until Step 6 environment reconciliation.

## Historical conflicts resolved by the repository

- Historical chats referenced Expo SDK 57; the current repository uses Expo SDK 54. The SDK 57 claim is superseded for this codebase.
- Historical chats treated `codex/real-location-discovery` at several older SHAs as current. Those are historical milestones; `769523a...` is the reviewed reconciliation head at this snapshot.
- Historical chats alternated between `SPONSAY ME`, `Sponsays Me`, and `SponSays`; current copy and repository conventions control final casing.
- Earlier prompts proposed larger marketplaces, subscriptions, social systems, and direct AI orchestration. These are not current MVP scope.
