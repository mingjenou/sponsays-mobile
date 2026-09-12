# SponSays build state

This is the compact repository-readable engineering snapshot. Run `npm run context:report` before trusting any recorded SHA because Git may have advanced after this document was written.

## Repository identity

- Repository: `mingjenou/sponsays-mobile`
- Visibility: **PRIVATE**
- Current governed candidate branch: `codex/sdk57-mvp-candidate`
- Exact reviewed base: `c5e75bd60c19164dbe8800e8d6c115eb2dd203df` (PR #15 head at candidate creation)
- Candidate implementation commit: `bbba45f8dbc269d4a276135cbb28791f110a94f3` (`feat: assemble SDK 57 MVP candidate`)
- Candidate state: implementation committed and branch publication authorized; verify current HEAD, upstream and remote before relying on this snapshot
- Historical legacy integration branch: `codex/real-location-discovery`
- Verified `origin/main`: `25d82761d3eb922476e6464662b5044cee9adb6b`
- Pre-stabilisation relationship: integration is 55 commits ahead and 0 behind main.
- **MAIN IS NOT THE CURRENT PRODUCT BASELINE.**

## Engineering authority

When sources conflict, the higher item wins:

1. current remote Git repository;
2. current verified branch HEAD;
3. `AGENTS.md`;
4. this build-state document;
5. `docs/task-ledger.md`;
6. `docs/chat-handoff.md`;
7. task-specific repository documentation;
8. historical chat context.

Historical chats may preserve product intent, research and founder decisions. They do not override actual implementation state.

## Product and UX principles

SponSays is a **global platform physically validated first in Adelaide**. Adelaide is the physical validation market and an intentional signed-out/demo fixture where explicitly labelled. Adelaide is not a production fallback, architectural home market or global default.

**MORE INTELLIGENCE UNDERNEATH. FEWER DECISIONS ABOVE.** The normal user supplies minimal context and receives one recommendation. Filters are optional precision. Around Me remains a supporting discovery map, not the primary product.

## Implemented systems

- Expo SDK 57, React Native 0.86, React 19, TypeScript 6 and Expo Router with the shared Option 1 visual system; dependency and lockfile generation use npm 10.9.3.
- Supabase email authentication, private profiles/preferences and signed-in persistence with RLS-protected user data; demo activity remains local.
- Google Places Text and Nearby discovery through authenticated server boundaries; credentials never enter the mobile client.
- Ticketmaster scheduled-event discovery normalized into the shared candidate pipeline.
- Resolved destination identity, coordinates, structured country/region/locality and IANA timezone; destination-local NOW/FUTURE semantics.
- One immutable `DiscoveryContext` across providers, cache identity, eligibility, selection, persistence and result actions.
- Around Me current-device lifecycle with explicit material-viewport refresh, capped stable native pins and a separate labelled demo fixture.
- Blank Surprise multi-source acquisition, session reuse, exact-venue exclusions, balanced decision lanes and controlled stochastic selection.
- Central hard eligibility, future opening-hours validation, event timing, temporal suitability, overnight/outdoor invariants and final recommendation validation.
- Multi-source `ActivityCandidate`, provider registry, source evidence, entity resolution, field authority and temporal consistency foundations.
- Search Intelligence planning, bounded budgets/recovery and a server-only Brave Search gateway using coarse locality only.
- Bounded web evidence inspection and schema.org Event extraction; web candidates remain outside normal recommendations pending 4F.1D.
- Route/arrival feasibility foundation through a bounded server adapter; no user-authoritative travel mode is currently selected, so route hard exclusion remains constrained.
- Central Result Controls plus reporting, personal blocks and moderation suppression.
- Global location validation harness, platform market/language/unit/budget seams and vendor-neutral portability boundaries.
- Low-friction filters: one-tap presets, one focused custom editor, removable category-owned pills, exact duration/party and semantic relative budget.
- Planned, calendar/reminder, Memories, favourites, feedback, Read More and Show Location flows.
- Request-generation cancellation across rapid retries and authentication changes; authenticated persistence is ordered session → shown → rejection/acceptance and remains non-blocking to reveal.
- One immutable decision instant across provider context, eligibility, selection and finalist validation. The chosen live `ActivityCandidate` retains its pre-validation identity; only that finalist crosses the PR #15 validation boundary, with no extra provider call or silent substitution.
- Around Me retries physical location without discarding retained pins and commits acceptance locally before optional account persistence.

## Edge Function inventory

Checked-in authenticated function names:

- `discover-places`
- `discover-nearby`
- `discover-events`
- `lookup-destination`
- `resolve-place-photo`
- `discover-web`
- `compute-route`

Repository documentation records physically exercised real-place discovery and active Google/Ticketmaster paths. `discover-web` is manually invoked development diagnostics and does not participate in normal recommendations. `compute-route` is a foundation and is not activated as a normal recommendation call. Git cannot prove the currently deployed SHA; deployment provenance must be verified before release.

Known server configuration/secret names only:

- `GOOGLE_PLACES_API_KEY`
- `TICKETMASTER_API_KEY`
- `BRAVE_SEARCH_API_KEY`
- `GOOGLE_ROUTES_API_KEY`
- `WEB_SEARCH_PROVIDER`
- Supabase runtime-provided `SUPABASE_URL` and `SUPABASE_ANON_KEY`

No secret values belong in this document or the mobile client.

## Database and migration state

The tracked migration history contains eight files:

1. `20260821_initial_schema.sql`
2. `20260822_cleanup_duplicate_profile_preference_policies.sql`
3. `20260822_planned_experiences.sql`
4. `20260822_unique_recommendation_feedback.sql`
5. `20260823_destination_event_context.sql`
6. `20260823_source_aware_results.sql`
7. `20260827130741_reports_personal_blocks_moderation.sql`
8. `20260827131005_add_recommendation_reports_recommendation_index.sql`

Commit `56bc95b` aligned the reporting migration filenames/history recorded by the repository. Live application status must still be checked against the linked project before release; a file's presence does not itself prove application.

The obsolete, never-committed `202608210001_milestone_2_accounts.sql` was externally archived after a workspace recovery. It overlaps the current schema and **must not be applied**. The tracked migration history and generated database types remain authoritative.

## Recovery incident

After a clean push, the shared workspace acquired a partial rollback of current filter tests/docs plus five old Supabase artifacts. Remote Git history remained intact. The contaminated tracked diff and old artifacts were externally preserved, the four tracked files were restored from `3b0f116`, and the obsolete Supabase files were removed. No migration, deployment, commit or push occurred during recovery.

Only one active write task may target a branch. This rule applies even when proposed tasks touch different files.

## Stable boundaries

Do not casually rebuild `DiscoveryContext`, `ActivityCandidate`, Search Intelligence, Result Controls, Decision Policy, Around Me, Route Intelligence, Source Registry, Entity Resolution or Temporal Verification. Provider adapters own vendor calls; canonical domain logic does not import provider credentials or invent unsupported facts.

Exact current coordinates may support device-authoritative location/route paths. Brave receives coarse locality, never exact coordinates. Provider media and raw payloads are not durably persisted by new work without a separately reviewed compliance design.

## Known unresolved gates

- Google Places persistence compliance review is required before private beta; current durable provider-derived fields need an approved retention/rehydration design.
- Live Edge deployment SHAs, secrets/configuration and database migration history require explicit environment verification.
- Web evidence is development-only/non-participating until controlled 4F.1D activation through existing verification, Result Controls and Decision Policy.
- The candidate needs a reviewed integration Pull Request; do not merge it automatically.
- Route policy needs explicit product authority before assumed travel modes can create hard exclusions.
- Global provider capability remains evidence-based and defaults unknown; English is the replaceable MVP provider-search policy, not a universal assumption.

## Physical-test state and gates

- Historical SDK 54/PR #13 phone evidence does not transfer to this SDK 57 candidate.
- The final committed candidate SHA must pass a fresh credential-free founder journey on an iPhone and on a physical Android phone. An emulator does not satisfy Android physical acceptance.
- Simulated global validation does not replace a physical current-location check in other countries.
- Around Me acceptance remains: automatic initial pins, 30 sequential selections, stable selected coral pin, material pan, explicit refresh, replacement pins and failure retry without losing old pins.
- The low-friction filter modal and its cancellation/loading fix require the normal physical/simulator founder-flow check when a compatible development harness is available.

## SDK 57 candidate evidence — 2026-09-13 Adelaide

- npm 10.9.3 clean install: passed; Expo resolves to 57.0.22 and the lock retains separate compatible worklets peers for Expo modules and Router/Reanimated.
- TypeScript and lint: passed.
- Behavioral suite: **523/523 passed**, comprising all 500 pre-candidate tests plus 23 added Build Control 5 cases.
- Expo Doctor: **21/21 passed**; public config reports SDK 57.0.0.
- iOS and Android production exports: passed both with normal local configuration and with dotenv disabled; the two temporary smoke directories were then removed.
- Production dependency audit disclosure: 14 moderate transitive advisories; no audit fix was run because the proposed changes are breaking SDK downgrades.
- Credential-free demo behavior: automated exact-name → one recommendation → local-first acceptance passed, with zero authenticated writes.
- Physical iPhone: not accepted; no physical iPhone was exercised against candidate implementation commit `bbba45f`.
- Physical Android: not accepted; `adb` is unavailable, no physical device was exercised and an emulator would not satisfy this gate.
- Live provider, Supabase account, deployment, migration, merge and release state: not exercised and not implied by this evidence.

## Engineering next step

Verify that the published branch HEAD and upstream remain identical, then run fresh bounded credential-free iPhone and physical Android acceptance against that exact branch head before any merge or release decision. Do not begin Build 4B.2, deploy, migrate or infer live-service parity from repository tests.

Historical ChatGPT conversation rendering performance is outside the mobile repository. The repository mitigation is context reduction: compact canonical docs, `npm run context:report`, one active write task, scoped branches and fresh conversations reconstructed from current Git.
