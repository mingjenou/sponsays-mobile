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

Current founder-reviewable version: `MVP-1.3.0`, published through immutable tag `sponsays-mvp-v1.3.0`. Read `VERSION` and `docs/version-history.md` before proposing or publishing another version. Every future founder-reviewable build increments that label; never move an existing tag. A request to return to an earlier label uses its exact tag as controlled starting authority and never authorizes reset, rebase or force-push.

The current scoped MVP candidate is `codex/mvp-controlled-rebuild`. It was created only after exact clean, fetched, remote-equal preflight of `codex/live-build-soft-coral` at `d04f9a10f42beb18ece996e7c2c292f8d4f6f2c7`; its controlled-shell implementation is `0d0e8a9bb73a3fea7f6d2132e932d956a5c7d3c1`, its map-first Explore implementation is `577d01b9759a4f2c03f9a7f3696ee50a1a8beb8b`, its authenticated-entry correction is `a0b0fb1f4d713f861f5e5c3dcac2b7d26f4fab3f`, and its founder-reference visual correction is `d83c7e9045254d552522bdddc7c97446024a2ebc`. `codex/live-build-soft-coral` remains the reviewed baseline. `codex/sdk57-mvp-candidate`, `codex/gate-2-ux-remediation` and `codex/real-location-discovery` are frozen historical/recovery evidence, not alternative product versions. Do not merge them wholesale or resume product work on them.

The active branch combines Expo SDK 57, the current results engine, authenticated live provider paths and the founder-selected Option 1 palette: Location Blue `#5BA7FF`, Warm Cream `#FFF6E6`, Ink `#1F1F23`, Action Coral `#FF6B57`, and Mist `#E6E9EE`. The supplied image now governs the map-first Explore home hierarchy: live map, compact query/filter controls, blue-to-coral pin selection and a persistent coral SponSays action. It does not authorize numeric match scores or multi-result recommendation browsing. Runtime demo entry and Adelaide fallback candidates remain removed.

`MVP-1.3.0` implementation `d379bbcb668bec55a958e01f228ebf3278ac7003` preserves the published approximately 1 km Explore viewport and selected live-finalist identity path while adding three initial approved Adelaide/SA official web sources, one bounded verified structured-event acquisition, authenticated commercial weather and deterministic solar-light Result Controls. Raw leads remain non-candidates; rain, severe weather and unsafe darkness fail closed for exposed outdoor activities unless the matching retained authoritative shelter or lighting evidence applies. Publication validation under Node 22.23.0/npm 10.9.3 passed a clean install, typecheck, warning-free lint, 564/564 complete tests, Expo Doctor 21/21, iOS export at 1,547 modules/62 files and Android export at 1,673 modules/66 files. Exact temporary export output was removed and no native project was generated. No function was deployed, no secret changed and no migration was applied. Physical devices, live provider/deployment parity and the separate production-readiness gates remain unverified.

The branch also contains unpublished successor implementation `6c0b47e08f06a82ffc7e76153e25bfc36c2caee6`, one local implementation commit beyond the remote-equal publication SHA plus documentation evidence commits. It broadens the same one-request/eight-lead/three-inspection web boundary to any verified coarse locality, classifies every safe page as authoritative/corroborated/discovery-only/signal-only, requires two independent approved corroborated sources when no authoritative source verifies the event, and keeps discovery-only/signal-only pages non-factual and non-recommendable. Existing completed-plan identities now drive central novelty exclusion with one bounded deterministic revisit exception. Node 22.23.0/npm 10.9.3 validation passes typecheck, warning-free lint, the complete **571/571** suite, Expo Doctor **21/21**, iOS export at 1,549 modules/62 files and Android export at 1,675 modules/66 files. This candidate is not pushed, tagged, deployed, migrated, physically accepted or production-ready.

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
- Low-friction preset/custom filter UX with staged Apply/Cancel; neutral choices lead and default Available For, Budget, Who and Age.
- One immutable request clock plus stale-request/auth cancellation, ordered non-blocking persistence and local-first Around Me acceptance.
- Retained live `ActivityCandidate` identity through selection; only the chosen finalist is validated, with no extra provider request, no substitution and fail-closed mismatch handling. Mock candidates are test-only.
- `MVP-1.3.0` adds a server-owned Adelaide official-source allowlist, one bounded structured-event evidence request, canonical web-event participation, commercial server weather and deterministic daylight hard gates. Unpublished `6c0b47e` broadens discovery while preserving classified factual authority and adds completed-history novelty. Read `docs/source-and-environmental-policy.md`; do not describe either state as deployed, globally authoritative or production-ready.
- Publication evidence: clean Node 22.23.0/npm 10.9.3 install, typecheck, warning-free lint, 564/564 tests, Expo Doctor 21/21, iOS export 1,547 modules/62 files and Android export 1,673 modules/66 files. Deno CLI was unavailable. These are checkout checks only.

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
- Every safe raw web lead becomes a classified but non-recommendable `ActivityCandidate`. Only approved authoritative facts or two independent matching approved corroborated sources may participate after source, entity, temporal, Result Controls, Decision Policy and finalist gates.
- Read `docs/production-readiness-gates.md`. Every physical, deployment, migration, privacy/security, Google, route-authority, monitoring and founder-release gate remains separately open until evidenced.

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

Run one fresh, bounded authenticated live-build acceptance on a physical iPhone first against the exact clean, remote-equal published `codex/mvp-controlled-rebuild` documentation SHA. Use a founder-controlled test account; verify splash/sign-in lands on Explore at the device position with an approximately 1 km radius, and tapping Current Location after panning returns to the fresh device position at that same radius. Confirm material movement reveals the centered **Refresh this area** action below search. Confirm only open/current opportunities appear, pin selection changes blue to coral without changing size, the centered pin remains visibly above the compact description card, and the coral SponSays action remains reachable above the tabs and inside Filters. Confirm the three-row date/time wheel, current/city location selection and Age choices hand into exactly one recommendation; verify **Any**, **0–12**, **13–17** and **18+** appear in that order, Any is the default, and the two minor bands exclude clearly adult-oriented provider classifications. Then accept the result and confirm Picks displays the chosen activity as a list item rather than another search screen. Verify action-to-Planned, completion/feedback/directions and recovery behavior. Physical Android, deployment/source parity, migrations, merge and release remain later separate decisions; do not deploy or change secrets during diagnosis.
