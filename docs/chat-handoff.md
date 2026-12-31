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

Current founder-reviewable pilot: `MVP-1.9.0` on `codex/ai-web-pilot`, published through immutable tag `sponsays-mvp-v1.9.0`. Read `VERSION` and `docs/version-history.md` before proposing or publishing another version. Every future founder-reviewable build increments that label; never move an existing tag. A request to return to an earlier label uses its exact tag as controlled starting authority and never authorizes reset, rebase or force-push.

## MVP-1.9.0 AI web discovery pilot — 2026-12-31 Adelaide

The isolated pilot starts from `sponsays-mvp-v1.8.1` at `d55c73564dd1f9ebe682c16136000e7438ced4b4`. Implementation `de994194ec5acd1db9a495017949269f5a06970a` routes flagged blank Explore searches to a bounded activity-and-event evidence path and verifies one finalist through the existing decision engine. Both flags default off, and a live extractor requires a separate approved server-side adapter. See `docs/architecture.md` for the evidence contract and `docs/task-ledger.md` for test results. The pilot has no live-provider or physical-device acceptance.

## MVP-1.8.1 — Live guest events — 2026-12-29 Adelaide

Implementation `0be575beb8e77449c436b05c58d01f16942c267e` sends whole-second timestamps only to the event provider. The decision clock retains full precision. When Google city lookup fails, iOS offers an explicit Apple lookup. Selection requires coordinates, city, country and timezone followed by a tap on the displayed city.

Supabase was already healthy. Anonymous sign-ins were enabled on the development project. Email confirmation, JWT verification and RLS remain in place. Guest smoke tests with test coordinates at 18:00 local time on 29 December found five Sydney events and twenty London events. Both searches passed selected-finalist validation. Adelaide had no eligible result for the current window. Web searches returned leads but no verified event. Google Places and Time Zone requests were denied. The linked Google Cloud billing account is closed. Weather returned 404 and exposed outdoor results still require safety evidence.

599/599 tests, typecheck, lint and both mobile exports passed. Metro served the updated iOS bundle and SDK 58 Expo Go QR on port 8083. Physical iPhone and Android **NOT TESTED**. No function deployments, migrations, billing changes or production approval.

## Earlier versions

Implementation `a6d593a3b3ffc03dcf84af83eab39fcc1c703ace` starts Explore without an email prompt. Me offers optional sign-in. The first live action requests an isolated Supabase anonymous session when needed. Switching to a personal account ends access to guest picks and plans. No user data is merged. The live provider, finalist and RLS boundaries are unchanged.

Node 22.23.2 and npm 10.9.3 passed 595/595 tests and typecheck. Host lint and iOS and Android exports passed. Metro printed the Expo Go QR on LAN port 8082 and served the SDK 58 manifest and iOS guest bundle with HTTP 200. Expo Doctor passed 19/20 checks and flagged 17 outdated packages on the unchanged SDK 58 baseline.

The configured Supabase project reported INACTIVE. Email sign-in, anonymous sessions and live discovery remain unverified and blocked. Physical iPhone and Android acceptance remain **NOT TESTED**. No backend configuration, deployment, migration, merge or release approval occurred.

`MVP-1.7.0` implementation `5b6e032d0bdaba3b75b31ea8f7362f7fb7c5c97e` upgrades the exact immutable `MVP-1.6.0` product to Expo SDK 58.0.19, React Native 0.88 and React 19.3. SDK 58 type/API compatibility is resolved for Router startup, scroll refs, AppState and Calendar without changing the product contract. Node 22.23.2/npm 10.9.3 passed a clean install, dependency alignment, typecheck, direct ESLint and 589/589 tests; host lint, Expo Doctor 20/20, iOS/Android exports and a QR-ready authenticated Expo tunnel passed. The audit retains three high-severity transitive advisories. No function, migration, secret or deployment changed. Physical iPhone/Android acceptance remains **NOT TESTED** and production-readiness gates remain open.

`MVP-1.6.0` implementation `593c085e749b8f60c7529f89d8a41460a13a7e81` uses the single blank/open-ended, date- and destination-scoped web search to look for official events while leaving broad place/venue supply with Places and Nearby. Search leads remain classified, non-recommendable pages; the server inspects only approved matching-locality sources within the three-page cap. A registered Adelaide domain cannot verify an event for an out-of-market request. Node 22 passed 589/589 tests, typecheck and direct ESLint; host lint, Expo Doctor 21/21 and iOS/Android exports passed. The development backend still has an older `discover-web` that cannot inspect structured events, and out-of-market source-use approval is open; this is not a live web-event or physical-device pass. No function, secret or migration was changed.

