# SponSays task and commit ledger

Generated from actual Git history between `origin/main` (`25d82761`) and the pre-stabilisation integration HEAD (`3b0f116`). Short SHAs identify exact commits. Where repository evidence does not establish a task number, the commit message is the milestone name; no task ID is invented.

Review state `branch-tested` means represented by the current branch and automated repository coverage, not merged-main or live-deployment approval.

## MVP-1.9.0 AI web discovery pilot — 2026-12-31 Adelaide

Branch `codex/ai-web-pilot`; parent checkpoint `sponsays-mvp-v1.8.1` at `d55c73564dd1f9ebe682c16136000e7438ced4b4`; implementation `de994194ec5acd1db9a495017949269f5a06970a`. Resolve the annotated `sponsays-mvp-v1.9.0` tag to obtain the publication SHA.

Automated verification passed 605 tests, TypeScript, ESLint, Deno typecheck and iOS/Android exports. Six pilot tests cover default-off and blank routing, selected-day and future destination time, a Tokyo request from a different host time zone, conflicting hours, availability, weather, source citations, budget rejection and one validated reveal. The Expo Go tunnel produced a QR code. Expo Doctor passed 19/20 checks and reported dependencies behind the current recommended SDK 58 package versions. The dependency manifest and lockfile match v1.8.1.

The matched web fixture produced one additional verified reveal at $0 billed. Live-provider testing and live cost remain unmeasured pending an approved extractor, spending authority and a deployment. Physical iPhone and Android acceptance remain **NOT TESTED**.

## MVP-1.8.1 — Live guest events — 2026-12-29 Adelaide

Implementation `0be575beb8e77449c436b05c58d01f16942c267e` sends whole-second timestamps only to the event provider. The decision clock retains full precision. When Google city lookup fails, iOS offers an explicit Apple lookup. Selection requires coordinates, city, country and timezone followed by a tap on the displayed city.

Supabase was already healthy. Anonymous sign-ins were enabled on the development project. Email confirmation, JWT verification and RLS remain in place. Guest smoke tests with test coordinates at 18:00 local time on 29 December found five Sydney events and twenty London events. Both searches passed selected-finalist validation. Adelaide had no eligible result for the current window. Web searches returned leads but no verified event. Google Places and Time Zone requests were denied. The linked Google Cloud billing account is closed. Weather returned 404 and exposed outdoor results still require safety evidence.

599/599 tests, typecheck, lint and both mobile exports passed. Metro served the updated iOS bundle and SDK 58 Expo Go QR on port 8083. Physical iPhone and Android **NOT TESTED**. No function deployments, migrations, billing changes or production approval.

## MVP-1.8.0 — Guest testing

Implementation `a6d593a3b3ffc03dcf84af83eab39fcc1c703ace` starts Explore without an email prompt. Me offers optional sign-in. The first live action requests an isolated Supabase anonymous session when needed. Switching to a personal account ends access to guest picks and plans. No user data is merged. The live provider, finalist and RLS boundaries are unchanged.

Node 22.23.2 and npm 10.9.3 passed 595/595 tests and typecheck. Host lint and iOS and Android exports passed. Metro printed the Expo Go QR on LAN port 8082 and served the SDK 58 manifest and iOS guest bundle with HTTP 200. Expo Doctor passed 19/20 checks and flagged 17 outdated packages on the unchanged SDK 58 baseline.

The configured Supabase project reported INACTIVE. Email sign-in, anonymous sessions and live discovery remain unverified and blocked. Physical iPhone and Android acceptance remain **NOT TESTED**. No backend configuration, deployment, migration, merge or release approval occurred.

## MVP-1.7.0 — Expo SDK 58 / Expo Go compatibility

Implementation `5b6e032d0bdaba3b75b31ea8f7362f7fb7c5c97e` upgrades immutable `MVP-1.6.0` to Expo SDK 58.0.19, React Native 0.88, React 19.3 and SDK 58-compatible Expo/native packages. It migrates Router startup configuration, React Native scroll refs and AppState typing and retains the existing calendar behavior through Expo Calendar's explicit legacy entrypoint. Discovery, source/environmental controls, one-result selection, the 1 km Around Me viewport, authentication/RLS, provider boundaries and migration history are unchanged.

Node 22.23.2/npm 10.9.3 passed a clean install, Expo dependency check, typecheck, warning-free direct ESLint and **589/589** tests. Host lint, Expo Doctor **20/20**, iOS/Android exports and a QR-ready SDK 58 Expo tunnel passed. The production audit reports three high-severity transitive advisories; no force fix was run. No function, migration, secret or deployment changed. Physical iPhone/Android acceptance and every production-readiness gate remain open.

## MVP-1.6.0 — event-focused bounded web discovery

Implementation `593c085e749b8f60c7529f89d8a41460a13a7e81` makes blank and standalone open-ended SponSays use their one bounded, destination-local, dated web search for official events while preserving Places/Nearby as broader venue supply. Broad search leads remain non-recommendable classified pages; only approved locality-matching sources may be inspected for structured Event facts, and the three-page budget gives each matching source an initial slot. Out-of-market registered domains cannot verify an event. Existing provenance, entity/temporal, environmental, Result Controls, Decision Policy and finalist gates remain unchanged.

Node 22.23.2 passed **589/589** tests, typecheck and warning-free ESLint. Host lint, Expo Doctor **21/21** and iOS/Android exports passed. Deno CLI was unavailable. No function, secret or migration was changed in the development backend. Its older deployed `discover-web` does not support structured inspection, and reviewed Sydney/Melbourne/Tokyo listing terms do not justify factual-source approval. Live event parity, physical iPhone/Android acceptance and production gates remain open.

## MVP-1.5.3 — future destination finalist opening correction

Implementation `d78c547093260bbb9b43e277ecf751f094146505` fixes a contradictory final gate for future places: central eligibility checked verified opening periods at the destination-local requested instant, while the selected-finalist check could still reject that same place because it was closed now. Final validation now rechecks retained future hours at the selected instant; future closed/unknown status still fails closed, and current-time, environmental, source, Result Controls and identity gates are unchanged. A Sydney 24 September 2026, 3:00 pm regression covers the open, closed, unknown and NOW cases.

Node 22.23.2 passed **587/587** tests, typecheck and warning-free direct ESLint. Host lint, Expo Doctor **21/21** and credential-free iOS/Android exports passed. Read-only development-backend inventory found Places, Nearby and Events deployed, but no `discover-weather` and an older `discover-web`; nothing was deployed or migrated. Authenticated live Sydney/Melbourne/London and physical iPhone/Android acceptance remain **NOT TESTED**.

## MVP-1.5.2 — changed-city and future-time result recovery

Implementation `f6fa34ab831a92b2b418b1bcf4fd914cb244a250` feeds typed recommendation selection from the exact Result Controls eligible pool, as blank Surprise already did. Previously, a typed search could choose an environmentally excluded or suppressed raw candidate and show a finalist-verification error even while an eligible alternative existed. The date/time wheel also commits gentle drags that produce no momentum-end event. Destination/time provider-request and rainy future-city selection regressions were added without relaxing opening, source, weather, darkness, suppression or finalist gates.

Node 22.23.2 passed **586/586** tests, typecheck and warning-free direct ESLint. Host lint, Expo Doctor **21/21** and iOS/Android exports passed. No provider function was deployed, no migration was applied and no credential or authentication/RLS changed. The exact physical iPhone/Android behavior, authenticated live-provider parity and the founder's failing city/time case are **NOT TESTED**.

## MVP-1.5.1 — blank input uses open-ended evidence sourcing

Implementation `dc61edc8baacd3ef8d014f589f9cdab7f54ace87` aligns the approved-web evidence plan for blank Explore input with the explicit “What is there to do?” question. Blank user context stays blank for spontaneous selection; the existing broad Nearby, Ticketmaster and classified-web candidates enter the same governed in-memory pool and exactly one result. It adds no persistent candidate database, provider call, source authority or eligibility exception.

