# Fresh engineering conversation handoff

> **DO NOT USE HISTORICAL CHAT MEMORY AS THE AUTHORITATIVE BUILD STATE.**
>
> **CURRENT GIT STATE IS AUTHORITATIVE.**

## Start here

1. Read `AGENTS.md`.
2. Run `git fetch origin` and `npm run context:report`.
3. Read `docs/build-state.md`, `docs/task-ledger.md` and this file.
4. Read only the task-specific documents needed for the requested work.
5. Run the task's exact `npm run task:preflight -- --branch <branch> --sha <sha>` gate.
6. Stop on a dirty tree, wrong branch, unexpected SHA, upstream mismatch or remote mismatch.

Repository: `mingjenou/sponsays-mobile`
Visibility: **PRIVATE**

The sole active MVP branch is `codex/live-build-soft-coral`. Its live-only consolidation started from clean, fetched, remote-equal `dc873fb6dbf43fe03dcf22fb3153efb51fa6c158`, produced implementation commit `38109d7659ed2de5734f3e3fd92bd5e68cacac87`, restored the founder's Option 1 palette in `2b2400602c3846370d0f93ce9ff45bdf5178f725`, and restored the live map/filter/shared discovery supply in `99026e5bdd2581471945fda430181b7de7471abf`. The branch name is historical; it does not override current palette authority. `codex/sdk57-mvp-candidate`, `codex/gate-2-ux-remediation` and `codex/real-location-discovery` are frozen historical/recovery evidence, not alternative product versions. Do not merge them wholesale or resume product work on them.

The active branch combines Expo SDK 57, the current results engine, authenticated live provider paths, Around Me recovery/empty/error handling and the founder-selected Option 1 palette: Location Blue `#5BA7FF`, Warm Cream `#FFF6E6`, Ink `#1F1F23`, Action Coral `#FF6B57`, and Mist `#E6E9EE`. The supplied image governs colours only, not its map-first layout, numeric match score, multi-result browsing or navigation. Runtime demo entry and Adelaide fallback candidates are removed. This does not itself prove authenticated provider results, deployed source parity, migration parity or physical-device behavior.

Current map/filter/shared-supply validation under Node 22.23.2/npm 10.9.3 passed typecheck, dotenv-disabled lint, 527/527 tests, Expo Doctor 21/21, credential-free iOS export (1,520 modules/62 files) and Android export (1,646 modules/66 files). Exact smoke directories were removed and no native project was generated. The paired date/time filter now shows exactly three rows, the selected location is a full-width card, Expo Go uses MapKit on iOS and Google Maps on Android, and blank current-location Do reserves the same broad nearby/event supply used by Around Me before semantic extras. Earlier read-only reachability returned Auth 200 and expected unauthenticated 401 for the three core discovery functions; authenticated results, physical map tiles and deployment parity remain unverified.

## Product purpose

SponSays reduces decision fatigue. A user gives a little context and receives one realistic real-world recommendation. It is not a directory, marketplace, social feed, map clone or infinite swipe product.

SponSays is a global platform physically validated first in Adelaide. Adelaide is the first physical-test market, not a production fallback or architectural default. Adelaide mocks are automated-test fixtures only.

**MORE INTELLIGENCE UNDERNEATH. FEWER DECISIONS ABOVE.**

## Implemented architecture