`MVP-1.5.3` implementation `d78c547093260bbb9b43e277ecf751f094146505` fixes the selected-finalist contradiction for future place searches: a place verified open at the destination-local requested time is no longer rejected solely because Google's current `openNow` is false. The finalist still independently requires verified future hours and remains subject to all other hard and identity gates. Sydney 24 September 2026, 3:00 pm has a fixed regression, but authenticated live Sydney, Melbourne and London results have not been observed on a physical device. Node 22 passed 587/587 tests, typecheck and warning-free direct ESLint; host lint, Expo Doctor 21/21 and iOS/Android exports passed. Read-only backend inspection found no deployed `discover-weather` and an older `discover-web`; no deployment or migration occurred. Production-readiness gates remain open.

`MVP-1.5.2` implementation `f6fa34ab831a92b2b418b1bcf4fd914cb244a250` selects typed results only from the central Result Controls eligible pool and commits gentle date/time wheel drags without a momentum-end event. A combined destination/future-time provider-request test and rainy future-city safe-alternative test were added. Node 22 passed 586/586 tests, typecheck and warning-free direct ESLint; host lint, Expo Doctor 21/21 and iOS/Android exports passed. No Edge Function or migration was deployed. The founder's specific failing city/time, live provider parity and physical iPhone/Android acceptance remain open; no production-readiness gate is closed.

`MVP-1.5.1` implementation `dc61edc8baacd3ef8d014f589f9cdab7f54ace87` makes blank Explore input plan approved-web evidence with the same internal “What is there to do?” question used by explicit open-ended input. The blank user `DiscoveryContext` remains blank, so the existing broad Nearby, event and classified-web pool still yields one spontaneous result without a new persistent candidate database or altered hard gates. Node 22/npm 10 passed 583/583 tests and typecheck; direct ESLint, host lint, Expo Doctor 21/21 and iOS/Android exports passed. No function or migration was deployed. Live provider parity is `LIVE_TEST_BLOCKED`; physical iPhone/Android are **NOT TESTED**.

`MVP-1.5.0` implementation `b721bce259c5c037ab1fac9ef6ad0031a9fe0e33` makes narrow standalone questions such as “What is there to do?” use the existing bounded broad-nearby, event and classified approved-web acquisition path. The original question remains in the governing context; provider-only broad intent is separate. Specific typed searches, blank Surprise, explicit destination/time/filters, one-result selection, replacement, Result Controls and selected-finalist validation remain intact. The unrelated browser-preview candidate was removed from the checkout and archived outside the repository before this build. Node 22/npm 10 passed 581/581 tests and typecheck; direct ESLint, Expo Doctor 21/21 and iOS/Android exports passed. The Expo lint wrapper returned npm `EUSAGE` under Node 22/npm 10, while direct ESLint and host-runner lint passed. No function was deployed or migration applied. Authenticated provider deployment parity is `LIVE_TEST_BLOCKED`; physical iPhone/Android are **NOT TESTED**.

The current scoped MVP candidate is `codex/guest-testing`, created after clean remote-equal preflight of `sponsays-mvp-v1.7.0` at `bc4884e07d4fc7aeb44dbb77c3053ae7a2c2cae7`. `codex/mvp-controlled-rebuild`, `codex/live-build-soft-coral`, `codex/sdk57-mvp-candidate`, `codex/gate-2-ux-remediation` and `codex/real-location-discovery` are historical/recovery evidence, not alternative product versions. Do not merge them wholesale or resume product work on them.

The active branch combines Expo SDK 58, the current results engine, authenticated live provider paths and the founder-selected Option 1 palette: Location Blue `#5BA7FF`, Warm Cream `#FFF6E6`, Ink `#1F1F23`, Action Coral `#FF6B57`, and Mist `#E6E9EE`. Search-first Explore remains the authenticated landing tab and Around Me retains the live map. Picks is visible in tabs, while the completed-experience Saved screen is reached from Me. It does not authorize numeric match scores or multi-result recommendation browsing. Runtime demo entry and Adelaide fallback candidates remain removed.

`MVP-1.4.1` implementation `b075997d5bbadd2160eee5d6535aa1a7afe0d3ab` aligns Explore's idle layout with the supplied search-first image. The location message is below the SponSays action rather than in a header bubble; the question, supporting line, search wording, rounded controls and pale-blue information card follow the reference. Authenticated discovery, one-result selection, Around Me and the approximately 1 km map viewport are unchanged. Physical iPhone/Android visual acceptance remains **NOT TESTED**.

`MVP-1.4.2` implementation `07f9a86517792bf7e17ed63b6d9c7e6ee3578279` moves the location-use explanation into the lower blue card with the supplied image's heading and subtitle. The note beneath SponSays again contains only “One recommendation. That’s the point.” A selected destination continues to appear in the card. Physical iPhone/Android visual acceptance remains **NOT TESTED**.