Node 22.23.2/npm 10.9.3 passed **583/583** tests and typecheck. Direct ESLint, host lint, Expo Doctor **21/21** and iOS/Android exports passed. No dependency, provider function deployment, credential, authentication/RLS or migration changed. Live provider parity is `LIVE_TEST_BLOCKED`; physical iPhone/Android are **NOT TESTED**.

## MVP-1.5.0 — bounded open-ended discovery routing

Implementation `b721bce259c5c037ab1fac9ef6ad0031a9fe0e33` routes standalone generic questions from authenticated Explore into the existing broad-nearby, event and classified approved-web acquisition path. Original wording remains available to source planning and diagnostics; selected destination, explicit filters/time, Result Controls, Decision Policy, weather/daylight hard gates, one-result presentation and selected-finalist validation are preserved. Specific typed searches and blank Surprise retain their existing paths. The browser-preview candidate was removed from the checkout first and archived outside the repository.

Node 22.23.2/npm 10.9.3 passed **581/581** tests and typecheck. Direct ESLint under Node 22, Expo Doctor **21/21** and iOS/Android exports passed. The `npm run lint` wrapper under Node 22/npm 10 returned npm `EUSAGE`; direct ESLint and host-runner lint passed. No dependency, function deployment, credentials, authentication/RLS, migration or map presentation changed. Live deployment parity is **BLOCKED** pending separate verification; physical iPhone/Android are **NOT TESTED**.

## MVP-1.4.4 — compact result card and verified bakery copy

Implementation `bbaf844c2a85a20780ef91a943e42583c3a5d74c` removes the category pill above the result title and places the retained three-dot moderation menu alongside it. Result top spacing is reduced. Bakery type evidence now wins over secondary café/vegetarian-restaurant labels for presentation, and verified day-specific opening evidence alone permits “24-hour bakery” copy. A special-day closure or missing opening periods never gains that claim. Selection, eligibility, source/provider contracts and the one-result action flow are unchanged.

Node 22.23.2/npm 10.9.3 passed **578/578** tests, typecheck and lint. Expo Doctor passed **21/21** and iOS/Android/web exports completed. No dependency, credential, auth/RLS, Edge Function, migration or deployment changed. Physical-device acceptance and production readiness remain open.

## MVP-1.4.3 — Explore result copy and approved-site descriptions

Implementation `d3050b7a94a9be56ba3899da13df1a74a67aaa2a` applies the five requested result-surface changes in sequence: clean deciding state; white-on-dark-blue category pill; bounded personalized subheading/description from approved authoritative structured event pages when present; “SPONSAYS…” alone above the card; and no caption below “Show me another”. Google-linked business About pages remain unapproved for fetching and retain honest category-based fallback copy. Website prose is presentation-only and cannot create eligibility, environmental exceptions or verified operating facts.

Node 22.23.2/npm 10.9.3 passed **578/578** tests, typecheck and lint. Deno checked `discover-web`; Expo Doctor passed **21/21**, and iOS/Android/web exports completed. No dependency, credential, authentication/RLS, migration or deployment changed. Physical-device acceptance, live updated-function parity, source editorial rights and production readiness remain open.

## MVP-1.4.2 — Explore lower-card wording

Implementation `07f9a86517792bf7e17ed63b6d9c7e6ee3578279` keeps the post-SponSays note to “One recommendation. That’s the point.” and places the location-use explanation in the pale-blue card. For current location the card uses the supplied reference wording: “Real places when live discovery is configured” and “Location is requested only when you SponSay”; a selected destination is still identified there. No discovery or map behavior changed.

Node 22.23.2/npm 10.9.3 passed **571/571** tests and direct ESLint. Typecheck, host lint, Expo Doctor **21/21** and iOS/Android/web exports passed. No dependency, credential, authentication/RLS, database, migration, Edge Function or deployment changed. Physical-device appearance and production readiness remain unverified.

## MVP-1.4.1 — Explore reference layout

Implementation `b075997d5bbadd2160eee5d6535aa1a7afe0d3ab` removes Explore's header location bubble, places the dynamic current/destination location message below the SponSays button and restores the supplied reference's question, supporting line, search wording, rounded controls and pale-blue information card. It changes idle-screen presentation only; authenticated search, the one-result engine, Around Me and finalist validation are unchanged.

Node 22.23.2/npm 10.9.3 passed **571/571** tests, typecheck and direct ESLint. Expo Doctor passed **21/21** and iOS, Android and web exports completed. No dependency, credential, database, migration, Edge Function or deployment changed. Physical-device visual acceptance and the separate production-readiness gates remain open.

## MVP-1.4.0 — search-first Explore and separate Around Me

Implementation `daf670b` replaces the map-first tab layout with search-first Explore, moves the preserved live native map to a separate Around Me tab, places Picks in the tab bar and links the existing completed-experience Saved view from Me. Authenticated entry and Explore return links target the Do engine. The approximately 1 km map viewport, live pin acquisition and selected-finalist validation remain in Around Me; no provider, database, migration, credential or Edge Function code changed.

At the implementation SHA, Node 22.23.2/npm 10.9.3 passed typecheck, direct ESLint and **571/571** tests; Expo Doctor passed **21/21** and iOS, Android and web exports completed. The Expo lint wrapper returned npm `EUSAGE` under the Node 22/npm 10 runner, while direct ESLint under that runtime and `npm run lint` under the host runner passed. Physical iPhone/Android navigation and live-provider behavior are **NOT TESTED**; automated checks do not establish production readiness.

## Included in MVP-1.4.0 — broad classified discovery and completed-history novelty

Starting from the clean, fetched, remote-equal `MVP-1.3.0` publication `b197cf26456ebdeb16a96cfd75ed67bb570b5b26`, implementation `6c0b47e08f06a82ffc7e76153e25bfc36c2caee6` broadens the single bounded coarse-locality web request beyond the Adelaide allowlist without adding crawling. Every safe returned page becomes a non-recommendable four-tier `ActivityCandidate`; only authoritative approved structured facts or two independent matching approved corroborated sources can project into the existing entity/temporal/Result Controls/Decision Policy/finalist path. Discovery-only pages establish no event facts and signal-only pages never create events.

The same commit reads completed plans through the existing authenticated/RLS-scoped table, centrally excludes exact provider identities and opens at most one deterministic revisit identity on approximately one in ten user/locality/date contexts. It adds no dependency or migration. It did not deploy either function, change a secret, weaken authentication/RLS or claim production readiness. Publication with `MVP-1.4.0` does not close the separate release gates in `docs/production-readiness-gates.md`.

Validation under Node 22.23.0/npm 10.9.3 passed typecheck, warning-free lint, focused web/classification/corroboration/history/Result Controls/environmental regressions **51/51**, the complete suite **571/571** with 0 failed, cancelled, skipped or todo, Expo Doctor **21/21**, credential-free iOS export at 1,549 modules/62 files and Android export at 1,675 modules/66 files. Temporary output was moved to Trash; no native project was generated.

## MVP-1.3.0 — approved web and environmental safety

Starting from clean, fetched, remote-equal `MVP-1.2.6` publication `a1667b4b9853286c55cc226e1cd60c8e24e0297f`, implementation `d379bbcb668bec55a958e01f228ebf3278ac7003` adds a location-aware Adelaide registry of three official domains, server-enforced domain filtering, one capped structured-event evidence acquisition, projection through the canonical `ActivityCandidate`/entity/temporal/Result Controls/Decision Policy/finalist path, authenticated commercial weather, deterministic solar-light classification and fail-closed outdoor rain/darkness controls. Raw leads remain non-candidates and arbitrary crawling remains prohibited.

