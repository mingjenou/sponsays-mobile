# SponSays build state

This is the compact repository-readable engineering snapshot. Run `npm run context:report` before trusting any recorded SHA because Git may have advanced after this document was written.

## Repository identity

- Repository: `mingjenou/sponsays-mobile`
- Visibility: **PRIVATE**
- Current scoped MVP pilot: `codex/ai-web-pilot`
- Guest testing baseline: `codex/guest-testing`
- Current founder-reviewable pilot version: `MVP-1.9.0` (`sponsays-mvp-v1.9.0`), based on `sponsays-mvp-v1.8.1` at `d55c73564dd1f9ebe682c16136000e7438ced4b4`
- AI web pilot implementation: `de994194ec5acd1db9a495017949269f5a06970a`. The live extractor is unavailable pending approval. See `docs/architecture.md` for the evidence and usage contract.
- Guest testing implementation `a6d593a3b3ffc03dcf84af83eab39fcc1c703ace` from immutable SDK 58 publication `bc4884e07d4fc7aeb44dbb77c3053ae7a2c2cae7`
- Expo SDK 58 implementation commit: `5b6e032d0bdaba3b75b31ea8f7362f7fb7c5c97e` (`chore: upgrade SponSays to Expo SDK 58`), based on immutable `MVP-1.6.0` publication `0895589f33a9340447e377d1a6b1f30adc8e544d`
- Exact controlled-rebuild baseline: `codex/live-build-soft-coral` at `d04f9a10f42beb18ece996e7c2c292f8d4f6f2c7`
- Controlled-rebuild implementation commit: `0d0e8a9bb73a3fea7f6d2132e932d956a5c7d3c1` (`feat: rebuild canonical live product shell`)
- Map-first home implementation commit: `577d01b9759a4f2c03f9a7f3696ee50a1a8beb8b` (`feat: make live map the product home`)
- Map-first authenticated-entry correction: `a0b0fb1f4d713f861f5e5c3dcac2b7d26f4fab3f` (`fix: route authenticated entry to Explore`)
- Map-reference visual correction: `d83c7e9045254d552522bdddc7c97446024a2ebc` (`fix: align Explore with map reference`)
- Picks-list and moved-map refresh implementation: `43fda6ee3675ca741785e5b17e312b1cd101cd16` (`feat: make Picks a chosen activity list`)
- White-on-coral action implementation: `c39312a85b0bfb9c1bf965bcf038e723acd62f0c` (`style: use white text on coral actions`)
- Explore-to-result launch correction: `fb7fe204a78fd30c82eef1fb9183fdfa0d8f81f7` (`fix: launch recommendation from Explore`)
- Exact-coral action restoration: `3680ea13fd3ec435d58c5cf4fd42fc24116479fa` (`fix: restore exact coral action color`)
- Simplified-reference basemap implementation: `58ac3876d25dcd6b1ffe8b9ac1e3f52a1ae9a4e2` (`style: simplify Explore basemap`)
- Current-location-first map implementation: `6c2c75def228d0ec9498ff830843927bcc2df254` (`fix: initialize Explore at current location`)
- White solid-button text implementation: `5a1e2e239bf7308960fda82c4d3cc02524002a53` (`style: use white text on solid buttons`)
- Reference recommendation-action implementation: `0fc73c7d3399a986edfd586ffac6c73a024ba181` (`style: align recommendation reveal actions`)
- Selected-pin centering implementation: `8e5e004929f31a999f19b85e9be6ca2cde252a1d` (`fix: center selected map pins`)
- Simplified Picks implementation: `69652137afec9490ffb93aabd03998603a790d2e` (`style: simplify Picks empty state`)
- Current-location 3 km view implementation: `95d40b5b69ca73004ecf4fd035c9e2742388abae` (`fix: tighten current-location map view`)
- Custom dollar-budget wheel implementation: `ba40106d086f3e25bec96c8b433fde3c991caffb` (`feat: add custom dollar budget wheel`)
- Over-map recommendation reveal implementation: `b8557ec9946c821706167d48057eefbb3ba7c207` (`feat: reveal recommendation over explore map`)
- Static selected-pin implementation: `d566f33d7810a61b033f583a755e2eedc78a074e` (`fix: keep selected map pins static`)
- Current-location 2 km reload implementation: `5f4c4021031627326c3bef9e843c1d2dcd0b42b4` (`fix: reload current location at two kilometres`)
- Modern static-pin restoration: `1c279fdf37e043e038cdac0b9c49f3b818952881` (`fix: restore modern map pins`)
- Age-filter implementation: `1579a92019b820c5e7f814368fc9a80970ab442c` (`feat: add age discovery filter`)
- Neutral filter-default correction: `929541877275c24eb331bd2bdcb4c2927cbfbd8f` (`fix: lead filters with neutral defaults`)
- Static modern-pin correction: `7dae7cfaf126dcc4b205a51ae079567f838bd1f2` (`fix: keep native map pins visually static`)
- Compact selected-preview correction: `fefd58dd25c3fa859e72a65c48ecf9f406bcf95a` (`fix: compact selected pin preview`)
- Numerical Age-label correction: `141bcf2b82f775e1c12f18e390aef2a205caede0` (`style: label age filters numerically`)
- Unified 1 km current-location viewport: `d2333f0957d6794ac1ac7a38df696cf17ede5b56` (`fix: tighten current location to one kilometre`)
- Selected live-map finalist validation: `05aebdfe6f18ba9edde346465f7f33605d53f93c` (`fix: validate selected live map finalists`)
- Approved web and environmental-safety implementation: `d379bbcb668bec55a958e01f228ebf3278ac7003` (`feat: add approved web and environmental safety`)
- Search-first Explore and separate Around Me implementation: `daf670b` (`feat: separate Explore discovery from Around Me map`)
- Search-first Explore visual implementation: `b075997d5bbadd2160eee5d6535aa1a7afe0d3ab` (`style: align Explore with search-first reference`)
- Explore lower-card wording correction: `07f9a86517792bf7e17ed63b6d9c7e6ee3578279` (`style: move Explore location message into info card`)
- Explore result-copy and approved-site description implementation: `d3050b7a94a9be56ba3899da13df1a74a67aaa2a` (`feat: refine Explore result copy and approved site descriptions`)
- Compact result-card and bakery-copy correction: `bbaf844c2a85a20780ef91a943e42583c3a5d74c` (`fix: compact result card and prioritize bakery copy`)
- Broad classified-discovery implementation included by `MVP-1.4.0`: `6c0b47e08f06a82ffc7e76153e25bfc36c2caee6` (`feat: broaden classified activity discovery`), based on published `MVP-1.3.0` evidence SHA `b197cf26456ebdeb16a96cfd75ed67bb570b5b26`; functions are not deployed, migrations were not applied and release approval remains open
- Live-only consolidation base: clean, remote-equal `dc873fb6dbf43fe03dcf22fb3153efb51fa6c158`
- Live-only implementation commit: `38109d7659ed2de5734f3e3fd92bd5e68cacac87` (`feat: make SDK 57 MVP live-only`)
- Option 1 palette implementation commit: `2b2400602c3846370d0f93ce9ff45bdf5178f725` (`style: restore Option 1 brand palette`)
- Map/filter/shared-supply implementation commit: `99026e5bdd2581471945fda430181b7de7471abf` (`fix: restore live map and shared discovery supply`)
- Guest entry allows local Explore, filters and the current-location map. Every live search and private record requires Supabase authentication.
- Historical candidate: `codex/sdk57-mvp-candidate` at published evidence SHA `47f83afa013c2b74375dbcb350e76f01283d3ba1`; frozen as recovery evidence
- Earlier reviewed base: `c5e75bd60c19164dbe8800e8d6c115eb2dd203df` (PR #15 head at candidate creation)
- Current state: automated checks pass for event-focused open-ended web evidence and the search-first Explore / separate Around Me shell; authenticated physical iPhone/Android and deployment parity remain open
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

SponSays is a **global platform physically validated first in Adelaide**. Adelaide is the first physical validation market, not a runtime fallback, architectural home market or default result pool. Adelaide mock data is retained only as deterministic test input.

**MORE INTELLIGENCE UNDERNEATH. FEWER DECISIONS ABOVE.** The normal user lands on search-first Explore, supplies minimal optional context and receives one recommendation from SponSays. The separate Around Me tab retains live pins; the recommendation output remains one result rather than a directory.

## Implemented systems

- Expo SDK 58.0.19, React Native 0.88, React 19.3, TypeScript 6 and Expo Router 58 with the shared decision-first Option 1 visual system; dependency and lockfile generation use npm 10.9.3.
- Required Supabase email authentication, private profiles/preferences and signed-in persistence with RLS-protected user data.
- Google Places Text and Nearby discovery through authenticated server boundaries; credentials never enter the mobile client.
- Ticketmaster scheduled-event discovery normalized into the shared candidate pipeline.
- Resolved destination identity, coordinates, structured country/region/locality and IANA timezone; destination-local NOW/FUTURE semantics.
- One immutable `DiscoveryContext` across providers, cache identity, eligibility, selection, persistence and result actions.
- Around Me current-device lifecycle with explicit material-viewport refresh and capped stable native pins from authenticated live providers.
- Blank Surprise multi-source acquisition, session reuse, exact-venue exclusions, balanced decision lanes and controlled stochastic selection.
- Central hard eligibility, future opening-hours validation, event timing, temporal suitability, overnight/outdoor invariants and final recommendation validation.
- Multi-source `ActivityCandidate`, provider registry, source evidence, entity resolution, field authority and temporal consistency foundations.
- Search Intelligence planning, bounded budgets/recovery and a server-only Brave Search gateway using coarse locality only.
- Bounded web evidence inspection and schema.org Event extraction foundation. The unpublished `6c0b47e` successor broadens one coarse-locality-grounded search globally while keeping the eight-lead/three-inspection caps: every accepted page becomes a non-recommendable four-tier `ActivityCandidate`; only authoritative or independently corroborated approved structured evidence may project into the canonical result path.
- Server-side commercial weather and deterministic solar-light suitability in `MVP-1.3.0`. Result Controls and selected-finalist validation fail closed for exposed outdoor activities in rain, severe weather, unsafe darkness or missing evidence unless structured authoritative lighting/shelter evidence applies.
- Route/arrival feasibility foundation through a bounded server adapter; no user-authoritative travel mode is currently selected, so route hard exclusion remains constrained.
- Central Result Controls plus reporting, personal blocks and moderation suppression.
- Global location validation harness, platform market/language/unit/budget seams and vendor-neutral portability boundaries.
- Low-friction filters: one-tap presets, one focused custom editor, removable category-owned pills, exact duration/party, a $10-step custom budget wheel and numerical `0–12`, `13–17`, `18+` Age choices after Who. Optional rows lead with and initially select their neutral choice: `Flexible` for Available For/Budget and `Any` for Who/Age.
- Planned, calendar/reminder, Memories, favourites, feedback, Read More and Show Location flows.
- Request-generation cancellation across rapid retries and authentication changes; authenticated persistence is ordered session → shown → rejection/acceptance and remains non-blocking to reveal.
- One immutable decision instant across provider context, eligibility, selection and finalist validation. The chosen live `ActivityCandidate` retains its pre-validation identity; only that finalist crosses the PR #15 validation boundary, with no extra provider call or silent substitution.
- Completed `planned_experiences` exact provider identities are hard-excluded by central eligibility from `6c0b47e`, included since `MVP-1.4.0`. One deterministic identity may become revisit-eligible on approximately one in ten user/locality/date contexts, but it must still pass every availability, environmental, Result Controls, Decision Policy and finalist gate.
- Around Me retries physical location without discarding retained pins and commits acceptance locally before optional account persistence.
- Without configuration the local shell remains usable. Live services stay unavailable and no mock results are shown. Around Me distinguishes a healthy zero-result area from a provider failure instead of leaving a blank unexplained map.

## MVP-1.8.1 — Live guest events — 2026-12-29 Adelaide

Implementation `0be575beb8e77449c436b05c58d01f16942c267e` sends whole-second timestamps only to the event provider. The decision clock retains full precision. When Google city lookup fails, iOS offers an explicit Apple lookup. Selection requires coordinates, city, country and timezone followed by a tap on the displayed city.

Supabase was already healthy. Anonymous sign-ins were enabled on the development project. Email confirmation, JWT verification and RLS remain in place. Guest smoke tests with test coordinates at 18:00 local time on 29 December found five Sydney events and twenty London events. Both searches passed selected-finalist validation. Adelaide had no eligible result for the current window. Web searches returned leads but no verified event. Google Places and Time Zone requests were denied. The linked Google Cloud billing account is closed. Weather returned 404 and exposed outdoor results still require safety evidence.

599/599 tests, typecheck, lint and both mobile exports passed. Metro served the updated iOS bundle and SDK 58 Expo Go QR on port 8083. Physical iPhone and Android **NOT TESTED**. No function deployments, migrations, billing changes or production approval.

## MVP-1.8.0 — Guest testing — 2026-12-29 Adelaide

Implementation `a6d593a3b3ffc03dcf84af83eab39fcc1c703ace` starts Explore without an email prompt. Me offers optional sign-in. The first live action requests an isolated Supabase anonymous session when needed. Switching to a personal account ends access to guest picks and plans. No user data is merged. The live provider, finalist and RLS boundaries are unchanged.

Node 22.23.2 and npm 10.9.3 passed 595/595 tests and typecheck. Host lint and iOS and Android exports passed. Metro printed the Expo Go QR on LAN port 8082 and served the SDK 58 manifest and iOS guest bundle with HTTP 200. Expo Doctor passed 19/20 checks and flagged 17 outdated packages on the unchanged SDK 58 baseline.

The configured Supabase project reported INACTIVE. Email sign-in, anonymous sessions and live discovery remain unverified and blocked. Physical iPhone and Android acceptance remain **NOT TESTED**. No backend configuration, deployment, migration, merge or release approval occurred.

## MVP-1.7.0 — Expo SDK 58 / Expo Go compatibility — 2026-10-27 Adelaide

- Implementation `5b6e032d0bdaba3b75b31ea8f7362f7fb7c5c97e` upgrades the exact immutable `MVP-1.6.0` product to Expo SDK 58.0.19, React Native 0.88, React/React DOM 19.3 and the SDK 58-compatible Expo/native package set. Router tab startup, React Native scroll refs and AppState typing were migrated without changing their behavior; calendar integration uses Expo Calendar's explicit supported legacy entrypoint so the existing calendar contract remains intact.
- Node 22.23.2/npm 10.9.3 passed a clean `npm ci`, Expo dependency alignment, typecheck, warning-free direct ESLint and **589/589** tests. Host `npm run lint` passed; Expo Doctor passed **20/20**; credential-free iOS export bundled 1,598 modules/62 files and Android export bundled 1,593 modules/65 files. The SDK 58 Expo tunnel reached a QR-ready Expo Go URL while authenticated to Expo. Production dependency audit reports three high-severity transitive advisories; no force audit fix was applied.
- The approximately 1 km Around Me viewport, selected-finalist validation, one-result discovery, source policy, weather/daylight controls, authentication/RLS and existing migrations are unchanged. No function, migration, secret or deployment changed. Physical iPhone and Android acceptance are **NOT TESTED**, and automated/export/QR evidence does not establish production readiness.

## MVP-1.6.0 — event-focused bounded web discovery — 2026-09-23 Adelaide

- Implementation `593c085e749b8f60c7529f89d8a41460a13a7e81` sends the single blank/open-ended web-evidence search toward dated official events while Places/Nearby retain enduring-venue supply. Specific typed searches keep their own intent. Up to eight safe search leads remain classified; only approved locality-matching domains are eligible for the three-page structured-event inspection, with first-page source diversity. A registered Adelaide page cannot verify an event for London or another out-of-market request.
- Existing schema.org extraction, provenance, entity/temporal checks, Result Controls, Decision Policy, one-result output and selected-finalist validation remain mandatory. Sydney, Melbourne and Tokyo listing sites reviewed in `docs/source-and-environmental-policy.md` remain discovery-only pending source-use approval. No unrestricted crawl, auth/RLS change, client credential, migration or deployment occurred.
- Node 22.23.2 passed **589/589** tests, typecheck and warning-free direct ESLint; host lint, Expo Doctor **21/21**, and iOS/Android exports passed. Deno CLI was unavailable for a separate function check. This is local source/export evidence only. The development backend still runs an older `discover-web` without structured inspection, so this version does **not** establish live web-event results; authenticated provider parity and physical iPhone/Android acceptance remain open.

## MVP-1.5.3 — future destination finalist opening correction — 2026-09-23 Adelaide

- Implementation `d78c547093260bbb9b43e277ecf751f094146505` corrects the selected-finalist check for future place searches. Central eligibility already accepted a place using verified hours at the requested destination-local time, but final validation could reject it solely because Google's `openNow` was false at the present instant. The finalist now independently rechecks those retained hours at the immutable requested time. Future closed or unknown hours still fail closed; NOW, source, environmental, Result Controls and identity gates remain unchanged.
- A fixed Sydney 24 September 2026, 3:00 pm `Australia/Sydney` regression covers a presently closed venue verified open then, plus future closed/unknown and NOW-closed rejection. Node 22.23.2 passed **587/587** tests, typecheck and warning-free direct ESLint; host lint, Expo Doctor **21/21**, and credential-free iOS/Android exports passed. This is local evidence, not an authenticated live Sydney pass or a physical-device pass.
- Read-only development-backend inventory confirmed deployed Places, Nearby and Events, but no deployed `discover-weather` and an older `discover-web`. No function, secret or migration was changed. Broader global source parity and physical iPhone/Android acceptance remain open; this code fix does not establish that a live Sydney result will appear for every request.

## MVP-1.5.2 — changed-city and future-time result recovery — 2026-09-23 Adelaide

- Implementation `f6fa34ab831a92b2b418b1bcf4fd914cb244a250` makes typed searches pass only the centrally Result-Controlled eligible pool into one-result selection. This closes the path where an excluded outdoor, suppressed or otherwise unverified candidate could be selected and then fail the finalist gate despite another valid candidate in the selected city/time pool. The prior edition's raw-pool handoff is not restored because it bypassed the newer safety controls.
- The date/time wheel now commits gentle drags without momentum while preserving its momentum-end behavior. A combined destination/future-time test confirms selected city coordinates, IANA timezone and local instant reach Places, Nearby and event provider requests; a rainy future-city regression confirms the safe indoor candidate remains selectable. No eligibility rule, source authority, 1 km map viewport, authentication/RLS, provider function, migration or credential changed.
- Node 22.23.2 passed **586/586** tests, typecheck and warning-free direct ESLint; host lint, Expo Doctor **21/21** and iOS/Android exports passed. Physical iPhone/Android gesture and result acceptance are **NOT TESTED**. Live deployed-provider parity and the user's specific failing city/time remain unverified; production-readiness gates remain open.

## MVP-1.5.1 — blank input uses open-ended evidence sourcing — 2026-09-22 Adelaide

- Implementation `dc61edc8baacd3ef8d014f589f9cdab7f54ace87` gives a blank Explore/SponSays request the same internal “What is there to do?” approved-web search plan as the explicit question. The user query remains blank in `DiscoveryContext`, preserving spontaneous candidate sampling and original blank-query diagnostics. The existing broad Nearby, Ticketmaster events and classified web candidates continue into one bounded in-memory pool, not a new persistent database or result list.
- Selected current/destination location, explicit filters and local time, authenticated server boundary, source authority, environmental Result Controls, completed-history novelty, replacement limits and selected-finalist validation are unchanged. No provider function, dependency, credential, authentication/RLS, migration or map viewport changed.
- Node 22.23.2/npm 10.9.3 passed **583/583** tests and typecheck. Direct ESLint under Node 22, host `npm run lint`, Expo Doctor **21/21** and iOS/Android exports passed. Physical iPhone/Android are **NOT TESTED**; deployed `discover-web`/`discover-weather` parity and authenticated provider smoke remain `LIVE_TEST_BLOCKED`.

## MVP-1.5.0 — bounded open-ended discovery routing — 2026-09-22 Adelaide

- Implementation `b721bce259c5c037ab1fac9ef6ad0031a9fe0e33` recognizes only standalone generic questions such as “What is there to do?” and routes them through the existing Surprise broad-nearby, events and classified approved-web supply. It retains the original entered query for web planning, cache, diagnostics and intent, while broad providers receive provider-only intent. Specific typed queries and blank Surprise retain their prior paths.
- Existing current/selected-destination identity, explicit local time and filters, one immutable decision instant, completed-history policy, Result Controls, weather/daylight gates, one-result selection, replacement limits and finalist validation remain authoritative. No provider function, migration, dependency, credential, authentication/RLS or map viewport changed.
- Node 22.23.2/npm 10.9.3 passed **581/581** tests and typecheck. Direct ESLint under Node 22, Expo Doctor **21/21**, and iOS/Android exports passed. The Expo lint wrapper returned npm `EUSAGE` under Node 22/npm 10, while direct ESLint and the host `npm run lint` passed. The browser-preview candidate was removed before this work and archived outside the repository; it is not part of the build.
- `LIVE_TEST_BLOCKED`: deployed `discover-web`/`discover-weather` hashes, authenticated provider parity and required server configuration have not been verified; prior repository evidence says those function updates were not deployed. Physical iPhone and Android are **NOT TESTED**. Production-readiness gates remain open in `docs/production-readiness-gates.md`.

## MVP-1.4.4 — compact result card and verified bakery copy — 2026-09-22 Adelaide

- Implementation `bbaf844c2a85a20780ef91a943e42583c3a5d74c` removes the blue category pill and its reserved row. The three-dot report/block menu sits beside the title, with less top spacing in the result surface. Image, source attribution, one-result actions and moderation controls remain.
- Merged Google bakery/café/restaurant types now produce bakery-specific subheading and description. “24-hour bakery” appears only when verified opening periods cover the selected local day; missing hours or a special-day closure use plain bakery wording. This is result presentation only, not a change to opening eligibility or provider facts.
- Node 22.23.2/npm 10.9.3 passed **578/578** tests, typecheck and lint; Expo Doctor passed **21/21**, and iOS/Android/web exports completed. No dependency, credential, authentication/RLS, provider function, migration or deployment changed. Physical iPhone/Android appearance and live behavior remain **NOT TESTED**.

## MVP-1.4.3 — Explore result copy and approved-site descriptions — 2026-09-22 Adelaide

- Implementation `d3050b7a94a9be56ba3899da13df1a74a67aaa2a` keeps only “SponSays is deciding…” during loading, shows a white label on an accessible dark-blue result category pill, changes the result introduction to “SPONSAYS…”, and removes “This is the one” plus the caption beneath “Show me another”.
- Approved authoritative structured event/tourism pages may supply a bounded schema.org Event description for the selected result's subheading and preview, with existing source link/provenance. Unapproved pages and ordinary business About pages are not scraped; generic copy remains the fallback. Descriptive prose never establishes availability, lighting, shelter, weather or safety. The updated `discover-web` function is **not deployed**; live source coverage and legal reuse approval remain separate gates.
- Node 22.23.2/npm 10.9.3 passed **578/578** tests, typecheck and lint; Deno checked `discover-web`; Expo Doctor passed **21/21**; iOS, Android and web exports completed. No dependencies, credentials, authentication/RLS, migration or deployment changed. Physical iPhone/Android acceptance remains **NOT TESTED**.

## MVP-1.4.2 — Explore lower-card wording — 2026-09-22 Adelaide

- Implementation `07f9a86517792bf7e17ed63b6d9c7e6ee3578279` keeps only “One recommendation. That’s the point.” below SponSays. The pale-blue card now reads “Real places when live discovery is configured” and “Location is requested only when you SponSay” for current location, matching the supplied image. A selected destination instead remains visible there as “Planning in …”.
- At the implementation SHA, Node 22.23.2/npm 10.9.3 passed **571/571** tests and direct ESLint; typecheck and host `npm run lint` passed; Expo Doctor passed **21/21** and iOS, Android and web exports completed. Physical visual acceptance remains **NOT TESTED**.
- This is an idle-screen copy placement change only. No provider, authentication, RLS, credential, dependency, migration, Edge Function or deployment changed; production-readiness gates remain open.

## MVP-1.4.1 — Explore reference layout — 2026-09-22 Adelaide

- Implementation `b075997d5bbadd2160eee5d6535aa1a7afe0d3ab` removes the header location bubble and moves its dynamic message below the SponSays action. The reference question, supporting line, rounded search/filter controls, below-action note and pale-blue information card restore the requested idle-screen hierarchy.
- Search, filters, one-result decision, authenticated provider calls, Around Me map, 1 km viewport and finalist validation are unchanged. No dependency, credential, schema, migration, Edge Function or deployment changed.
- Node 22.23.2/npm 10.9.3 checks passed **571/571** tests, typecheck and direct ESLint. Expo Doctor passed **21/21**; iOS, Android and web export succeeded. Physical device visual acceptance is **NOT TESTED** and production-readiness gates remain open.

## MVP-1.4.0 — search-first Explore and separate Around Me — 2026-09-22 Adelaide

- Implementation `daf670b` makes Explore the authenticated search/filter/SponSays landing tab. Around Me retains the live map, approximately 1 km current-location viewport, explicit moved-area refresh, stable native pins and selected-finalist validation. Picks replaces Saved in tabs; the existing completed-experience Saved view is linked from Me.
- The version also includes prior `6c0b47e` broad classified-discovery and completed-history novelty code already on this branch. Its server functions remain undeployed and no database migration was applied.
- At the implementation SHA, Node 22.23.2/npm 10.9.3 passed **571/571** tests, typecheck and direct ESLint. Expo Doctor passed **21/21**; iOS, Android and web exports succeeded. `npm run lint` passed on the host runtime, while Expo lint's wrapper returned npm `EUSAGE` under the Node 22/npm 10 runner; direct ESLint under that same runtime passed.
- No provider credential, authentication/RLS, Edge Function, migration or deployment changed in this navigation implementation. Physical iPhone/Android acceptance, live-provider parity and release approval remain **NOT TESTED**.

## MVP-1.3.0 — approved web and environmental safety — 2026-09-20 Adelaide

- Exact implementation: `d379bbcb668bec55a958e01f228ebf3278ac7003`, based on clean, fetched, remote-equal `MVP-1.2.6` publication `a1667b4b9853286c55cc226e1cd60c8e24e0297f`.
- Adds three initial Adelaide/SA official domains to a client/server parity-checked allowlist. One QUICK acquisition may inspect at most three approved pages and only verified schema.org events can enter the canonical candidate pipeline.
- Adds authenticated `discover-weather` source for an approved commercial Open-Meteo customer account. No public/free endpoint or client credential is supported.
- Result Controls and selected-finalist validation hard-exclude exposed outdoor candidates in rain, snow, severe weather or darkness and pause them when weather/light evidence is unknown. Only retained official structured lighting/shelter evidence can apply the matching exception.
- Preserves the published approximately 1 km Explore viewport, native pin identity/geometry, one-result output, authentication/RLS and existing migration set.
- Publication validation under Node 22.23.0/npm 10.9.3: clean install added 832 packages and audited 833 with 14 moderate transitive advisories unchanged; typecheck and warning-free lint passed; complete suite passed **564/564**; Expo Doctor passed **21/21**; credential-free iOS export bundled 1,547 modules/62 files and Android bundled 1,673 modules/66 files. Deno CLI was unavailable for a separate function typecheck; shared parsers/contracts and source boundaries are covered by Node regressions.
- No function was deployed, no secret changed and no migration was applied. Physical devices, live provider/deployment parity, privacy/security, Google compliance, route authority, monitoring and founder release approval remain open in `docs/production-readiness-gates.md`.

## Unpublished successor — broad classified discovery and completed-history novelty — 2026-09-20 Adelaide

- Exact implementation: `6c0b47e08f06a82ffc7e76153e25bfc36c2caee6`, based on clean, fetched, remote-equal published `MVP-1.3.0` evidence SHA `b197cf26456ebdeb16a96cfd75ed67bb570b5b26`.
- `discover-web` retains authenticated provider-selected URLs, one request, at most eight leads, at most three inspections, HTTPS/SSRF/DNS/redirect/time/size caps and no pagination or crawl. It no longer limits discovery to registered Adelaide domains.
- Every accepted search page becomes a non-recommendable `ActivityCandidate` classified `AUTHORITATIVE`, `CORROBORATED`, `DISCOVERY_ONLY` or `SIGNAL_ONLY`. Discovery-only and signal-only pages cannot establish event facts. One corroborated source is insufficient; two independent matching approved sources may verify a resolved event.
- Completed exact provider identities from the existing authenticated/RLS-scoped `planned_experiences` table are excluded centrally. At most one deterministic identity is revisit-eligible on approximately one in ten user/locality/date contexts; no other hard constraint is relaxed.
- Preserves the published approximately 1 km viewport, one-result contract, live-discovery finalist correction, environmental hard exclusions, authentication/RLS and existing migration set.
- Local validation under Node 22.23.0/npm 10.9.3: typecheck and warning-free lint passed; complete suite passed **571/571** with 0 failed, cancelled, skipped or todo; Expo Doctor passed **21/21**; credential-free iOS export bundled 1,549 modules/62 files and Android bundled 1,675 modules/66 files. Temporary export output was moved to Trash and no native project was generated. No function was deployed, no secret changed, no migration was applied, and no version/tag was created.

## MVP-1.2.6 — selected live-map finalist validation — 2026-09-20 Adelaide

- Exact implementation: `05aebdfe6f18ba9edde346465f7f33605d53f93c`, based on fetched, remote-equal `MVP-1.2.5` publication `beda6774b806963421db05fddddeb451734d018f` and the explicitly authorized four-file correction inventory.
- Around Me now retains canonical `ActivityCandidate` evidence from the same bounded provider response, captures one immutable decision instant for discovery context, eligibility and freshness, and sends visible supply through central Result Controls before rendering pins.
- **I’M IN** binds the selected map record to its retained canonical identity snapshot and validates only that finalist through the existing final-validation boundary. It makes no additional provider request, never substitutes another candidate and fails closed on missing, changed or invalid evidence; stale authentication, load or selection results are ignored.
- The published approximately 1 km startup/current-location viewport, explicit moved-map refresh, native pin identity/geometry, authenticated live-only operation and one-result recommendation contract remain unchanged.
- Node 22.23.2/npm 10.9.3 validation: focused map/global/Result Controls/finalist regressions passed **74/74**; a clean install added 832 packages and audited 833 with the existing 14 moderate transitive advisories unchanged; typecheck passed; lint passed without warnings; the complete suite passed **554/554** with 0 failed, cancelled, skipped or todo; Expo Doctor passed **21/21**.
- Credential-free export smoke passed: iOS bundled 1,528 modules and produced 62 files; Android bundled 1,654 modules and produced 66 files. Exact temporary output was removed and no `ios/` or `android/` directory was generated.
- No dependency, credential, Supabase, Edge Function, migration, deployment, Pull Request, merge or release-approval state changed.
- Physical iPhone and Android selected-finalist acceptance are **NOT TESTED** for `MVP-1.2.6`; live provider/deployment parity remains a separate gate.

## MVP-1.2.5 — unified 1 km current-location viewport — 2026-09-19 Adelaide

- Exact implementation: `d2333f0957d6794ac1ac7a38df696cf17ede5b56`, based on clean, fetched, remote-equal `MVP-1.2.4` publication `334b4a34d972e083f93e4df4f49dcf930a64266f`.
- Explore startup and the explicit Current Location control now both use the same latitude-adjusted approximately 1 km-radius viewport. Startup no longer uses the wider fixed `0.08 × 0.08` region, and Current Location no longer uses the previous 2 km radius.
- The current-device coordinate remains authoritative. The matching viewport provider request is bounded to 1,000 metres; manual movement still requires explicit area refresh, while selected-pin centering retains the active zoom without another provider request.
- Native pin artwork/geometry, blue-to-coral selection, basemap styling, provider sources/authentication, candidate normalization, recommendation, persistence and recovery behavior remain unchanged.
- Node 22.23.2/npm 10.9.3 validation: focused map/controller/home regressions passed **38/38**; a clean install added 832 packages and audited 833 with the existing 14 moderate transitive advisories unchanged; typecheck passed; lint passed without warnings; the complete suite passed **552/552** with 0 failed, cancelled, skipped or todo; Expo Doctor passed **21/21**.
- Credential-free export smoke passed: iOS bundled 1,528 modules and produced 62 files; Android bundled 1,654 modules and produced 66 files. Exact temporary output was removed and no `ios/` or `android/` directory was generated.
- No dependency, credential, Supabase, Edge Function, migration, deployment, Pull Request, merge or release state changed.
- Physical iPhone and Android 1 km viewport acceptance are **NOT TESTED** for `MVP-1.2.5`.

## MVP-1.2.4 — numerical Age filter groups — 2026-09-19 Adelaide

- Exact implementation: `141bcf2b82f775e1c12f18e390aef2a205caede0`, based on clean, fetched, remote-equal `MVP-1.2.3` publication `0a4804f336dbfbb6346ff0be2f045535bd62f3d6`.
- The Age row and committed filter summaries now display **Any**, **0–12**, **13–17** and **18+** instead of broad Kids, Teens and Adults wording. Any remains first and selected by default.
- Existing internal cohort values, blank-query provider intent, candidate/cache identity and evidence-led eligibility remain unchanged. The two minor bands still exclude only provider-evidenced adult-oriented supply, while Any and 18+ retain otherwise-eligible candidates.
- Node 22.23.2/npm 10.9.3 validation: focused age/filter regressions passed **15/15**; a clean install added 832 packages and audited 833 with the existing 14 moderate transitive advisories unchanged; typecheck passed; lint passed without warnings; the complete suite passed **552/552** with 0 failed, cancelled, skipped or todo; Expo Doctor passed **21/21**.
- Credential-free export smoke passed: iOS bundled 1,528 modules and produced 62 files; Android bundled 1,654 modules and produced 66 files. Exact temporary output was removed and no `ios/` or `android/` directory was generated.
- No dependency, provider request, candidate contract, eligibility rule, map, pin, persistence, Supabase, Edge Function, credential, deployment, Pull Request, merge or release state changed.
- Physical iPhone and Android numerical Age-label acceptance are **NOT TESTED** for `MVP-1.2.4`.

## MVP-1.2.3 — compact selected-pin preview — 2026-09-19 Adelaide

- Exact implementation: `fefd58dd25c3fa859e72a65c48ecf9f406bcf95a`, based on clean, fetched, remote-equal `MVP-1.2.2` publication `b5e61b835ba2f62faeac2c33529ac3286d08f625`.
- Explore removes the selected preview's forced 232–264 px height, limits its description to one line and tightens only its title and vertical spacing. The content-sized card leaves deliberate map space between the centered pin and the preview while retaining source, directions, close and **I’M IN** actions.
- The native marker block, stable identity, exact coordinate, blue-to-coral colour-only selection, current viewport deltas and exact-coordinate centering remain unchanged. Provider supply, filters, map refresh, recommendation, persistence and basemap behavior are untouched.
- Node 22.23.2/npm 10.9.3 validation: focused map/pin regressions passed **49/49**; a clean install added 832 packages and audited 833 with the existing 14 moderate transitive advisories unchanged; typecheck passed; lint passed without warnings; the complete suite passed **552/552** with 0 failed, cancelled, skipped or todo; Expo Doctor passed **21/21**.
- Credential-free export smoke passed: iOS bundled 1,528 modules and produced 62 files; Android bundled 1,654 modules and produced 66 files. Exact temporary output was removed and no `ios/` or `android/` directory was generated.
- No dependency, pin artwork/geometry, map camera, provider, candidate, engine, persistence, Supabase, Edge Function, credential, deployment, Pull Request, merge or release state changed.
- Physical iPhone and Android selected-preview spacing acceptance are **NOT TESTED** for `MVP-1.2.3`.

## MVP-1.2.2 — static modern native pin selection — 2026-09-19 Adelaide

- Exact implementation: `7dae7cfaf126dcc4b205a51ae079567f838bd1f2`, based on clean, fetched, remote-equal `MVP-1.2.1` publication `b02c723a24dc08ae6559551b5b09bf15c6534482`.
- Explore retains the modern platform-native marker, stable candidate key, exact coordinate and existing native geometry. No legacy pin, custom image, asset, transform, scale, wrapper or selected-marker key was introduced.
- On iPhone, native annotation selection is suppressed before the app selection transition and again on the next rendered frame. The selected candidate changes only from Location Blue to Action Coral; choosing another candidate restores the previous pin to blue.
- Current-zoom centering, sourced preview, map refresh behavior, Android pins, provider supply and every discovery/decision/persistence boundary remain unchanged.
- Node 22.23.2/npm 10.9.3 validation: focused map/pin regressions passed **56/56**; a clean install added 832 packages and audited 833 with the existing 14 moderate transitive advisories unchanged; typecheck passed; lint passed without warnings; the complete suite passed **551/551** with 0 failed, cancelled, skipped or todo; Expo Doctor passed **21/21**.
- Credential-free export smoke passed: iOS bundled 1,528 modules and produced 62 files; Android bundled 1,654 modules and produced 66 files. Exact temporary output was removed and no `ios/` or `android/` directory was generated.
- No dependency, basemap, location, provider, candidate, engine, persistence, Supabase, Edge Function, credential, deployment, Pull Request, merge or release state changed.
- Physical iPhone and Android pin appearance, motion and selection acceptance are **NOT TESTED** for `MVP-1.2.2`.

## MVP-1.2.1 — neutral filter defaults first — 2026-09-19 Adelaide

- Exact implementation: `929541877275c24eb331bd2bdcb4c2927cbfbd8f`, based on clean, fetched, remote-equal `MVP-1.2.0` publication `5373402d972c8862b802d1234f0b51b4ad292d35`.
- Available For and Budget now place **Flexible** first and select it by default. Who adds **Any** as its first and default choice; Age remains **Any** first and selected by default.
- Removing a custom party count returns Who to **Any**, matching custom duration/budget removal returning their neutral defaults.
- Who = Any omits party size from the Google Places request instead of silently constraining discovery to two people. Explicit Who and custom-count choices retain their existing provider intent and cache identity.
- When remains **Now** and Where remains **Current location** because those rows require authoritative time/location context rather than an unconstrained option.
- Node 22.23.2/npm 10.9.3 validation: focused filter/discovery regressions passed **66/66**; typecheck passed; lint passed without warnings; the complete suite passed **551/551** with 0 failed, cancelled, skipped or todo; Expo Doctor passed **21/21**.
- Credential-free export smoke passed: iOS bundled 1,528 modules and produced 62 files; Android bundled 1,654 modules and produced 66 files. Exact temporary output was removed and no `ios/` or `android/` directory was generated.
- No dependency, map, pin, candidate eligibility, persistence, Supabase, Edge Function, credential, deployment, Pull Request, merge or release state changed.
- Physical iPhone and Android filter ordering/default acceptance are **NOT TESTED** for `MVP-1.2.1`.

## MVP-1.2.0 — age-aware discovery filter — 2026-09-19 Adelaide

- Exact implementation: `1579a92019b820c5e7f814368fc9a80970ab442c`, based on clean, fetched, remote-equal `MVP-1.1.15` publication `5cbf6043c2809db0bec2e41c7d1b728a482f0f25`.
- Filters adds **Age** directly after **Who** with **Any**, **Kids**, **Teens** and **Adults** choices; **Any** is the default and preserves the prior result universe.
- The committed age value participates in candidate-pool cache and recent-context identity. Blank Surprise provider intent favors the selected age without changing provider request counts or exposing new credentials.
- Kids and Teens hard-exclude only provider-classified adult-oriented place types and explicit `18+`, `21+` or adults-only event classifications. The filter never infers age restrictions from venue names or descriptions; Adults and Any retain otherwise-eligible supply.
- Age crosses the existing eligibility and Result Controls path before Decision Policy and finalist validation. No parallel candidate model, result list, numeric score, persistence schema or server contract was added.
- Node 22.23.2/npm 10.9.3 validation: focused age regressions passed **5/5**; typecheck passed; lint passed without warnings; the complete suite passed **551/551** with 0 failed, cancelled, skipped or todo; Expo Doctor passed **21/21**.
- Credential-free export smoke passed: iOS bundled 1,528 modules and produced 62 files; Android bundled 1,654 modules and produced 66 files. Exact temporary output was removed from the workspace and no `ios/` or `android/` directory was generated.
- No dependency, pin, map, persistence, Supabase, Edge Function, credential, deployment, Pull Request, merge or release state changed.
- Physical iPhone and Android Age-filter visual and live-result acceptance are **NOT TESTED** for `MVP-1.2.0`.

## MVP-1.1.15 — modern pin restoration without retained native selection — 2026-09-19 Adelaide

- Exact implementation: `1c279fdf37e043e038cdac0b9c49f3b818952881`, based on clean, fetched, remote-equal `MVP-1.1.14` publication `b5e52988dd15fd265be504a35a74e6fb6775c336`.
- Explore removes the `useLegacyPinView` override introduced in `MVP-1.1.13`, restoring the prior modern platform-native pin artwork instead of substituting MapKit's legacy pin.
- On iPhone only, the supported marker ref clears MapKit's native selected annotation as soon as selection is reported. SponSays continues to own the visible blue-to-coral state, stable geometry, exact coordinate, current-zoom centering and sourced preview. Android behavior is unchanged.
- No custom marker image, pin asset, transform, scale, animation, provider, candidate or map-style change was added.
- Node 22.23.0/npm 10.9.3 validation: focused map/provider regressions passed **40/40**; typecheck passed; lint passed without warnings; the complete suite passed **546/546** with 0 failed, cancelled, skipped or todo; Expo Doctor passed **21/21**.
- Credential-free export smoke passed: iOS bundled 1,527 modules and produced 62 files; Android bundled 1,653 modules and produced 66 files. Exact temporary output was removed from the workspace and no `ios/` or `android/` directory was generated.
- No engine, persistence, Supabase, Edge Function, credential, deployment, Pull Request, merge or release state changed.
- Physical iPhone and Android pin appearance and motion acceptance are **NOT TESTED** for `MVP-1.1.15`.

## MVP-1.1.14 — 2 km current-location reload — 2026-09-19 Adelaide

- Exact implementation: `5f4c4021031627326c3bef9e843c1d2dcd0b42b4`, based on clean, fetched, remote-equal `MVP-1.1.13` publication `345bfaaa792aea243f897b233ee3a8a0c6c92722`.
- Tapping Explore's current-location control now requests a fresh authoritative device coordinate, frames that coordinate at an approximately 2 km radius and reloads the eligible live place/event supply for that viewport.
- Initial map mounting retains its established viewport. Manual movement, explicit moved-area refresh, selected-pin centering, static pin geometry, blue-to-coral selection and authenticated provider boundaries remain unchanged.
- Location denial/acquisition and live-provider failures remain recoverable without substituting cached coordinates, mock candidates or Adelaide fallbacks.
- Node 22.23.0/npm 10.9.3 validation: focused map regressions passed **29/29**; typecheck passed; lint passed without warnings; the complete suite passed **546/546** with 0 failed, cancelled, skipped or todo; Expo Doctor passed **21/21**.
- Credential-free export smoke passed: iOS bundled 1,527 modules and produced 62 files; Android bundled 1,653 modules and produced 66 files. Exact temporary output was removed from the workspace and no `ios/` or `android/` directory was generated.
- No engine, candidate, persistence, Supabase, Edge Function, credential, deployment, Pull Request, merge or release state changed.
- Physical iPhone and Android location, zoom and live-reload acceptance are **NOT TESTED** for `MVP-1.1.14`.

## MVP-1.1.13 — static selected map pins — 2026-09-19 Adelaide

- Exact implementation: `d566f33d7810a61b033f583a755e2eedc78a074e`, based on clean, fetched, remote-equal `MVP-1.1.12` publication `0cf61656fdc9daa07d5ca99b71fe4c17b9e5e19f`.
- Explore's native marker now requests MapKit's static legacy pin view on iPhone, removing the newer native marker's selected-state enlargement/bounce. Android ignores this Apple-only marker option and retains its existing native pin behavior.
- Marker key, coordinate, count, accessibility label and press target remain stable. Selection still changes only from Location Blue to Action Coral and the map still recentres the selected coordinate at the existing zoom over 350 ms.
- No custom image, animated marker, transform, scale, tracking workaround or pin asset was introduced. Selection-driven camera settlement still avoids a false **Refresh this area** prompt.
- Node 22.23.0/npm 10.9.3 validation: focused map regressions passed **48/48**; typecheck passed; lint passed without warnings; the complete suite passed **546/546** with 0 failed, cancelled, skipped or todo; Expo Doctor passed **21/21**.
- Credential-free export smoke passed: iOS bundled 1,527 modules and produced 62 files; Android bundled 1,653 modules and produced 66 files. Exact temporary output was removed from the workspace and no `ios/` or `android/` directory was generated.
- No engine, provider, candidate, persistence, Supabase, Edge Function, credential, deployment, Pull Request, merge or release state changed.
- Physical iPhone and Android pin-motion acceptance are **NOT TESTED** for `MVP-1.1.13`.

## MVP-1.1.12 — over-map recommendation reveal — 2026-09-19 Adelaide

- Exact implementation: `b8557ec9946c821706167d48057eefbb3ba7c207`, based on clean, fetched, remote-equal `MVP-1.1.11` publication `c3091f05b818bb859cd5175f6d1f5b37b299df40`.
- Explore now opens its staged SponSays decision on a transparent modal route. The existing map remains mounted underneath a native blur and restrained Ink scrim while deciding, result, empty and recoverable-error content stays in one accessible cream window.
- The window retains exactly one sourced recommendation, **View Experience**, **Show me another**, bounded replacements, provider failure handling and the existing canonical decision engine. No numeric match score or result list was added.
- Closing with **×** or Android back invalidates the active request and pops the modal, restoring the same Explore viewport, query, filters, pins and selected-pin state. Accepting replaces the modal with the existing experience route so back navigation returns to Explore rather than an emptied decision route.
- Expo Blur `~57.0.3` is the only dependency addition and was resolved with npm 10.9.3. Provider acquisition, `DiscoveryContext`, `ActivityCandidate`, hard eligibility, Decision Policy, finalist validation, immutable clock and persistence contracts are unchanged.
- Node 22.23.0/npm 10.9.3 validation: focused map/reveal regressions passed **5/5**; typecheck passed; lint passed without warnings; the complete suite passed **546/546** with 0 failed, cancelled, skipped or todo; Expo Doctor passed **21/21**.
- Credential-free export smoke passed: iOS bundled 1,527 modules and produced 62 files; Android bundled 1,653 modules and produced 66 files. Exact temporary output was removed from the workspace and no `ios/` or `android/` directory was generated.
- No Supabase row, schema, migration, grant, policy, secret, Edge Function or deployment changed. No historical merge/cherry-pick, Pull Request, merge or release action occurred.
- Physical iPhone and Android overlay, blur, dismissal and map-state acceptance are **NOT TESTED** for `MVP-1.1.12`.

## MVP-1.1.11 — custom dollar-budget wheel and visible selection — 2026-09-19 Adelaide

- Exact implementation: `ba40106d086f3e25bec96c8b433fde3c991caffb`, based on clean, fetched, remote-equal `MVP-1.1.10` publication `a3454656e5007b8da3121491591bb8fc572fb08f`.
- Custom Budget now expands the shared accessible three-row wheel with `$10` through `$200` choices in exact $10 increments, defaults to `$50`, and shows the committed cap as an **Up to $…** pill and summary.
- The exact custom amount participates in discovery-session cache identity and maps through a bounded compatibility tier because live place providers expose relative price levels rather than exact menu or ticket prices.
- Budget chips in Filters, onboarding and Settings now use the same Location Blue selected border/background treatment as every other filter category; the previous low-contrast warm/Mist selected state is removed.
- Date/time, availability, location, party, provider calls, candidate contracts, eligibility authority, persistence and recommendation behavior outside the existing price-level boundary remain unchanged.
- Node 22/npm 10.9.3 validation: focused filter/stabilisation regressions passed **15/15**; typecheck passed; lint passed without warnings; the complete suite passed **546/546** with 0 failed, cancelled, skipped or todo; Expo Doctor passed **21/21**.
- Credential-free export smoke passed: iOS bundled 1,522 modules and produced 62 files; Android bundled 1,648 modules and produced 66 files. Exact temporary output was removed and no `ios/` or `android/` directory was generated.
- No Supabase row, schema, migration, grant, policy, secret, Edge Function or deployment changed. No historical merge/cherry-pick, Pull Request, merge or release action occurred.
- Physical iPhone and Android budget-wheel visual acceptance are **NOT TESTED** for `MVP-1.1.11`.

## MVP-1.1.10 — 3 km current-location map view — 2026-09-19 Adelaide

- Exact implementation: `95d40b5b69ca73004ecf4fd035c9e2742388abae`, based on clean, fetched, remote-equal `MVP-1.1.9` publication `5510d342b2462af9d20d90c94b182368966836ee`.
- Tapping Explore's current-location control now recentres on the authoritative device coordinates with an approximately 3 km radius (6 km diameter), including latitude-adjusted longitude span.
- Initial current-location map mounting retains its existing viewport, so this correction affects only an explicit current-location control tap. Selected-pin centering, manual zoom/pan, moved-map refresh, provider request boundaries, pin geometry/colors and live supply remain unchanged.
- Node 22/npm 10.9.3 validation: focused map regressions passed **24/24**; typecheck passed; lint passed without warnings; the complete suite passed **546/546** with 0 failed, cancelled, skipped or todo; Expo Doctor passed **21/21**.
- Credential-free export smoke passed: iOS bundled 1,522 modules and produced 62 files; Android bundled 1,648 modules and produced 66 files. Exact temporary output was removed and no `ios/` or `android/` directory was generated.
- No candidate, engine, provider, persistence contract, Supabase row, schema, migration, grant, policy, secret, Edge Function or deployment changed. No historical merge/cherry-pick, Pull Request, merge or release action occurred.
- Physical iPhone and Android current-location visual acceptance are **NOT TESTED** for `MVP-1.1.10`.

## MVP-1.1.9 — simplified Picks identity and empty state — 2026-09-19 Adelaide

- Exact implementation: `69652137afec9490ffb93aabd03998603a790d2e`, based on clean, fetched, remote-equal `MVP-1.1.8` publication `6e964d463b3d6f768eac7518103a94a8499319c6`.
- Picks now uses the existing filled/outline sparkle icon pair in the tab bar and `sparkles-outline` in its genuine-empty state.
- The genuine-empty state retains **Nothing picked yet.** and the Explore action but renders no “Choose I’M IN” or replacement instructional sentence. Error messages and every other informative empty state remain intact.
- `EmptyState.message` is optional and its text node is rendered only when copy is supplied; this introduces no new visual token or alternate placeholder.
- Picks loading, authenticated list retrieval, user-scoped cache merge, cards, dates, retry state and persistence behavior are unchanged.
- Node 22/npm 10.9.3 validation: focused Picks/navigation/shell regressions passed **12/12**; typecheck passed; lint passed without warnings; the complete suite passed **545/545** with 0 failed, cancelled, skipped or todo; Expo Doctor passed **21/21**.
- Credential-free export smoke passed: iOS bundled 1,522 modules and produced 62 files; Android bundled 1,648 modules and produced 66 files. Exact temporary output was removed and no `ios/` or `android/` directory was generated.
- No candidate, engine, provider, persistence contract, Supabase row, schema, migration, grant, policy, secret, Edge Function or deployment changed. No historical merge/cherry-pick, Pull Request, merge or release action occurred.
- Physical iPhone and Android visual acceptance are **NOT TESTED** for `MVP-1.1.9`.

## MVP-1.1.8 — selected-pin centering — 2026-09-19 Adelaide

- Exact implementation: `8e5e004929f31a999f19b85e9be6ca2cde252a1d`, based on clean, fetched, remote-equal `MVP-1.1.7` publication `2b17dfe61cb984d94b9e0ea795377d017260f6c8`.
- Selected native pins keep identical key, coordinate and geometry and change only from Location Blue to Action Coral; there is no selected scale, size, image, transform, anchor or z-index treatment.
- Tapping a pin animates the existing region centre to its exact coordinate over 350 ms while preserving the current latitude/longitude deltas, so the sourced description preview remains visually beneath it.
- Selection-driven camera settlement does not trigger a provider request or a false **Refresh this area** prompt. A genuine prompt already created by manual movement remains visible until the user refreshes.
- Provider supply, pin count, device-location authority, search/filter state, map styling, recommendation engine, persistence and action flows are unchanged.
- Node 22/npm 10.9.3 validation: focused map/controller regressions passed **45/45**; typecheck passed; lint passed without warnings; the complete suite passed **545/545** with 0 failed, cancelled, skipped or todo; Expo Doctor passed **21/21**.
- Credential-free export smoke passed: iOS bundled 1,522 modules and produced 62 files; Android bundled 1,648 modules and produced 66 files. Exact temporary output was removed and no `ios/` or `android/` directory was generated.
- No candidate, engine, provider, Supabase row, schema, migration, grant, policy, secret, Edge Function or deployment changed. No historical merge/cherry-pick, Pull Request, merge or release action occurred.
- Physical iPhone and Android visual acceptance are **NOT TESTED** for `MVP-1.1.8`.

## MVP-1.1.7 — reference recommendation actions — 2026-09-19 Adelaide

- Exact implementation: `0fc73c7d3399a986edfd586ffac6c73a024ba181`, based on clean, fetched, remote-equal `MVP-1.1.6` publication `6613bf96250a628c880b51bb0b116833a3910718`.
- The canonical one-result reveal and reusable recommendation card now match the middle founder-reference phone: the coral primary action reads **View Experience** and the secondary replacement action reads **Show me another**.
- Existing action-view navigation, accepted-plan creation, bounded replacement, rejected-place exclusion and replacement-limit behavior remain unchanged. Around Me pin-preview acceptance remains **I’M IN** because it is a separate direct-acceptance surface.
- Neutral Picks and Planned empty-state guidance no longer instructs users to find the superseded reveal label. Recommendation/card tests and both authenticated Maestro journey descriptions now assert the reference pair.
- Node 22/npm 10.9.3 validation: focused reveal/card regressions passed **42/42**; typecheck passed; lint passed; the complete suite passed **543/543** with 0 failed, cancelled, skipped or todo; Expo Doctor passed **21/21**.
- Credential-free export smoke passed: iOS bundled 1,522 modules and produced 62 files; Android bundled 1,648 modules and produced 66 files. Exact temporary output was removed and no `ios/` or `android/` directory was generated.
- No map, pin, candidate, engine, provider, Supabase row, schema, migration, grant, policy, secret, Edge Function or deployment changed. No historical merge/cherry-pick, Pull Request, merge or release action occurred.
- Physical iPhone and Android visual acceptance are **NOT TESTED** for `MVP-1.1.7`.

## MVP-1.1.6 — white text on every solid coloured button — 2026-09-19 Adelaide

- Exact implementation: `5a1e2e239bf7308960fda82c4d3cc02524002a53`, based on clean, fetched, remote-equal `MVP-1.1.5` publication `e102b9bde22b59c3b48d1ff04c57d31f4010d9e3`.
- The two remaining solid-blue controls now use white text: **View Planned** on Explore and the selected reminder-time button in Planned. Existing coral and charcoal solid buttons already used white labels, indicators and inline icons.
- Exact coral `#FF6B57`, Location Blue `#5BA7FF`, Ink, and every control fill remain unchanged. Pale blue selection chips, informational pills, white/cream surfaces and outline-only controls remain separate supporting surfaces with dark semantic text.
- A shell-wide regression audit now covers the shared coral/charcoal button, Explore blue/coral buttons, Planned selected controls and moderation action, including loading indicators.
- Node 22/npm 10.9.3 validation: focused visual-system regressions passed **9/9**; typecheck passed; lint passed; the complete suite passed **543/543** with 0 failed, cancelled, skipped or todo; Expo Doctor passed **21/21**.
- Credential-free export smoke passed: iOS bundled 1,522 modules and produced 62 files; Android bundled 1,648 modules and produced 66 files. Exact temporary output was removed and no `ios/` or `android/` directory was generated.
- No map, pin, candidate, engine, provider, Supabase row, schema, migration, grant, policy, secret, Edge Function or deployment changed. No historical merge/cherry-pick, Pull Request, merge or release action occurred.
- Physical iPhone and Android visual acceptance are **NOT TESTED** for `MVP-1.1.6`.

## MVP-1.1.5 — current-location-first Explore mount — 2026-09-19 Adelaide

- Exact implementation: `6c2c75def228d0ec9498ff830843927bcc2df254`, based on clean, fetched, remote-equal `MVP-1.1.4` publication `2361f3933a0702a5c112653548c8a24dbe607fd5`.
- Explore no longer mounts the native map at the internal world-scale `(0,0)` placeholder and then races an asynchronous animation. It retains the calm loading surface until authoritative device location resolves, then mounts MapKit/Google Maps directly with that current-location viewport as its initial region.
- Permission denial and location acquisition failure retain the existing recoverable states without revealing a fallback map. Manual map movement, explicit area refresh, current-location recentering, provider acquisition and the one-result route are unchanged.
- The complete candidate-marker block is byte-identical to `MVP-1.1.4` (`SHA-256 0deca6ebf8aee55aadfee1392cb0481aa84f77671b4e97f9636ec98c62926331`); pin identities, coordinates, native blue/coral colors and press behavior did not change.
- Node 22/npm 10.9.3 validation: focused location/map/shell regressions passed **27/27**; typecheck passed; lint passed; the complete suite passed **542/542** with 0 failed, cancelled, skipped or todo; Expo Doctor passed **21/21**.
- Credential-free export smoke passed: iOS bundled 1,522 modules and produced 62 files; Android bundled 1,648 modules and produced 66 files. Exact temporary output was removed and no `ios/` or `android/` directory was generated.
- No candidate, engine, provider, Supabase row, schema, migration, grant, policy, secret, Edge Function or deployment changed. No historical merge/cherry-pick, Pull Request, merge or release action occurred.
- Physical iPhone and Android current-location startup acceptance are **NOT TESTED** for `MVP-1.1.5`.

## MVP-1.1.4 — simplified reference basemap — 2026-09-19 Adelaide

- Exact implementation: `58ac3876d25dcd6b1ffe8b9ac1e3f52a1ae9a4e2`, based on clean, fetched, remote-equal `MVP-1.1.3` publication `ce3774744652eb5e214d4645c566b80ef4105726`.
- Explore now uses a quieter reference-aligned basemap: warm cream land, white roads with Mist outlines, muted green parks, pale blue water, restrained locality/neighborhood/road labels and no provider POI, transit or parcel clutter.
- iPhone keeps the platform-native MapKit renderer and uses its supported `mutedStandard` presentation. Android keeps Google Maps with the bounded custom visual style. Buildings, indoor detail and traffic overlays are disabled on both.
- The entire native candidate-marker layer is unchanged: stable keys, coordinates, blue default pins, coral selected pins, press behavior, provider supply, filtering and current-device location authority remain intact.
- Node 22/npm 10.9.3 validation: focused map/pin regressions passed **42/42**; typecheck passed; lint passed; the complete suite passed **541/541** with 0 failed, cancelled, skipped or todo; Expo Doctor passed **21/21**.
- Credential-free export smoke passed: iOS bundled 1,522 modules and produced 62 files; Android bundled 1,648 modules and produced 66 files. Exact temporary output was removed and no `ios/` or `android/` directory was generated.
- No candidate, engine, provider, Supabase row, schema, migration, grant, policy, secret, Edge Function or deployment changed. No historical merge/cherry-pick, Pull Request, merge or release action occurred.
- Physical iPhone and Android basemap acceptance are **NOT TESTED** for `MVP-1.1.4`.

## MVP-1.1.3 — exact reference coral restored — 2026-09-19 Adelaide

- Exact implementation: `3680ea13fd3ec435d58c5cf4fd42fc24116479fa`, based on clean, fetched, remote-equal `MVP-1.1.2` publication `f496f61f337adef6d404f6e8f8d17e9ca45f9c83`.
- Coral primary actions again use the exact approved reference fill `#FF6B57`. White labels, loading indicators and inline icons remain unchanged.
- The darker `actionCoral` substitute introduced in `MVP-1.1.1` was removed. Repository design authority now explicitly prohibits changing the exact coral/white pairing without founder instruction.
- Explore, search, filters, the immediate one-result launch, **I’M IN**, **Not this one**, Picks and all engine/provider behavior are unchanged.
- Node 22/npm 10.9.3 validation: typecheck passed; lint passed; **541/541 tests passed** with 0 failed, cancelled, skipped or todo; Expo Doctor passed **21/21**.
- Credential-free export smoke passed: iOS bundled 1,522 modules and produced 62 files; Android bundled 1,648 modules and produced 66 files. Exact temporary output was removed and no `ios/` or `android/` directory was generated.
- No Supabase row, schema, migration, grant, policy, secret, Edge Function or deployment changed. No historical merge/cherry-pick, Pull Request, merge or release action occurred.
- Physical iPhone and Android visual acceptance are **NOT TESTED** for `MVP-1.1.3`.

## MVP-1.1.2 — Explore SponSays launches the result — 2026-09-19 Adelaide

- Exact implementation: `fb7fe204a78fd30c82eef1fb9183fdfa0d8f81f7`, based on clean, fetched, remote-equal `MVP-1.1.1` publication `3078132f83f4fd70a7b3f530ded3ed989f603297`.
- Pressing **SponSays** on Explore, submitting the Explore search or applying Filters now enters the deciding state immediately and runs the existing one-result request without exposing the former editable Do screen or requiring another action tap.
- The result remains the canonical single `RevealCard` with **I’M IN** and **Not this one**. Replacements, acceptance, action, Planned, directions, completion and feedback retain their existing behavior.
- The deferred launch is cleanup-safe under React development remounts, preventing a remount from cancelling the only Explore-triggered request.
- Node 22/npm 10.9.3 validation: typecheck passed; lint passed; **541/541 tests passed** with 0 failed, cancelled, skipped or todo; Expo Doctor passed **21/21**.
- Credential-free export smoke passed: iOS bundled 1,522 modules and produced 62 files; Android bundled 1,648 modules and produced 66 files. Exact temporary output was removed and no `ios/` or `android/` directory was generated.
- No provider acquisition, candidate contract, engine, Supabase row, schema, migration, grant, policy, secret, Edge Function or deployment changed. No historical merge/cherry-pick, Pull Request, merge or release action occurred.
- Physical iPhone and Android acceptance are **NOT TESTED** for `MVP-1.1.2`.

## MVP-1.1.1 — white-on-coral primary actions — 2026-09-19 Adelaide

- Exact implementation: `c39312a85b0bfb9c1bf965bcf038e723acd62f0c`, based on clean, fetched, remote-equal `MVP-1.1.0` publication `5570003b80ffc8f0df79f0de92e67770077dab01`.
- Shared coral primary buttons now use white text, white loading indicators and white inline icons, matching the founder reference. Map preview planning and recommendation-report actions use the same semantic treatment.
- The exact approved Action Coral `#FF6B57` remains unchanged for pins and accents. Button fills use the shared darker action-coral derivative `#CC4435`, which gives white content a WCAG AA contrast ratio above 4.5:1.
- The map-first landing flow, open-place selection, search/filter behavior, Picks list, one-result engine, authentication, providers and persistence contracts are unchanged.
- Node 22/npm 10.9.3 validation: typecheck passed; lint passed; **541/541 tests passed** with 0 failed, cancelled, skipped or todo; Expo Doctor passed **21/21**.
- Credential-free export smoke passed: iOS bundled 1,522 modules and produced 62 files; Android bundled 1,648 modules and produced 66 files. Exact temporary output was removed and no `ios/` or `android/` directory was generated.
- No Supabase row, schema, migration, grant, policy, secret, Edge Function or deployment changed. No historical merge/cherry-pick, Pull Request, merge or release action occurred.
- Physical iPhone and Android acceptance are **NOT TESTED** for `MVP-1.1.1`.

## MVP-1.1.0 — chosen Picks and explicit map refresh — 2026-09-19 Adelaide

- Exact implementation: `43fda6ee3675ca741785e5b17e312b1cd101cd16`, based on clean, fetched, remote-equal `MVP-1.0.0` publication `6007618dcf56e29bfbdb73827e234a2f088181f0`.
- The visible Picks tab is now a simple read-only list of upcoming places and activities the authenticated user has chosen through **I’M IN**. It merges the existing user-scoped local-first cache with the existing RLS-protected `planned_experiences` read service; no schema, query contract, grant or policy changed.
- The one-result SponSays engine remains intact but is hidden from direct tab navigation. The coral SponSays action stages map search/filter context into that route, while tapping Picks can no longer open another search/filter screen.
- Material map movement now reveals a labeled **Refresh this area** control centered immediately below the search bar. Refresh remains explicit and bounded; loading is shown in-place, recoverable failures retain existing pins, and the current-location control remains separate.
- Node 22/npm 10.9.3 validation: typecheck passed; lint passed; **541/541 tests passed** with 0 failed, cancelled, skipped or todo; Expo Doctor passed **21/21**.
- Credential-free export smoke passed: iOS bundled 1,522 modules and produced 62 files; Android bundled 1,648 modules and produced 66 files. Exact temporary output was removed and no `ios/` or `android/` directory was generated.
- No Supabase row, schema, migration, grant, policy, secret, Edge Function or deployment changed. No historical merge/cherry-pick, Pull Request, merge or release action occurred.
- Physical iPhone and Android acceptance are **NOT TESTED** for `MVP-1.1.0`.

## Map-first Explore home — 2026-09-19 Adelaide

- Exact implementation: `577d01b9759a4f2c03f9a7f3696ee50a1a8beb8b` on `codex/mvp-controlled-rebuild`, based on clean, fetched and remote-equal `fe467b850822bb1ed245c62903492d17a5e1c829`.
- Exact authenticated-entry correction: `a0b0fb1f4d713f861f5e5c3dcac2b7d26f4fab3f`; session restoration, successful sign-in, legacy onboarding exits and empty-state home actions now return to Explore rather than bypassing it through Picks.
- Exact map-reference visual correction: `d83c7e9045254d552522bdddc7c97446024a2ebc`, based on clean, fetched and remote-equal `652d71e067a7d3de16b266a8d797cdeca2775f46`.
- Authenticated entry lands on Explore. A fixed Warm Cream profile/title/filter header now follows the supplied map-home composition, its white “What feels good right now?” search pill overlaps the live map edge, and the map fills all remaining space above the tabs. The redundant location subtitle, filter-summary chip and tap hint were removed.
- The map still renders only confirmed-open PLACE/ACTIVITY candidates and current/near-now verified EVENT candidates. Native pins remain blue and turn Action Coral only while selected; the sourced preview, directions and planning actions remain intact.
- A persistent Action Coral SponSays button sits immediately above the tabs, with one reference-positioned current-location control. The filter UI is now an over-map bottom sheet on Explore; it reuses the existing three-row date/time wheel and current/city location selection and keeps the same SponSays action at its bottom.
- The map query/filter draft crosses a bounded in-memory handoff into the existing one-result engine. Hard eligibility, Result Controls, Decision Policy, finalist validation, one immutable decision clock, exact-place/negation/rejected-place handling and exactly-one-result output are unchanged.
- The visible tabs are Explore, Picks, Saved and Me. `MVP-1.1.0` supersedes the former direct-tab decision route by making Picks the chosen-activity list.
- Node 22.23.2/npm 10.9.3 validation after the visual correction: typecheck passed; lint passed; **537/537 tests passed** with 0 failed, cancelled, skipped or todo.
- Expo Doctor passed **21/21**. Credential-free export smoke passed with iOS at 1,521 modules/62 files and Android at 1,647 modules/66 files; exact `.expo/map-home-smoke-*` directories were removed and no `ios/` or `android/` project was generated.
- No Supabase row, schema, migration, secret, provider configuration, Edge Function or deployment changed. No native project, historical merge/cherry-pick, Pull Request, merge or release action occurred.
- Physical iPhone and Android acceptance are **NOT TESTED** for this exact map-first implementation. Automated checks do not establish map-tile rendering, layout fit, keyboard behavior or live-provider behavior on a physical phone.

## MVP Controlled Rebuild 1 — canonical live product shell — 2026-09-19 Adelaide

- Exact baseline: clean, fetched and remote-equal `d04f9a10f42beb18ece996e7c2c292f8d4f6f2c7` on `codex/live-build-soft-coral`. The scoped branch `codex/mvp-controlled-rebuild` was created only after the exact task preflight passed.
- Exact implementation: `0d0e8a9bb73a3fea7f6d2132e932d956a5c7d3c1` on `codex/mvp-controlled-rebuild`.
- The shell now uses the canonical “SponSays, what should I do?” question; authenticated acceptance crosses the existing action surface before Planned; directions, Planned, completion and feedback remain one reachable journey. No numeric match score or multi-result Do surface was added.
- The existing three-row paired date/time wheel and full-width location selection remain authoritative. Do and the filter modal are keyboard-safe; stack surfaces include bottom safe-area handling; Do and Around Me dismiss transient result, planning and selected-pin states predictably with Android hardware back.
- Around Me retains MapKit on iPhone and Google Maps on Android, keeps the same eligible live place/event supply as blank current-location Do, and adds an explicit calm initial-location/loading surface without changing provider acquisition or selection authority.
- Planned and Memories expose recoverable retry states. The founder-facing Me tab no longer embeds provider smoke/global validation controls; the manual diagnostic modules and their automated coverage remain available outside the product shell.
- The two Maestro journeys now describe authenticated live entry and the action-to-Planned transition; they require founder-controlled `SPONSAYS_TEST_EMAIL` and `SPONSAYS_TEST_PASSWORD` inputs and do not establish physical acceptance by themselves.
- Node 22/npm 10.9.3 validation: typecheck passed; dotenv-disabled warning-free lint passed; **532/532 tests passed** with 0 failed, cancelled, skipped or todo; Expo Doctor passed **21/21** checks; credential-free public config reported SDK 57.0.0.
- Credential-free export smoke passed: iOS bundled 1,520 modules and produced 62 export files; Android bundled 1,646 modules and produced 66 export files. Exact paths `.expo/rebuild-smoke-ios` and `.expo/rebuild-smoke-android` were confirmed and removed; no `ios/` or `android/` directory was generated.
- The full-suite temporary Git fixtures now remove their exact `sponsays-preflight-*` directories after each test; 231 stale generated fixtures were removed after they exhausted the temporary filesystem during an initial validation attempt.
- No Supabase row, schema, migration, secret, provider configuration, Edge Function or deployment changed. No historical branch was merged or cherry-picked; no Pull Request was opened or merged; no release action occurred.
- Physical iPhone and Android acceptance are **NOT TESTED** for this exact implementation. Automated checks and exports do not establish physical behavior or live deployment parity.

## Around Me map, filter and shared-supply recovery — 2026-09-19 Adelaide

- Exact implementation: `99026e5bdd2581471945fda430181b7de7471abf` on `codex/live-build-soft-coral`, based on clean, fetched, remote-equal `083b49cca000a5e8c1d021d7a83f1029f9160021`.
- The Filters sheet restores the paired date/time wheel as an always-visible three-row control and presents the selected current location or destination as one full-width card with a separate city action.
- Around Me no longer forces the Google renderer on iOS. Expo Go uses MapKit on iPhone and Google Maps on Android; Android retains the optional Google map style, while both platforms retain live provider pins and device-location behavior.
- Blank current-location Do and Around Me now use one shared broad Nearby profile plus the live event source. Do reserves that bounded map-source supply before semantic extras, then keeps the existing hard eligibility, decision policy and exactly-one-recommendation contract. Typed queries remain intent-specific.
- Node 22.23.2/npm 10.9.3 validation: typecheck passed; dotenv-disabled lint passed; **527/527 tests passed** with 0 failed, cancelled, skipped or todo; Expo Doctor passed **21/21** checks.
- Credential-free export smoke passed: iOS bundled 1,520 modules and produced 62 files; Android bundled 1,646 modules and produced 66 files. Exact paths `.expo/around-me-smoke-ios` and `.expo/around-me-smoke-android` were confirmed and removed; no `ios/` or `android/` directory was generated.
- No Supabase row, schema, migration, secret, provider configuration, function, deployment, release or Pull Request was accessed or changed.
- Physical iPhone and Android map-tile, live-result and founder-journey acceptance remain **NOT TESTED** for this exact commit. Automated and export evidence do not establish physical acceptance.

## Live-only MVP consolidation — 2026-09-19 Adelaide

- `codex/live-build-soft-coral` is the only active product branch. Older candidate, Gate 2 and integration branches are frozen history; no wholesale merge or cherry-pick was used.
- Published implementation under review in this record: `38109d7659ed2de5734f3e3fd92bd5e68cacac87`.
- Audit conclusion: the valuable SDK 54 behaviors from `49448920c609464ff082d129b475315f468f7c49`—location denial/recovery, local-first acceptance and one decision clock—already exist in the SDK 57 line with later safety work. Restoring that branch would regress the runtime and results engine.
- Runtime demo access was removed from Welcome, sign-in, tabs, Do, Around Me, Planned, Memories and Settings. Signed-out navigation returns to Welcome, and missing Supabase configuration cannot enter the product.
- Do and Around Me now acquire only authenticated live provider candidates. Acceptance remains local-first in memory, then persists under the expected authenticated user. Deterministic mock fixtures remain for engine tests only.
- Read-only service reachability on 2026-09-19: Auth health returned HTTP 200; unauthenticated `discover-nearby`, `discover-places` and `discover-events` each returned HTTP 401 as expected. The local Supabase CLI has no access token, so deployed function versions, migration parity and secrets were not inspected.
- Node 22.23.2/npm 10.9.3 validation: typecheck passed, lint passed, **525/525 tests passed**, and Expo Doctor passed **21/21** checks. Two live-only regressions replace two removed demo-mode cases, preserving the suite total.
- Configured-client export smoke passed: iOS bundled 1,520 modules and produced 62 files; Android bundled 1,646 modules and produced 66 files. Exact paths `.expo/live-only-smoke-ios` and `.expo/live-only-smoke-android` were confirmed and removed; no `ios/` or `android/` directory was generated.
- No Supabase row, schema, migration, secret, function or deployment was changed. No branch was deleted, merged or rebased.
- Authenticated physical-device acceptance remains **NOT TESTED**. Automated success is not live-provider or physical acceptance.

## Option 1 palette restoration — 2026-09-19 Adelaide

- Exact implementation: `2b2400602c3846370d0f93ce9ff45bdf5178f725` on `codex/live-build-soft-coral`; the branch name is historical and does not override the current palette authority.
- Founder palette: Location Blue `#5BA7FF`, Warm Cream `#FFF6E6`, Ink `#1F1F23`, Action Coral `#FF6B57`, and Mist `#E6E9EE`. Shared runtime, splash, shadow and chip tokens use this system, with darker accessible derivatives for text and state communication.
- At this historical palette commit, the supplied Option 1 reference was colour authority only. The later map-first Explore implementation above supersedes that layout decision while still rejecting numeric match scores and multi-result recommendation browsing.
- Node 22.23.2/npm 10.9.3 validation: typecheck passed; dotenv-disabled lint passed; **525/525 tests passed** with 0 failed, cancelled, skipped or todo; Expo Doctor passed **21/21** checks.
- Credential-free export smoke passed: iOS bundled 1,520 modules and produced 62 files; Android bundled 1,646 modules and produced 66 files. Exact paths `.expo/palette-smoke-ios` and `.expo/palette-smoke-android` were confirmed and removed; no `ios/` or `android/` directory was generated.
- An initial lint invocation printed only the names of local public configuration variables through Expo's dotenv notice; no values were printed. Credited lint, Doctor and exports were rerun with dotenv disabled. No Supabase state, credentials, provider, migration, deployment, release or Pull Request was accessed or changed.
- Physical-device visual and founder-journey acceptance remains **NOT TESTED** for this palette commit.

## Live build and soft-coral iteration — 2026-09-19 Adelaide

- Branch: `codex/live-build-soft-coral`; implementation commit: `57f8069f5d517aaabca04b6b82b3bd5db6c94b70`; base: clean, remote-equal `47f83afa013c2b74375dbcb350e76f01283d3ba1` on `codex/sdk57-mvp-candidate`.
- Historical product direction at this commit still retained the signed-out demo; it is superseded by the live-only consolidation above.
- Around Me: healthy zero-result discovery explains that no open places/current events were found; provider failure displays the safe provider message and keeps retry behavior.
- Historical visual direction at this commit restored the archived founder Option 1B soft palette without its map-first screen model; the later Explore milestone supersedes that layout choice.
- Current SDK 57 patches: Expo 57.0.24, Asset 57.0.18, Calendar 57.0.4, Constants 57.0.19, Location 57.0.19, Notifications 57.0.20 and Router 57.0.22.
- Validation toolchain: Node 22.23.2 and npm 10.9.3. Clean install passed; typecheck passed; lint passed; **525/525 tests passed**; Expo Doctor **21/21 passed**.
- Configured-client iOS export passed at 1,522 modules and Android export passed at 1,648 modules. The exact temporary directories contained 62 and 66 files and were removed; no `ios/` or `android/` directory was generated.
- Public configuration reachability was read-only: Auth health returned HTTP 200; unauthenticated `discover-nearby` and `discover-places` returned HTTP 401 as required by their authenticated boundary. No authenticated provider result was exercised.
- Physical live-provider acceptance, live deployment/source parity, database migration parity and release were **NOT TESTED** for this historical iteration. No Supabase data, secrets, functions, migrations or deployments were changed.
- Production dependency audit remains 14 moderate transitive advisories; no audit fix was run.

## Edge Function inventory

Checked-in authenticated function names:

- `discover-places`
- `discover-nearby`
- `discover-events`
- `discover-weather`
- `lookup-destination`
- `resolve-place-photo`
- `discover-web`
- `compute-route`

Repository documentation records physically exercised real-place discovery and active Google/Ticketmaster paths. `MVP-1.3.0` wires bounded approved-source `discover-web` evidence and authenticated `discover-weather` evidence into normal recommendation acquisition, but neither checked-in function is claimed deployed. `compute-route` remains a foundation and is not activated as a normal recommendation call. Git cannot prove the currently deployed SHA; deployment provenance must be verified before release.

Known server configuration/secret names only:

- `GOOGLE_PLACES_API_KEY`
- `TICKETMASTER_API_KEY`
- `BRAVE_SEARCH_API_KEY`
- `GOOGLE_ROUTES_API_KEY`
- `OPEN_METEO_API_KEY`
- `WEB_SEARCH_PROVIDER`
- `WEATHER_PROVIDER`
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
- Approved web and environmental evidence participate in the checked-out `MVP-1.3.0` code path, but live function deployment/source parity and provider configuration remain unverified.
- The candidate needs a reviewed integration Pull Request; do not merge it automatically.
- Route policy needs explicit product authority before assumed travel modes can create hard exclusions.
- Global provider capability remains evidence-based and defaults unknown; English is the replaceable MVP provider-search policy, not a universal assumption.

## Historical physical-test state and current gates

- Historical SDK 54/PR #13 phone evidence does not transfer to this SDK 57 candidate.
- The final committed live-only SHA must pass a fresh authenticated founder journey on an iPhone and on a physical Android phone. An emulator does not satisfy Android physical acceptance.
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

## Build Control 6 acceptance evidence — 2026-09-13 Adelaide

Exact tested publication baseline: `c2ca683bfe975ebf0d11faed54cad309ef82ec2a` on `codex/sdk57-mvp-candidate`, initially clean and equal to its upstream and fetched remote.

### Automated confirmation

- Toolchain: Node 22.23.2 and npm 10.9.3.
- Clean install: passed; 831 packages installed and 832 audited.
- TypeScript: passed with zero errors.
- Lint: passed with zero errors.
- Complete behavioral suite: **523/523 passed**; 0 failed, 0 cancelled, 0 skipped and 0 todo.
- Expo Doctor: **21/21 passed**.
- Credential-free public config: passed and reported SDK 57.0.0, with the foreground location explanation limited to use while Around Me is open.
- Credential-free iOS production export: passed; 1,522 modules bundled. Credential-free Android production export: passed; 1,648 modules bundled.
- The exact generated paths `.expo/mvp-smoke-ios` (62 files before cleanup) and `.expo/mvp-smoke-android` (66 files before cleanup) were confirmed and removed; no `ios/` or `android/` native directory was generated.
- Production dependency audit disclosure: 14 moderate transitive advisories. The audit command exited non-zero because fixes require breaking Expo package changes; no audit fix was run.
- Credential-free Expo Go development server: reached QR-ready state at `exp://192.168.0.100:8081`. No physical client connected during the bounded 14:12–14:14 ACST observation window.

### Physical-device identity and verdicts

| Platform | Device model | OS version | Expo Go version | Tested SHA | Acceptance time | Verdict |
| --- | --- | --- | --- | --- | --- | --- |
| Physical iPhone | Not observed | Not observed | Not observed | `c2ca683bfe975ebf0d11faed54cad309ef82ec2a` offered by QR only; not loaded | 2026-09-13 14:12–14:14 ACST | **BLOCKED — no physical iPhone interaction occurred** |
| Physical Android phone | Not observed | Not observed | Not observed | `c2ca683bfe975ebf0d11faed54cad309ef82ec2a` offered by QR only; not loaded | 2026-09-13 14:12–14:14 ACST | **BLOCKED — no physical Android interaction occurred; `adb` was unavailable** |

### Required physical acceptance matrix

Every row below is blocked on both platforms because no physical-device interaction occurred. Automated tests, exports, a QR-ready development server, simulators and historical phone records do not satisfy these checks.

| Acceptance area | Physical iPhone | Physical Android |
| --- | --- | --- |
| Clean credential-free startup in Expo Go | **BLOCKED** | **BLOCKED** |
| Splash and welcome/account-choice flow | **BLOCKED** | **BLOCKED** |
| Signed-out/demo operation without Supabase | **BLOCKED** | **BLOCKED** |
| Calm, minimal, decision-first Do screen | **BLOCKED** | **BLOCKED** |
| Idea and low-friction filters set, changed and cleared | **BLOCKED** | **BLOCKED** |
| Exactly one recommendation and no numeric match score | **BLOCKED** | **BLOCKED** |
| Exact-place and negation behavior | **BLOCKED** | **BLOCKED** |
| Eligible replacement with no rejected-place repeat | **BLOCKED** | **BLOCKED** |
| Replacement limit and calm context-change guidance | **BLOCKED** | **BLOCKED** |
| **I’M IN** as the primary acceptance action | **BLOCKED** | **BLOCKED** |
| Correct action/planned experience after acceptance | **BLOCKED** | **BLOCKED** |
| Planned persistence across navigation and app restart | **BLOCKED** | **BLOCKED** |
| Completion and feedback flows | **BLOCKED** | **BLOCKED** |
| Directions handoff to the intended destination | **BLOCKED** | **BLOCKED** |
| Around Me permission request and accurate while-open explanation | **BLOCKED** | **BLOCKED** |
| Device marker through selection, movement, refresh, provider messages and recoverable failures | **BLOCKED** | **BLOCKED** |
| Map interaction remains subordinate to the one-recommendation model | **BLOCKED** | **BLOCKED** |
| Loading, empty, permission-denied and recoverable-error usability | **BLOCKED** | **BLOCKED** |
| Safe areas, keyboard, scrolling, touch targets and status bars | **BLOCKED** | **BLOCKED** |
| Android back behavior | Not applicable to iPhone; other physical navigation checks **BLOCKED** | **BLOCKED** |
| No crash, red screen, unusable navigation or credential request | **BLOCKED** | **BLOCKED** |

Overall verdict: **PHYSICAL_ACCEPTANCE_BLOCKED**. `PHYSICAL_ACCEPTANCE_PASS` is not permitted because neither required physical platform was exercised at the exact baseline.

No application code, providers, Supabase project, migration, credential, deployment, release or PR #15 state was changed. One superseded local lint/config attempt allowed Expo's default dotenv autoload and printed environment variable names only; all credited lint, Doctor, config and export evidence was rerun with dotenv disabled. No secret values were inspected, printed or changed, and no provider request was made.

## Engineering next step

Run one fresh authenticated live journey on a physical iPhone against the then-current clean, remote-equal `codex/live-build-soft-coral` SHA. Verify the exact Option 1 palette plus sign-in, Do, Around Me, acceptance, restart persistence, completion, feedback and directions while recording device metadata and honest failures. Diagnose any empty live result from safe client/function status before changing provider logic. Android remains the next independent physical gate; deployment parity, migrations, merge and release remain separate decisions.

Historical ChatGPT conversation rendering performance is outside the mobile repository. The repository mitigation is context reduction: compact canonical docs, `npm run context:report`, one active write task, scoped branches and fresh conversations reconstructed from current Git.
