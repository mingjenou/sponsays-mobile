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

The governed SDK 57 candidate is `codex/sdk57-mvp-candidate`, created from reviewed PR #15 head `c5e75bd60c19164dbe8800e8d6c115eb2dd203df`. Its implementation commit is `bbba45f8dbc269d4a276135cbb28791f110a94f3`; Build Control 6 tested publication baseline `c2ca683bfe975ebf0d11faed54cad309ef82ec2a`. Verify current HEAD, upstream and remote before acting because the acceptance-evidence publication commit follows that tested SHA. `codex/real-location-discovery` remains a historical legacy integration branch.

The active successor is `codex/live-build-soft-coral`, based on clean candidate evidence commit `47f83afa013c2b74375dbcb350e76f01283d3ba1`. Implementation commit `57f8069f5d517aaabca04b6b82b3bd5db6c94b70` makes configured live sign-in primary, adds a demo-to-live sign-in path, gives Around Me explicit empty/provider-failure states, restores the founder Option 1B soft-coral palette and updates compatible SDK 57 patches. It does not prove authenticated live-provider behavior or deployment parity.

## Product purpose

SponSays reduces decision fatigue. A user gives a little context and receives one realistic real-world recommendation. It is not a directory, marketplace, social feed, map clone or infinite swipe product.

SponSays is a global platform physically validated first in Adelaide. Adelaide remains an explicitly labelled demo/physical-test fixture, not a production fallback or architectural default.

**MORE INTELLIGENCE UNDERNEATH. FEWER DECISIONS ABOVE.**

## Implemented architecture

- Expo SDK 57 / React Native 0.86 / React 19 / TypeScript 6 / Expo Router; Node 22 and npm 10.9.3 are the CI/install baseline.
- Optional Supabase authentication and private RLS-backed persistence; signed-out demo stays local.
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
- Retained live `ActivityCandidate` identity through selection; only the chosen finalist is validated, with no extra provider request, no substitution and fail-closed mismatch handling. Demo evidence stays explicitly non-live.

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
- Demo/fallback/destination/viewport centers do not masquerade as physical-device authority.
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

Run one fresh, bounded authenticated live-build acceptance on a physical iPhone first, then a physical Android phone, against the then-current clean, remote-equal `codex/live-build-soft-coral` SHA. Create or use a founder-controlled test account, verify real Do and Around Me results, capture safe provider diagnostics for any empty state, and record the complete founder journey plus the restored palette. Keep deployment/source parity, migrations, merge and release as separate gates; do not deploy or change secrets during device diagnosis.