The milestone adds no dependency or migration and has not deployed either updated `discover-web` or new `discover-weather`. It is not a PR, merged build, physical pass, live-service pass or production release. `docs/production-readiness-gates.md` is the separate release matrix.

Publication validation under Node 22.23.0/npm 10.9.3 passed a clean install, typecheck, warning-free lint, **564/564 tests**, Expo Doctor **21/21**, credential-free iOS export at 1,547 modules/62 files and Android export at 1,673 modules/66 files. The 14 moderate transitive advisories remain disclosed and unchanged. Deno CLI was unavailable for a separate Edge Function typecheck. Temporary exports were removed; no native project was generated.

## Founder-reviewable version control

`MVP-1.0.0` is the first numbered founder-reviewable build. `MVP-1.6.0` is the current numbered build. Future reviewable builds must increment the version and append `docs/version-history.md`. Published tags are immutable; returning to an older version requires a controlled new branch or forward revert rather than a reset or history rewrite.

## MVP-1.2.6 — selected live-map finalist validation

Starting from fetched, remote-equal `MVP-1.2.5` publication `beda6774b806963421db05fddddeb451734d018f` with an explicitly authorized four-file correction inventory, implementation `05aebdfe6f18ba9edde346465f7f33605d53f93c` retains Around Me's canonical `ActivityCandidate` evidence and one decision instant, applies central Result Controls to visible supply and validates only the selected map finalist before planning. Missing, changed, invalid or stale evidence fails closed without another provider request or candidate substitution. The approximately 1 km current-location viewport, explicit moved-map refresh, native pins, authenticated live-only operation and one-result engine are unchanged.

Validation passed focused map/global/Result Controls/finalist regressions **74/74**, a clean npm 10.9.3 install, typecheck, warning-free lint, the complete **554/554 tests**, Expo Doctor **21/21**, iOS export at 1,528 modules/62 files and Android export at 1,654 modules/66 files. Temporary outputs were removed from the workspace; no native projects, dependencies, credentials, Supabase/Edge state, migrations, deployment, PR, merge or release-approval actions occurred. Physical acceptance and live deployment parity remain **NOT TESTED**.

## MVP-1.2.5 — unified 1 km current-location viewport

Starting from clean, fetched, remote-equal `MVP-1.2.4` publication `334b4a34d972e083f93e4df4f49dcf930a64266f`, implementation `d2333f0957d6794ac1ac7a38df696cf17ede5b56` routes both initial Explore location resolution and explicit Current Location reload through the existing latitude-adjusted viewport helper and changes its single radius authority from 2 km to 1 km. The corresponding live viewport request is 1,000 metres. Manual map refresh, selected-pin current-zoom centering, native pin behavior, authenticated providers and the one-result engine are unchanged.

Validation passed focused map/controller/home regressions **38/38**, a clean npm 10.9.3 install, typecheck, warning-free lint, the complete **552/552 tests**, Expo Doctor **21/21**, iOS export at 1,528 modules/62 files and Android export at 1,654 modules/66 files. Temporary outputs were removed from the workspace; no native projects, dependencies, database/provider configuration, deployment, PR, merge or release actions occurred. Physical acceptance is **NOT TESTED**.

## MVP-1.2.4 — numerical Age filter groups

Starting from clean, fetched, remote-equal `MVP-1.2.3` publication `0a4804f336dbfbb6346ff0be2f045535bd62f3d6`, implementation `141bcf2b82f775e1c12f18e390aef2a205caede0` replaces the broad Kids, Teens and Adults Age labels with **0–12**, **13–17** and **18+**. **Any** remains first and selected by default. Stable internal values preserve the existing provider intent, cache identity and evidence-led eligibility semantics; no candidate, provider or engine boundary changed.

Validation passed focused age/filter regressions **15/15**, a clean npm 10.9.3 install, typecheck, warning-free lint, the complete **552/552 tests**, Expo Doctor **21/21**, iOS export at 1,528 modules/62 files and Android export at 1,654 modules/66 files. Temporary outputs were removed from the workspace; no native projects, dependencies, database/provider state, deployment, PR, merge or release actions occurred. Physical acceptance is **NOT TESTED**.

## MVP-1.2.3 — compact selected-pin preview

Starting from clean, fetched, remote-equal `MVP-1.2.2` publication `b5e61b835ba2f62faeac2c33529ac3286d08f625`, implementation `fefd58dd25c3fa859e72a65c48ecf9f406bcf95a` removes the selected preview's forced 232–264 px height, limits its descriptive copy to one line and tightens only preview typography and spacing. The card now sizes to its content so the exact-coordinate centered pin remains visibly above it. Native pin artwork, identity, coordinates, colour-only selection and current-zoom centering are unchanged, as are source, directions, close and **I’M IN** actions.

Validation passed focused map/pin regressions **49/49**, a clean npm 10.9.3 install, typecheck, warning-free lint, the complete **552/552 tests**, Expo Doctor **21/21**, iOS export at 1,528 modules/62 files and Android export at 1,654 modules/66 files. Temporary outputs were removed from the workspace; no native projects, dependencies, database/provider state, deployment, PR, merge or release actions occurred. Physical acceptance is **NOT TESTED**.

## MVP-1.2.2 — static modern native pin selection

Starting from clean, fetched, remote-equal `MVP-1.2.1` publication `b02c723a24dc08ae6559551b5b09bf15c6534482`, implementation `7dae7cfaf126dcc4b205a51ae079567f838bd1f2` preserves the modern native pin, stable logical identity, exact coordinate and current geometry while strengthening iPhone native-selection suppression. Native selection is cleared before the app selection transition and again on the next frame, leaving blue-to-coral colour as the only selected-pin visual change and returning the prior pin to blue when another is selected. Current-zoom centering, preview, Android behavior, map style and provider behavior remain unchanged.

Validation passed focused map/pin regressions **56/56**, a clean npm 10.9.3 install, typecheck, warning-free lint, the complete **551/551 tests**, Expo Doctor **21/21**, iOS export at 1,528 modules/62 files and Android export at 1,654 modules/66 files. Temporary outputs were removed from the workspace; no native projects, dependencies, database/provider state, deployment, PR, merge or release actions occurred. Physical acceptance is **NOT TESTED**.

## MVP-1.2.1 — neutral filter defaults first

Starting from clean, fetched, remote-equal `MVP-1.2.0` publication `5373402d972c8862b802d1234f0b51b4ad292d35`, implementation `929541877275c24eb331bd2bdcb4c2927cbfbd8f` moves Flexible to the first/default position for Available For and Budget, adds Any as the first/default Who choice, and retains Any first/default for Age. Removing a custom party count returns to Any. An unconstrained Who selection is omitted from the existing Places request rather than being translated into a two-person constraint; explicit party choices are unchanged.

Validation passed focused filter/discovery regressions **66/66**, typecheck, warning-free lint, the complete **551/551 tests**, Expo Doctor **21/21**, iOS export at 1,528 modules/62 files and Android export at 1,654 modules/66 files. Temporary outputs were removed from the workspace; no native projects, dependencies, persistence schemas, Supabase/Edge state, credentials, deployment, PR, merge or release actions occurred. Physical acceptance is **NOT TESTED**.

## MVP-1.2.0 — age-aware discovery filter

Starting from clean, fetched, remote-equal `MVP-1.1.15` publication `5cbf6043c2809db0bec2e41c7d1b728a482f0f25`, implementation `1579a92019b820c5e7f814368fc9a80970ab442c` adds Age after Who with **Any** selected by default plus **Kids**, **Teens** and **Adults**. The committed selection changes provider-only Surprise intent, candidate/cache identity and central hard eligibility. Minor selections exclude provider-classified adult-oriented places and explicit adult-only event classifications without inferring restrictions from names or prose; Any and Adults preserve otherwise-eligible supply.