- Expo SDK 57 / React Native 0.86 / React 19 / TypeScript 6 / Expo Router; Node 22 and npm 10.9.3 are the CI/install baseline.
- Required Supabase authentication and private RLS-backed persistence; signed-out users cannot enter product routes.
- Google Places and Ticketmaster via authenticated Edge Functions.
- Destination identity plus destination-local timezone and datetime.
- Shared `DiscoveryContext`, `DiscoveryCandidate`/`ActivityCandidate`, eligibility and final validation.
- Around Me native-map current-location lifecycle with explicit viewport refresh.
- Blank Surprise multi-source sessions, decision lanes, diversity memory and controlled randomness.
- Search Intelligence, bounded Brave gateway, source inspection, entity resolution and temporal verification foundations.
- Route feasibility foundation, Result Controls, reporting/personal blocks/moderation.
- Global validation and portability seams for market, language, units, currency and provider capability.
- Low-friction preset/custom filter UX with staged Apply/Cancel.
- One immutable request clock plus stale-request/auth cancellation, ordered non-blocking persistence and local-first Around Me acceptance.
- Retained live `ActivityCandidate` identity through selection; only the chosen finalist is validated, with no extra provider request, no substitution and fail-closed mismatch handling. Mock candidates are test-only.

## Stable systems

Do not replace or duplicate:

- `DiscoveryContext`
- `ActivityCandidate`
- eligibility/final recommendation gate
- Decision Policy
- Search Intelligence
- Result Controls
- Around Me lifecycle
- Route Intelligence
- Source Registry
- Entity Resolution
- Temporal Verification

Extend existing contracts through explicit adapters and review gates.

## Deployment and database boundaries

- Never deploy Edge Functions, change secrets or apply migrations unless the task explicitly authorizes it.
- Git does not prove live deployment SHA or migration application; verify external state separately.
- The obsolete `202608210001_milestone_2_accounts.sql` is recovery evidence only and must never be applied.
- Current tracked migration history and generated database types are authoritative.
- Never expose service-role, Google, Ticketmaster, Brave or Routes keys in Expo/public environment variables.
- Web evidence remains outside normal recommendations until a reviewed 4F.1D integration.

## Privacy and provider rules

- Brave receives coarse locality, not exact coordinates.
- Destination/viewport centers do not masquerade as physical-device authority, and no mock center is used at runtime.
- Provider facts remain attributed and unknown stays unknown.
- Do not persist raw provider payloads or media metadata without an explicit legal/compliance design.
- Keep proprietary orchestration, verification, decision and source policy in reviewed private source.

## Working method

- Only one active Codex write task may target a branch.
- Research/review chats may run concurrently; write tasks may not.
- Normal branch flow is reviewed base → `feature/<task>-<slug>` or `fix/<task>-<slug>` → implementation/review → Pull Request → main.
- Small corrections may remain on their unmerged scoped task branch; materially different milestones require a new branch.
- Revalidate branch state at the start and before push.
- Preserve unrelated user work; never clean/reset broadly.
- Make the smallest scoped change, test it, review every changed path, then use a Pull Request.
- Replace the active engineering conversation after a major milestone, context drift, task-number drift or when canonical repo docs can reconstruct state.

## Next transition

Build Control 6 automated evidence passed at exact SHA `c2ca683bfe975ebf0d11faed54cad309ef82ec2a`: clean install, typecheck, lint, 523/523 tests, Expo Doctor 21/21, credential-free public config and both credential-free exports. The dependency audit disclosed 14 moderate transitive advisories, with no fix applied. Physical iPhone and physical Android acceptance both remain **BLOCKED** because no physical device connected or was interacted with; no manual acceptance row and no overall physical pass may be inferred.

Run one fresh, bounded authenticated live-build acceptance on a physical iPhone first against the then-current clean, remote-equal `codex/live-build-soft-coral` SHA. Use a founder-controlled test account; verify real MapKit tiles, the three-row date/time wheel, current/destination switching, exact Option 1 colours, live Around Me pins and that an eligible Around Me opportunity can participate in blank Do's repeated one-at-a-time recommendations. Capture safe provider diagnostics for any empty state and record the complete journey. Repeat later on physical Android as an independent gate, including native Google map tiles and Android back behavior. After each founder report, provide one scoped task-build prompt and finish the handoff with the exact Expo Go terminal command. Keep deployment/source parity, migrations, merge and release separate; do not deploy or change secrets during diagnosis.