`MVP-1.4.3` implementation `d3050b7a94a9be56ba3899da13df1a74a67aaa2a` simplifies the Explore deciding/result surfaces and uses approved official structured event-site descriptions for personalized copy when present. The result pill has white type on accessible dark blue. Arbitrary venue About pages are not fetched; existing Google Places results retain category-based fallback unless another approved source supplies editorial text. The changed `discover-web` Edge Function is not deployed, no migration was applied, and source reuse/legal approval, live-provider parity and physical iPhone/Android acceptance remain open. Node 22.23.2/npm 10.9.3 passed 578/578 tests, typecheck and lint; Deno check, Expo Doctor 21/21 and iOS/Android/web exports passed.

`MVP-1.4.4` implementation `bbaf844c2a85a20780ef91a943e42583c3a5d74c` removes the Explore result category pill, places the retained three-dot menu beside the title and reduces top spacing. Bakery-specific copy wins over secondary vegetarian/café types; the 24-hour subheading requires verified opening periods for the selected day. Tests passed 578/578 with Node 22.23.2/npm 10.9.3, alongside typecheck, lint, Expo Doctor 21/21 and iOS/Android/web exports. No provider function, migration, credential or deployment changed. Physical iPhone/Android acceptance remains **NOT TESTED**.

`MVP-1.3.0` implementation `d379bbcb668bec55a958e01f228ebf3278ac7003` preserves the published approximately 1 km Explore viewport and selected live-finalist identity path while adding three initial approved Adelaide/SA official web sources, one bounded verified structured-event acquisition, authenticated commercial weather and deterministic solar-light Result Controls. Raw leads remain non-candidates; rain, severe weather and unsafe darkness fail closed for exposed outdoor activities unless the matching retained authoritative shelter or lighting evidence applies. Publication validation under Node 22.23.0/npm 10.9.3 passed a clean install, typecheck, warning-free lint, 564/564 complete tests, Expo Doctor 21/21, iOS export at 1,547 modules/62 files and Android export at 1,673 modules/66 files. Exact temporary export output was removed and no native project was generated. No function was deployed, no secret changed and no migration was applied. Physical devices, live provider/deployment parity and the separate production-readiness gates remain unverified.

The branch also includes the earlier classified-discovery implementation `6c0b47e08f06a82ffc7e76153e25bfc36c2caee6` in `MVP-1.4.0`. It broadens the same one-request/eight-lead/three-inspection web boundary to any verified coarse locality, classifies every safe page as authoritative/corroborated/discovery-only/signal-only, requires two independent approved corroborated sources when no authoritative source verifies the event, and keeps discovery-only/signal-only pages non-factual and non-recommendable. Existing completed-plan identities drive central novelty exclusion with one bounded deterministic revisit exception. This code has not been deployed, migrated, physically accepted or approved for production.

## Product purpose

SponSays reduces decision fatigue. A user gives a little context and receives one realistic real-world recommendation. It is not a directory, marketplace, social feed, map clone or infinite swipe product.

SponSays is a global platform physically validated first in Adelaide. Adelaide is the first physical-test market, not a production fallback or architectural default. Adelaide mocks are automated-test fixtures only.

**MORE INTELLIGENCE UNDERNEATH. FEWER DECISIONS ABOVE.**

## Implemented architecture

- Expo SDK 58 / React Native 0.88 / React 19.3 / TypeScript 6 / Expo Router 58; Node 22 and npm 10.9.3 are the CI/install baseline.
- Local guest entry. Supabase anonymous or email authentication is required for live requests and private RLS-backed persistence.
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

Scan the Expo Go LAN QR on the same Wi-Fi network. Check guest launch, local filters, the current-location map and optional sign-in under Me. Verify clean failure when live access is unavailable. Verify guest access, request cancellation, account separation and sign-out on both devices. On iPhone, test the Apple city lookup after Google fails. After billing is active, recheck Google city, place, nearby and timezone responses.

```bash
cd /Users/mingvivana/.codex/worktrees/sdk58-expo-go/SponSays && node --env-file=/Users/mingvivana/Documents/SponSays/.env ./node_modules/.bin/expo start --go --lan --clear --port 8083
```

`MVP-1.4.0` implementation `daf670b` passed 571/571 tests and the automated checks recorded above. Physical iPhone and Android acceptance remain **NOT TESTED**; no manual row or overall physical pass may be inferred from automation.

Run one bounded authenticated live-build acceptance on a physical iPhone against the exact clean, remote-equal tagged branch. Verify sign-in lands on search-first Explore, the filter sheet passes selected location/date/time/age into exactly one recommendation, and **Show me another** / **View Experience** work. Open Around Me separately; verify the current-location map starts at approximately 1 km, explicit moved-area refresh works, only eligible live pins appear, selection remains blue-to-coral without size change, and the compact preview stays below the centered pin. Check Picks as a chosen-activity list and Saved beneath Me as completed experiences. Then test action-to-Planned, completion, directions and recovery. Physical Android, deployment/source parity, migrations, privacy/security, Google compliance, route authority, monitoring and release remain separate gates; do not deploy or change secrets during diagnosis.