Validation passed focused age regressions **5/5**, typecheck, warning-free lint, the complete **551/551 tests**, Expo Doctor **21/21**, iOS export at 1,528 modules/62 files and Android export at 1,654 modules/66 files. Temporary outputs were removed from the workspace; no native projects, dependencies, persistence schemas, Supabase/Edge state, credentials, deployment, PR, merge or release actions occurred. Physical acceptance is **NOT TESTED**.

## MVP-1.1.15 — modern pin restoration

Starting from clean, fetched, remote-equal `MVP-1.1.14` publication `b5e52988dd15fd265be504a35a74e6fb6775c336`, implementation `1c279fdf37e043e038cdac0b9c49f3b818952881` removes the legacy MapKit pin override and restores the prior modern native pin artwork. iPhone's native annotation selection is immediately cleared while SponSays retains its colour-only selected state, stable geometry, current-zoom centering and preview. Android remains unchanged.

Validation passed focused map/provider regressions **40/40**, typecheck, warning-free lint, the complete **546/546 tests**, Expo Doctor **21/21**, iOS export at 1,527 modules/62 files and Android export at 1,653 modules/66 files. Temporary outputs were removed from the workspace; no native projects, engine, candidate, persistence, database, provider, deployment, PR or release actions occurred. Physical acceptance is **NOT TESTED**.

## MVP-1.1.14 — 2 km current-location reload

Starting from clean, fetched, remote-equal `MVP-1.1.13` publication `345bfaaa792aea243f897b233ee3a8a0c6c92722`, implementation `5f4c4021031627326c3bef9e843c1d2dcd0b42b4` makes Explore's current-location control reacquire the authoritative device position, frame an approximately 2 km radius and reload the shared eligible live place/event supply. Startup, manual-map movement, selected-pin centering, pin behavior and provider boundaries remain separate and unchanged.

Validation passed focused map regressions **29/29**, typecheck, warning-free lint, the complete **546/546 tests**, Expo Doctor **21/21**, iOS export at 1,527 modules/62 files and Android export at 1,653 modules/66 files. Temporary outputs were removed from the workspace; no native projects, engine, candidate, persistence, database, provider, deployment, PR or release actions occurred. Physical acceptance is **NOT TESTED**.

## MVP-1.1.13 — static selected map pins

Starting from clean, fetched, remote-equal `MVP-1.1.12` publication `0cf61656fdc9daa07d5ca99b71fe4c17b9e5e19f`, implementation `d566f33d7810a61b033f583a755e2eedc78a074e` opts iPhone markers into MapKit's static legacy native pin view, preventing the modern native selected-state enlargement/bounce. Stable marker identity, coordinates and geometry remain; selection changes only blue to coral and retains current-zoom map centering. Android remains on its unchanged native marker behavior.

Validation passed focused map regressions **48/48**, typecheck, warning-free lint, the complete **546/546 tests**, Expo Doctor **21/21**, iOS export at 1,527 modules/62 files and Android export at 1,653 modules/66 files. Temporary outputs were removed from the workspace; no native projects, engine, provider, persistence, database, deployment, PR or release actions occurred. Physical acceptance is **NOT TESTED**.

## MVP-1.1.12 — over-map recommendation reveal

Starting from clean, fetched, remote-equal `MVP-1.1.11` publication `c3091f05b818bb859cd5175f6d1f5b37b299df40`, implementation `b8557ec9946c821706167d48057eefbb3ba7c207` routes Explore's staged decision through a transparent modal. The mounted Explore map remains visible under native blur while one accessible result window retains deciding, result, empty and recoverable-error states. **×** and Android back pop the modal to the unchanged map; acceptance replaces it with the existing experience route. The canonical engine and provider/persistence contracts remain unchanged.

Validation passed focused map/reveal regressions **5/5**, typecheck, warning-free lint, the complete **546/546 tests**, Expo Doctor **21/21**, iOS export at 1,527 modules/62 files and Android export at 1,653 modules/66 files. Temporary outputs were removed from the workspace; no native projects, persistence, database, provider, deployment, PR or release actions occurred. Physical acceptance is **NOT TESTED**.

## MVP-1.1.11 — custom dollar-budget wheel and visible selection

Starting from clean, fetched, remote-equal `MVP-1.1.10` publication `a3454656e5007b8da3121491591bb8fc572fb08f`, implementation `ba40106d086f3e25bec96c8b433fde3c991caffb` replaces the Custom Budget relative labels with the shared three-row wheel containing `$10`–`$200` in $10 increments. The exact choice appears in the pill/summary and cache identity, then maps into the existing bounded provider price-tier compatibility boundary. Budget selections use the same blue state as other filters across Filters, onboarding and Settings.

Validation passed focused filter/stabilisation regressions **15/15**, typecheck, warning-free lint, the complete **546/546 tests**, Expo Doctor **21/21**, iOS export at 1,522 modules/62 files and Android export at 1,648 modules/66 files. Temporary outputs were removed; no native projects, persistence, database, provider, deployment, PR or release actions occurred. Physical acceptance is **NOT TESTED**.

## MVP-1.1.10 — 3 km current-location map view

Starting from clean, fetched, remote-equal `MVP-1.1.9` publication `5510d342b2462af9d20d90c94b182368966836ee`, implementation `95d40b5b69ca73004ecf4fd035c9e2742388abae` replaces only the current-location control's fixed `0.08 × 0.08` region with a deterministic approximately 3 km radius viewport. Longitude span is adjusted for latitude. Initial mounting, manual movement, selected-pin centering, explicit area refresh, live providers and pins remain unchanged.

Validation passed focused map regressions **24/24**, typecheck, warning-free lint, the complete **546/546 tests**, Expo Doctor **21/21**, iOS export at 1,522 modules/62 files and Android export at 1,648 modules/66 files. Temporary outputs were removed; no native projects, persistence, database, provider, deployment, PR or release actions occurred. Physical acceptance is **NOT TESTED**.

## MVP-1.1.9 — simplified Picks identity and empty state

Starting from clean, fetched, remote-equal `MVP-1.1.8` publication `6e964d463b3d6f768eac7518103a94a8499319c6`, implementation `69652137afec9490ffb93aabd03998603a790d2e` replaces the Picks heart with the existing sparkle icon family in both the tab bar and genuine-empty state. It removes the empty-state acceptance instruction entirely while retaining **Nothing picked yet.** and the Explore action. `EmptyState` now omits its message node when no message is supplied; error and other informative empty states remain unchanged.

Validation passed focused Picks/navigation/shell regressions **12/12**, typecheck, warning-free lint, the complete **545/545 tests**, Expo Doctor **21/21**, iOS export at 1,522 modules/62 files and Android export at 1,648 modules/66 files. Temporary outputs were removed; no native projects, persistence, database, provider, deployment, PR or release actions occurred. Physical acceptance is **NOT TESTED**.

## MVP-1.1.8 — selected-pin centering

Starting from clean, fetched, remote-equal `MVP-1.1.7` publication `2b17dfe61cb984d94b9e0ea795377d017260f6c8`, implementation `8e5e004929f31a999f19b85e9be6ca2cde252a1d` preserves the native marker tree and makes selection geometry invariant: the pin changes only from blue to coral. Tapping a pin now animates the existing viewport centre to that exact coordinate at the current zoom so the sourced preview sits below it. The programmatic settlement does not masquerade as a manual pan or clear a pre-existing area-refresh prompt.

Validation passed focused map/controller regressions **45/45**, typecheck, warning-free lint, the complete **545/545 tests**, Expo Doctor **21/21**, iOS export at 1,522 modules/62 files and Android export at 1,648 modules/66 files. Temporary outputs were removed; no native projects, provider requests, database, deployment, PR or release actions occurred. Physical acceptance is **NOT TESTED**.

## MVP-1.1.7 — reference recommendation actions

