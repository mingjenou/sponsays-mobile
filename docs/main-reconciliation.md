# Main reconciliation report

Snapshot compared before the engineering-state stabilisation commit:

- Main: `origin/main` at `25d82761d3eb922476e6464662b5044cee9adb6b`
- Legacy integration: `codex/real-location-discovery` at `3b0f116df7c8dd1f12545401c483ad3e78a885c1`
- Divergence: **55 commits ahead, 0 behind**
- Diff scale: 348 files, approximately 30,653 insertions and 814 deletions

## Status

**MAIN IS NOT THE CURRENT PRODUCT BASELINE.**

The integration branch contains a large coherent product evolution, but its size, provider/deployment boundaries, migrations and physical-test history require reviewed reconciliation. Do not merge, squash or rebase it automatically.

## Major commit groups

- Real Google discovery, auth-state reset and direct decision/filter controls.
- Destination-local time, paired When wheel, Planned, calendar/reminders and Around Me.
- Ticketmaster events, source-aware descriptions, interactive map stability and global location integrity.
- Availability/opening-hours, experiential suitability, multi-source acquisition and 24-hour/overnight behavior.
- Shared eligibility/final gate, Surprise session rebuild, decision lanes and recommendation-card media/content.
- Search Intelligence, Brave gateway, web evidence extraction and source-policy hardening.
- Route feasibility, Result Controls, reporting/personal blocks/moderation and migration-history alignment.
- Global location validation, global-platform portability and low-friction custom filter UX.

See `docs/task-ledger.md` for the exact ordered commit ledger.

## Database changes relative to main

Main already contains the initial schema, duplicate-policy cleanup and unique-feedback migration. The integration branch adds:

- `20260822_planned_experiences.sql`
- `20260823_destination_event_context.sql`
- `20260823_source_aware_results.sql`
- `20260827130741_reports_personal_blocks_moderation.sql`
- `20260827131005_add_recommendation_reports_recommendation_index.sql`

Commit `56bc95b` aligns reporting migration names/history in the repository. Before integration, compare the live Supabase migration table with these exact files and review RLS, grants, functions and indexes. Do not infer application from source control.

The obsolete `202608210001_milestone_2_accounts.sql` is not part of Git and must not be applied.

## Edge Functions relative to main

Added function directories:

- `discover-places`
- `discover-nearby`
- `discover-events`
- `lookup-destination`
- `resolve-place-photo`
- `discover-web`
- `compute-route`

Added shared server modules cover Brave search, Google Routes, web-source inspection and platform policy. Reconciliation requires a function-by-function deployment plan, reviewed secret-name inventory, JWT/config verification and deployment provenance. It must not deploy merely because the branch is merged.

## Product and UX/UI changes

- This historical reconciliation retained a decision-first Do surface; the later Map-first Explore home milestone supersedes that entry layout while preserving one recommendation from authenticated real/multi-source discovery.
- The same stable native-pin current-location map, explicit refresh and contextual planning now underpin Explore.
- Destination, date/time, availability, budget and party filters feed the same discovery context.
- Presets remain one tap; custom values use focused wheels/editors and removable pills.
- Planned, Memories, calendar/reminders, source actions and reporting/moderation were added.
- The shared Option 1 visual system, Inter typography, global result imagery and source attribution were expanded.

## Global-platform changes

- Current, destination and viewport location authorities are explicit and never silently substituted.
- IANA timezone and destination-local NOW/FUTURE semantics are centralized.
- Locale, provider language, units, semantic budget/currency and provider capability are replaceable seams.
- Adelaide remains an explicit demo/test fixture, not a live global fallback.
- Global validation covers a 14-city matrix and keeps exact coordinates out of Brave requests.

## Security and privacy changes

- Provider keys remain server-only behind JWT-protected functions.
- Brave requests accept coarse verified locality and bounded queries, not exact coordinates or arbitrary URLs.
- Web inspection applies HTTPS/redirect/size/time/DNS restrictions and returns bounded structured facts.
- Reporting, blocks and moderation use private RLS-backed data plus central suppression controls.
- Google Places persistence remains blocked on a separate pre-beta compliance review.

## Configuration changes

- Added Inter font assets plus Expo location, calendar, notification and maps dependencies/configuration.
- Added `deno.json` for Edge imports.
- TypeScript excludes Deno Edge source; ESLint excludes Edge functions from Expo lint.
- Package lock and Expo configuration changed with the reviewed SDK 54 dependency set.

## Documentation changes

Architecture, providers, Search Intelligence, multi-source discovery, Result Controls, reporting/moderation, global validation/portability, governance, testing and UX principles now document the branch systems and gates.

## Recommended integration process

1. Freeze the legacy branch after this stabilisation is reviewed.
2. Create a reviewed reconciliation Pull Request without rewriting its 55-commit history.
3. Review by subsystem: mobile UX, discovery/decision, persistence/migrations, Edge/security/privacy and configuration.
4. Verify live migration and deployment provenance independently of Git.
5. Run automated validation plus the founder and physical-device journeys.
6. Resolve the Google Places persistence compliance gate before private beta.
7. Merge only after explicit engineering approval and a rollback/forward-fix plan.