Starting from clean, fetched, remote-equal `MVP-1.1.6` publication `6613bf96250a628c880b51bb0b116833a3910718`, implementation `0fc73c7d3399a986edfd586ffac6c73a024ba181` changes the single recommendation reveal and shared recommendation card from **I’M IN** / **Not this one** to the founder-reference pair **View Experience** / **Show me another**. The existing action-view and bounded replacement handlers remain unchanged; the Around Me pin-preview acceptance control, recommendation engine, persistence and provider contracts are untouched.

Validation passed focused reveal/card regressions **42/42**, typecheck, lint, the complete **543/543 tests**, Expo Doctor **21/21**, iOS export at 1,522 modules/62 files and Android export at 1,648 modules/66 files. Temporary outputs were removed; no native projects, database, provider, deployment, PR or release actions occurred. Physical acceptance is **NOT TESTED**.

## MVP-1.1.6 — white text on every solid coloured button

Starting from clean, fetched, remote-equal `MVP-1.1.5` publication `e102b9bde22b59c3b48d1ff04c57d31f4010d9e3`, implementation `5a1e2e239bf7308960fda82c4d3cc02524002a53` changes the two remaining solid-blue button labels—Explore **View Planned** and the selected Planned reminder option—from Ink to white. Existing coral and charcoal solid buttons already complied. Button fills, pale supporting controls and all behavior remain unchanged.

Validation passed focused visual-system regressions **9/9**, typecheck, lint, the complete **543/543 tests**, Expo Doctor **21/21**, iOS export at 1,522 modules/62 files and Android export at 1,648 modules/66 files. Temporary outputs were removed; no native projects, map/pin, database, provider, deployment, PR or release actions occurred. Physical acceptance is **NOT TESTED**.

## MVP-1.1.5 — current-location-first Explore mount

Starting from clean, fetched, remote-equal `MVP-1.1.4` publication `2361f3933a0702a5c112653548c8a24dbe607fd5`, implementation `6c2c75def228d0ec9498ff830843927bcc2df254` prevents the native Explore map from mounting at the world-scale `(0,0)` placeholder. The calm loading surface remains until authoritative device location resolves, then the native map mounts directly at that resolved viewport. The marker block is byte-identical to the prior version and all pin, provider, refresh and one-result behavior is preserved.

Validation passed focused location/map/shell regressions **27/27**, typecheck, lint, the complete **542/542 tests**, Expo Doctor **21/21**, iOS export at 1,522 modules/62 files and Android export at 1,648 modules/66 files. Temporary outputs were removed; no native projects, database changes, provider changes, deployment, PR or release actions occurred. Physical acceptance is **NOT TESTED**.

## MVP-1.1.4 — simplified reference basemap

Starting from clean, fetched, remote-equal `MVP-1.1.3` publication `ce3774744652eb5e214d4645c566b80ef4105726`, implementation `58ac3876d25dcd6b1ffe8b9ac1e3f52a1ae9a4e2` simplifies only the Explore basemap. iPhone uses MapKit `mutedStandard`; Android uses the revised warm-cream, white/Mist-road, pale-park/water Google style. POI, transit and parcel clutter plus building, indoor and traffic detail are suppressed. The native marker block and all pin behavior remain unchanged.

Validation passed focused map/pin regressions **42/42**, typecheck, lint, the complete **541/541 tests**, Expo Doctor **21/21**, iOS export at 1,522 modules/62 files and Android export at 1,648 modules/66 files. Temporary outputs were removed; no native projects, database changes, provider changes, deployment, PR or release actions occurred. Physical acceptance is **NOT TESTED**.

## MVP-1.1.3 — exact reference coral restored

Starting from clean, fetched, remote-equal `MVP-1.1.2` publication `f496f61f337adef6d404f6e8f8d17e9ca45f9c83`, implementation `3680ea13fd3ec435d58c5cf4fd42fc24116479fa` restores the exact approved Action Coral `#FF6B57` to SponSays and all shared coral primary actions while retaining white labels, indicators and icons. It removes the darker substitute token and records that the founder-reference pairing cannot change without explicit founder instruction. No product behavior or data contract changed.

Validation passed typecheck, lint, **541/541 tests**, Expo Doctor **21/21**, iOS export at 1,522 modules/62 files and Android export at 1,648 modules/66 files. Temporary outputs were removed; no native projects, database changes, provider changes, deployment, PR or release actions occurred. Physical acceptance is **NOT TESTED**.

## MVP-1.1.2 — Explore SponSays launches the result

Starting from clean, fetched, remote-equal `MVP-1.1.1` publication `3078132f83f4fd70a7b3f530ded3ed989f603297`, implementation `fb7fe204a78fd30c82eef1fb9183fdfa0d8f81f7` makes every Explore SponSays action enter deciding immediately and invoke the existing hidden one-result route. The route reveals **I’M IN** and **Not this one** without exposing an intermediate editable search page or requiring a second SponSays tap. Its deferred launch survives React development remount cleanup while retaining the same live engine and filter draft.

Validation passed typecheck, lint, **541/541 tests**, Expo Doctor **21/21**, iOS export at 1,522 modules/62 files and Android export at 1,648 modules/66 files. Temporary outputs were removed; no native projects, database changes, provider changes, deployment, PR or release actions occurred. Physical acceptance is **NOT TESTED**.

## MVP-1.1.1 — white-on-coral primary actions

Starting from clean, fetched, remote-equal `MVP-1.1.0` publication `5570003b80ffc8f0df79f0de92e67770077dab01`, implementation `c39312a85b0bfb9c1bf965bcf038e723acd62f0c` replaces Ink content inside coral primary actions with white labels, loading indicators and inline icons. The approved bright coral remains unchanged for accents; button fills use the accessible darker shared action-coral derivative so white retains WCAG AA contrast. No behavior or data contract changed.

Validation passed typecheck, lint, **541/541 tests**, Expo Doctor **21/21**, iOS export at 1,522 modules/62 files and Android export at 1,648 modules/66 files. Temporary outputs were removed; no native projects, database changes, provider changes, deployment, PR or release actions occurred. Physical acceptance is **NOT TESTED**.

## MVP-1.1.0 — chosen Picks and explicit map refresh

Starting from clean, fetched, remote-equal `MVP-1.0.0` publication `6007618dcf56e29bfbdb73827e234a2f088181f0`, implementation `43fda6ee3675ca741785e5b17e312b1cd101cd16` makes Picks a read-only list of the authenticated user’s upcoming accepted plans. It reuses the user-scoped local cache and existing RLS-backed planned service; the decision engine remains a hidden route launched only by SponSays. A material map move now exposes a centered **Refresh this area** action below search while preserving explicit bounded refresh and retained-pin failure behavior.

Validation passed typecheck, lint, **541/541 tests**, Expo Doctor **21/21**, iOS export at 1,522 modules/62 files and Android export at 1,648 modules/66 files. Temporary outputs were removed; no native projects, database changes, provider changes, deployment, PR or release actions occurred. Physical acceptance is **NOT TESTED**.

## Map-first Explore home

Founder direction superseded the earlier supporting-map layout after clean, fetched, remote-equal preflight of `codex/mvp-controlled-rebuild` at `fe467b850822bb1ed245c62903492d17a5e1c829`. Implementation commit `577d01b9759a4f2c03f9a7f3696ee50a1a8beb8b` makes the existing live map the authenticated Explore landing surface, adds in-place query/shared filters, keeps blue-to-coral native pin selection, and stages one map query/filter draft into the existing one-result Picks engine. Follow-up `a0b0fb1f4d713f861f5e5c3dcac2b7d26f4fab3f` routes restored sessions, successful sign-in and all home-return actions to Explore.

Founder screenshot feedback identified that the first pass retained too much of the former Around Me composition. After exact preflight at `652d71e067a7d3de16b266a8d797cdeca2775f46`, correction `d83c7e9045254d552522bdddc7c97446024a2ebc` replaces the floating overlay stack with a fixed cream header, map-edge search pill, reference-positioned location control, coral SponSays action immediately above the tabs and an over-map filter sheet. The redundant location subtitle, filter summary and tap hint are removed.

The implementation did not alter provider acquisition, confirmed-open/current-event eligibility, candidate contracts, Decision Policy, finalist validation, persistence, Supabase, Edge Functions or deployments. Node 22.23.2/npm 10.9.3 validation after the correction passed typecheck, lint, **537/537 tests**, Expo Doctor **21/21**, iOS export at 1,521 modules/62 files and Android export at 1,647 modules/66 files. Exact temporary export output was removed and no native project was generated. Physical map-first acceptance remains **NOT TESTED**.

## MVP Controlled Rebuild 1 — canonical live product shell

The milestone started only after clean, fetched, remote-equal preflight of `codex/live-build-soft-coral` at `d04f9a10f42beb18ece996e7c2c292f8d4f6f2c7`. The scoped `codex/mvp-controlled-rebuild` branch produced implementation commit `0d0e8a9bb73a3fea7f6d2132e932d956a5c7d3c1` without a merge or cherry-pick.

The implementation keeps the SDK 57 engine, authenticated persistence, server-side Google/Ticketmaster boundaries, `DiscoveryContext`, `ActivityCandidate`, eligibility, Result Controls, Decision Policy, finalist validation, one decision clock and test-only mocks. It rebuilds the founder-facing shell around the canonical question, staged three-row date/time and full-width location filters, exactly one result, action-before-Planned acceptance, completion/feedback/directions, native Around Me renderers, shared live supply, explicit recovery states, safe areas, keyboard behavior and transient Android back handling. Manual provider/global diagnostics remain available as test harnesses but no longer appear in Me.

Validation at the implementation SHA passed typecheck, warning-free lint, **532/532 tests**, Expo Doctor **21/21**, credential-free public config, iOS export at 1,520 modules/62 files and Android export at 1,646 modules/66 files. Exact smoke directories were removed and no native project was generated. No Supabase, migration, secret, provider configuration, Edge Function, deployment, release or Pull Request state changed. Physical iPhone and Android acceptance remains **NOT TESTED**.

## Build Control 5 candidate

`codex/sdk57-mvp-candidate` was created from reviewed PR #15 head `c5e75bd60c19164dbe8800e8d6c115eb2dd203df`. Commit `bbba45f8dbc269d4a276135cbb28791f110a94f3` consolidates Expo SDK 57, stale-request/auth cancellation, ordered non-blocking persistence, one-clock selection/final validation, retained `ActivityCandidate` finalist identity, exact-name/negation matching, Around Me retry/local-first acceptance, accessible foreground tokens and current founder-journey flows. Validation is 523/523 tests, typecheck, lint, Expo Doctor 21/21 and both credential-free platform exports. Branch publication is authorized; physical iPhone, physical Android, live service, deployment, merge and release remain independent evidence states.

## Build Control 6 acceptance publication

Build Control 6 tested exact publication baseline `c2ca683bfe975ebf0d11faed54cad309ef82ec2a` on 2026-09-13 with Node 22.23.2 and npm 10.9.3. Clean install, typecheck, lint, **523/523 tests**, Expo Doctor **21/21**, credential-free public config and both credential-free platform exports passed. The exact smoke-export directories were removed. The dependency audit still reports 14 moderate transitive advisories; no fix was run.

Physical iPhone and physical Android acceptance are separately **BLOCKED** because no physical device connected or was interacted with; device model, OS and Expo Go version therefore remain unobserved. Every manual founder-journey, persistence, directions, permission, Around Me, recovery and platform-UX row remains blocked, and the overall verdict is **PHYSICAL_ACCEPTANCE_BLOCKED**, not a pass. No product code, live service, Supabase state, migration, deployment, release or PR state was changed.

## Around Me map, filter and shared-supply recovery

The task started from clean, fetched, remote-equal `083b49cca000a5e8c1d021d7a83f1029f9160021` on `codex/live-build-soft-coral` and produced implementation commit `99026e5bdd2581471945fda430181b7de7471abf`. It restores the always-visible paired date/time control with exactly three rows, restores the full-width selected-location presentation, removes the forced Google map renderer that could leave Expo Go blank on iOS, and retains Android's Google map styling.

Around Me and blank current-location Do now share the broad bounded Nearby profile and event source. The Do raw universe reserves those map-source candidates before semantic extras, while hard filters, Result Controls, Decision Policy and finalist validation still expose exactly one recommendation. Typed intent remains distinct.

Node 22.23.2/npm 10.9.3 validation passed typecheck, dotenv-disabled lint, **527/527 tests**, Expo Doctor **21/21**, an iOS credential-free export at 1,520 modules/62 files and Android credential-free export at 1,646 modules/66 files. The two exact smoke directories were removed and no native project directory was generated. No Supabase, provider configuration, credential, migration, function, deployment, release or Pull Request state changed. Physical iPhone and Android acceptance remains not tested for this commit.

## Live build and soft-coral successor

`codex/live-build-soft-coral` starts from clean, remote-equal candidate evidence commit `47f83afa013c2b74375dbcb350e76f01283d3ba1`. Commit `57f8069f5d517aaabca04b6b82b3bd5db6c94b70` makes configured live sign-in the primary entry, restores a live sign-in path from Me, gives Around Me honest healthy-empty/provider-failure copy, restores the archived Option 1B soft-coral palette through shared tokens and advances compatible SDK 57 patches. Node 22.23.2/npm 10.9.3 validation passed 525/525 tests, typecheck, lint, Expo Doctor 21/21 and configured iOS/Android exports. This is repository/build evidence only; authenticated physical provider behavior, deployment parity, migrations, merge and release remain open.

## Live-only MVP consolidation

The consolidation started from clean, fetched, remote-equal `dc873fb6dbf43fe03dcf22fb3153efb51fa6c158` on `codex/live-build-soft-coral` and produced implementation commit `38109d7659ed2de5734f3e3fd92bd5e68cacac87`. A history comparison found no safe reason to merge or cherry-pick the older SDK 54 Gate 2 branch: its valuable location recovery, local-first acceptance and one-clock behavior already exist in the current SDK 57/results-engine line.

Runtime demo entry and fallback behavior was removed while retaining deterministic mocks as test fixtures. Supabase configuration and an authenticated session are now required to enter product routes; Do and Around Me use only live server-side discovery. Planned, Memories, Me and Settings are authenticated-only. Read-only checks returned Auth HTTP 200 and expected unauthenticated HTTP 401 from `discover-nearby`, `discover-places` and `discover-events`; deployed version/migration parity remains unknown because the local CLI has no access token. No Supabase state, deployment, migration, secret, PR, merge, rebase or branch deletion occurred.

Node 22.23.2/npm 10.9.3 validation passed typecheck, lint, **525/525 tests**, Expo Doctor **21/21**, an iOS export at 1,520 modules/62 files and Android export at 1,646 modules/66 files. Two live-only regressions replace two obsolete demo-mode cases. The two exact smoke directories were removed and no native project directory was generated. Authenticated physical-device behavior remains not tested.

## Option 1 palette restoration

Commit `2b2400602c3846370d0f93ce9ff45bdf5178f725` replaces the interim teal/sage Option 1B tokens with the founder-supplied Option 1 palette: Location Blue `#5BA7FF`, Warm Cream `#FFF6E6`, Ink `#1F1F23`, Action Coral `#FF6B57`, and Mist `#E6E9EE`. At that historical commit the reference governed colour only; the later Map-first Explore home milestone supersedes its supporting-map layout decision while preserving one recommendation and no numeric match score. Accessible darker text derivatives retain WCAG AA contrast on the light brand controls.

Node 22.23.2/npm 10.9.3 validation passed typecheck, dotenv-disabled lint, **525/525 tests**, Expo Doctor **21/21**, iOS export at 1,520 modules/62 files and Android export at 1,646 modules/66 files. The exact smoke directories were removed and no native project directory was generated. No Supabase, provider, credential, migration, deployment, release or Pull Request state changed. Physical palette acceptance remains not tested.

| Area / milestone | Commit | Commit message | Category | Review state | Database implication | Edge implication | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Audited main baseline | `25d8276` | Merge PR #5: do-search-filter foundation | Merge | main | Existing initial/auth migrations | Existing Supabase boundary | Last verified main baseline |
| Real places discovery | `af1b984` | feat: add real places discovery | Feature | physical record + branch-tested | — | `discover-places` | Authenticated Google Text Search |
| Auth discovery reset | `6748def` | fix: reset discovery state on auth change | Fix | branch-tested | — | — | Prevents demo/live pool crossover |
| Decision controls | `d000e69` | feat: refine decision controls | Feature | branch-tested | — | — | CTA/replacement/filter refinements |
| Timezone-safe summaries | `fa37452` | test: make datetime summary timezone-safe | Test | branch-tested | — | — | Destination-local test hardening |
| When wheel | `a0b2eeb` | feat: refine when wheel picker | Feature | branch-tested | — | — | Paired local date/time selection |
| Planned experiences | `734206e` | feat: add planned experiences | Feature | branch-tested | Adds planned migration | — | Calendar/reminder dependencies |
| Around Me map | `f27f9fd` | feat: add interactive around me map | Feature | branch-tested | — | `discover-nearby` | Current-location map foundation |
| Dependency lock | `1e42745` | chore: finalize Expo dependency lockfile | Chore | branch-tested | — | — | Expo-compatible lock state |
| Destination + events | `fe16934` | feat: add destination and event discovery | Feature | branch-tested | Adds destination/event context | `discover-events`, `lookup-destination` | Ticketmaster and destination timezone |
| Source-aware results | `4230e02` | feat: add source-aware result descriptions | Feature | branch-tested | Adds source-aware result fields | — | Read More/source content |
| Around Me simplification | `abab005` | feat: simplify around me discovery map | Feature | branch-tested | — | Updates nearby/events | Pure map discovery direction |
| Global visual system | `609959f` | style: align global sponsays visual system | Style | branch-tested | — | — | Shared Option 1 tokens/components |
| Broad/open discovery | `75aea32` | fix: improve broad discovery and open nearby results | Fix | branch-tested | — | — | Open-now and broad acquisition |
| Timezone fallback | `98ff606` | fix: add current location timezone fallback | Fix | branch-tested | — | — | Device IANA fallback for current only |
| Marker clipping | `fd203a2` | fix: correct selected around me marker layout | Fix | branch-tested | — | — | Selected marker geometry attempt |
| Place discovery enrichment | `88775fe` | feat: enrich around me place discovery | Feature | branch-tested | — | — | Place detail/action context |
| What's On Now default | `71b9245` | feat: make whats on now the discovery default | Feature | branch-tested | — | Updates event function | Shared NOW semantics |
| NOW stabilisation | `3cd1f5a` | fix: stabilize whats on now discovery | Fix | branch-tested | — | — | Zero/provider-state hardening |
| Map + Surprise stability | `a2edd1a` | fix: stabilize map and surprise me diversity | Fix | branch-tested | — | — | Session/map corrections |
| Around Me planning | `72c09fc` | fix: persist around me planning | Fix | branch-tested | Uses planned schema | — | Planned handoff |
| Spontaneous diversity | `5a526b0` | fix: diversify spontaneous recommendations | Fix | branch-tested | — | — | Radius/diversity memory |
| Global discovery location | `5c2cfe4` | fix: preserve global discovery location context | Fix | branch-tested | — | — | No destination/current substitution |
| Discovery context | `7247a9f` | refactor: consolidate global discovery context | Refactor | branch-tested | — | — | One authoritative context |
| Destination selection | `116a5bc` | fix: stabilize destination selection | Fix | branch-tested | — | Updates lookup | Resolved selection state machine |
| Result/map actions | `f4f8257` | fix: separate result information and map actions | Fix | branch-tested | — | — | Read More vs Show Location |
| Result context | `e575494` | fix: enrich result context and map handoff | Fix | branch-tested | — | — | Venue-aware presentation |
| Multi-source foundation | `dd7b2a0` | feat: add multi-source discovery foundation | Feature | branch-tested | — | — | `ActivityCandidate`, registry/evidence |
| Availability + markers | `b31ee7d` | fix: enforce real availability and rebuild map markers | Fix | branch-tested | — | Google field-mask implications | Future-hours and native assets |
| Search/event recovery | `668eae8` | fix: recover discovery and enforce event start times | Fix | branch-tested | — | — | Strict event timing |
| 24-hour + assets | `5af07be` | fix: improve 24-hour discovery and marker assets | Fix | branch-tested | — | — | Utility/transport exclusions |
| Empty Surprise quality | `60bb682` | fix: improve empty surprise discovery quality | Fix | branch-tested | — | — | Semantic breadth/amendments |
| Map pins/all-day | `417b0bc` | fix: stabilize map pins and enable all-day discovery | Fix | branch-tested | — | — | Native pin and temporal supply |
| Around Me rebuild | `777f68e` | fix: rebuild around me discovery flow | Fix | branch-tested | — | — | Stable production lifecycle |
| Task 4C.1 eligibility | `8f37184` | feat: add shared recommendation eligibility gate | Feature | branch-tested | — | — | Central hard/final gate |
| Task 4C.2 diversity/media | `d6b085a` | feat: improve recommendation diversity and media | Feature | branch-tested | — | `resolve-place-photo` | Real result media |
| Task 4C.2A hardening | `c206417` | fix: harden discovery before physical testing | Fix | branch-tested | — | — | Pre-device regression hardening |
| Task 4C.3 Surprise rebuild | `bc79bbb` | feat: rebuild surprise discovery | Feature | branch-tested | — | — | Dedicated multi-source session universe |
| Task 4C.4 decision policy | `2a2bdd9` | feat: strengthen SponSays decision policy | Feature | branch-tested | — | — | Decision lanes/zero replay |
| Task 4C.4A lane integration | `3857805` | fix: integrate decision lanes before pool truncation | Fix | branch-tested | — | — | Correct pipeline placement |
| Task 4C.4B result polish | `1a32ca9` | feat: polish recommendation card hierarchy | Feature | branch-tested | — | — | Factual hierarchy/attribution |
| Task 4F.1A Search Intelligence | `42b9617` | feat: add search intelligence foundation | Feature | branch-tested | — | — | Offline planning/contracts |
| Search Intelligence hardening | `08a8d11` | fix: harden search intelligence correctness | Fix | branch-tested | — | — | Temporal/budget/recovery correctness |
| Task 4F.1B web gateway | `2367499` | feat: add live web search gateway | Feature | branch-tested | — | `discover-web` | Brave server boundary |
| Destination market grounding | `0cdb792` | fix: ground web search destination markets | Fix | branch-tested | — | Updates lookup | Structured country metadata |
| Live Brave smoke | `f6d7091` | feat: add live Brave smoke harness | Feature | branch-tested | — | Uses `discover-web` manually | Development-only diagnostics |
| Route foundation | `1935d7f` | feat: add route arrival feasibility foundation | Feature | branch-tested | — | `compute-route` | Not normal-product activated |
| Result Controls | `3c15b3d` | feat: add central result controls | Feature | branch-tested | — | — | Central participation policy |
| Reporting/moderation | `a6df563` | feat: add reporting and moderation controls | Feature | branch-tested | Adds reports/blocks/moderation | — | RLS + suppression seam |
| Migration alignment | `56bc95b` | chore: align Supabase migration history | Chore | branch-tested | Renames/adds reporting migrations | — | Repository/live-history alignment record |
| Task 4F.1C web evidence | `a7261c5` | feat: add web evidence verification | Feature | branch-tested | — | Updates `discover-web` | Bounded source inspection |
| Web source policy | `d4d25a2` | fix: harden web evidence source policy | Fix | branch-tested | — | — | Legal/authority/temporal controls |
| Task 4F.1C.2 global harness | `ff02c13` | test: add global location validation harness | Test | branch-tested | — | Uses existing functions manually | 14-city validation |
| Task 4F.1C.3 portability | `4919021` | feat: add global platform portability foundation | Feature | branch-tested | — | Adds shared platform policy | Market/language/unit seams |
| Portability seam hardening | `f5627c7` | fix: harden global portability seams | Fix | branch-tested | — | — | Deterministic policies/privacy |
| Low-friction filters | `3b0f116` | feat: add low-friction custom filters | Feature | branch-tested | — | — | Latest reconciled product baseline |
| Build Control 5 base | `c5e75bd` | PR #15 head: finalist identity / decision clock | Reviewed candidate base | open draft PR at preflight | — | — | Exact reviewed base of the SDK 57 candidate; not merge or release evidence |
| Build Control 5 candidate | `bbba45f` | feat: assemble SDK 57 MVP candidate | Integrated candidate | branch-tested | — | — | 523/523 plus SDK 57 automated gates; physical and live-service acceptance remain open |
| Build Control 6 acceptance baseline | `c2ca683` | docs: record SDK 57 candidate publication | Acceptance evidence baseline | automated-pass / physical-blocked | — | — | Exact tested SHA; neither physical platform was available |
| Live build + soft coral | `57f8069` | feat: prioritize live build and restore soft coral palette | Successor implementation | local-validated / physical-live-not-tested | — | — | 525/525; configured live entry, honest Around Me states, current SDK 57 patches and founder Option 1B palette |
| Option 1 palette restoration | `2b24006` | style: restore Option 1 brand palette | Visual authority correction | local-validated / physical-not-tested | — | — | Exact five-colour palette; 525/525, Expo Doctor 21/21 and both platform exports |
| MVP Controlled Rebuild 1 | `0d0e8a9` | feat: rebuild canonical live product shell | Integrated authenticated shell | branch-tested / physical-not-tested | Existing authenticated contracts only | Existing functions only | 532/532; action-before-Planned flow, recovery, keyboard/safe-area/back behavior; no PR or deployment |
| Map-first Explore home | `577d01b` | feat: make live map the product home | Founder-directed shell iteration | branch-tested / physical-not-tested | Existing authenticated contracts only | Existing functions only | 536/536; Explore landing, in-place search/filters, coral SponSays handoff; no PR or deployment |
| Map-first entry correction | `a0b0fb1` | fix: route authenticated entry to Explore | Navigation correction | branch-tested / physical-not-tested | — | — | Sign-in/session restoration and home-return paths now open Explore |
| Map-reference visual correction | `d83c7e9` | fix: align Explore with map reference | Visual correction | branch-tested / physical-not-tested | — | — | 537/537; fixed cream header, map-edge search, over-map filters and coral CTA; no PR or deployment |
| MVP-1.1.0 Picks + refresh | `43fda6e` | feat: make Picks a chosen activity list | Founder-directed product iteration | branch-tested / physical-not-tested | Existing authenticated planned contract only | — | 541/541; Picks list, hidden decision route, centered moved-map refresh; no PR or deployment |
| MVP-1.1.1 white coral labels | `c39312a` | style: use white text on coral actions | Founder-directed visual correction | branch-tested / physical-not-tested | — | — | 541/541; accessible action-coral fill with white text, indicators and icons; no PR or deployment |
| MVP-1.1.2 Explore result launch | `fb7fe20` | fix: launch recommendation from Explore | Founder-directed flow correction | branch-tested / physical-not-tested | — | — | 541/541; immediate deciding state then one result with I’M IN / Not this one; no PR or deployment |
| MVP-1.1.3 exact coral restoration | `3680ea1` | fix: restore exact coral action color | Founder-directed visual correction | branch-tested / physical-not-tested | — | — | 541/541; exact #FF6B57 action fill with white content; darker substitute removed; no PR or deployment |
| MVP-1.1.4 simplified basemap | `58ac387` | style: simplify Explore basemap | Founder-directed visual correction | branch-tested / physical-not-tested | — | — | 42/42 focused map/pin and 541/541 full; muted iOS/quiet Android basemap; native pins unchanged |
| MVP-1.1.5 current-location startup | `6c2c75d` | fix: initialize Explore at current location | Founder-reported physical correction | branch-tested / physical-not-tested | — | — | 27/27 focused and 542/542 full; first native map frame uses resolved device viewport; marker block unchanged |
| MVP-1.1.6 white solid-button labels | `5a1e2e2` | style: use white text on solid buttons | Founder-directed visual correction | branch-tested / physical-not-tested | — | — | 9/9 focused and 543/543 full; all solid blue/coral/charcoal buttons use white content; fills unchanged |
| MVP-1.1.7 reference recommendation actions | `0fc73c7` | style: align recommendation reveal actions | Founder-directed copy alignment | branch-tested / physical-not-tested | — | — | 42/42 focused and 543/543 full; View Experience / Show me another; handlers unchanged |
| MVP-1.1.8 selected-pin centering | `8e5e004` | fix: center selected map pins | Founder-directed map interaction correction | branch-tested / physical-not-tested | — | — | 45/45 focused and 545/545 full; colour-only selection geometry; current-zoom recenter |
| MVP-1.1.9 simplified Picks empty state | `6965213` | style: simplify Picks empty state | Founder-directed navigation/copy correction | branch-tested / physical-not-tested | — | — | 12/12 focused and 545/545 full; sparkle icon; no empty acceptance instruction |
| MVP-1.1.10 3 km current-location view | `95d40b5` | fix: tighten current-location map view | Founder-directed map interaction correction | branch-tested / physical-not-tested | — | — | 24/24 focused and 546/546 full; latitude-adjusted 3 km recenter; startup/pins/providers unchanged |
| MVP-1.1.11 custom dollar-budget wheel | `ba40106` | feat: add custom dollar budget wheel | Founder-directed filter correction | branch-tested / physical-not-tested | — | — | 15/15 focused and 546/546 full; $10–$200 wheel; consistent blue selection state |
| MVP-1.1.12 over-map recommendation reveal | `b8557ec` | feat: reveal recommendation over explore map | Founder-directed result presentation | branch-tested / physical-not-tested | — | — | 5/5 focused and 546/546 full; blurred preserved map, dismissible one-result window |
| MVP-1.1.13 static selected map pins | `d566f33` | fix: keep selected map pins static | Founder-reported map correction | branch-tested / physical-not-tested | — | — | 48/48 focused and 546/546 full; no MapKit selection growth; colour change and centering preserved |
| MVP-1.1.14 2 km current-location reload | `5f4c402` | fix: reload current location at two kilometres | Founder-directed map interaction correction | branch-tested / physical-not-tested | — | — | 29/29 focused and 546/546 full; fresh device position, 2 km viewport and live supply reload |
| MVP-1.1.15 modern pin restoration | `1c279fd` | fix: restore modern map pins | Founder-reported visual regression correction | branch-tested / physical-not-tested | — | — | 40/40 focused and 546/546 full; legacy override removed; colour, centering and preview preserved |

## Ledger rules

- This ledger records repository history, not live deployment or migration application.
- Exact environment state must be checked separately before release.
- New milestones must add an evidence-backed ledger entry; do not retrofit a task number from chat memory.
- After stabilisation review, new feature work belongs on a scoped branch from an explicitly reviewed base SHA.
