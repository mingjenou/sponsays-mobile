# Architecture decisions

SponSays is a global platform physically validated first in Adelaide. Global differences belong in derived platform context, presentation, source capability and replaceable policy—not duplicate discovery or candidate models. See [global-platform-portability.md](global-platform-portability.md), [technical-asset-register.md](technical-asset-register.md), and [repository-governance.md](repository-governance.md).

## ADR-024 — Guest entry and optional personal accounts

This decision supersedes the sign-in requirement for initial navigation in ADR-000, ADR-019 and ADR-023. Explore opens locally. Around Me can mount after device location resolves. User-initiated live discovery, map supply and destination lookup require a Supabase session. If none exists, a shared request calls `signInAnonymously`. A failure leaves the local UI usable with no invented result or unsigned provider request.

Supabase persists the session. Anonymous users receive their own authenticated identity with the existing owner-scoped RLS. A guest draft survives the transition to that identity. Ending a session or changing accounts clears private screens. Guest history does not migrate. Verify abuse controls, guest record retention, isolation and anonymous sign-in availability before live release.

## ADR-019 — One authenticated live product shell

**Decision**

Present the existing SDK 57 live foundations as one authenticated shell: splash and configured sign-in, a map-first Explore home, in-place query and staged filters, one hidden decision route that reveals exactly one governed result, a read-only Picks list of chosen activities, an acceptance action surface, and Planned/completion/feedback. Acceptance creates the existing local-first planned record and then crosses the action surface before Planned; it does not create another persistence model. Provider and global-validation diagnostics stay in their manual test modules rather than the founder-facing Me tab.

**Interaction contract**

Explore opens first and shows only the existing confirmed-open places and current/near-now events. It keeps a calm non-map loading surface until authoritative device location resolves, then mounts the native map directly at that viewport; it never exposes a world-scale `(0,0)` fallback while waiting. The basemap uses the reference's quiet warm land, pale parks/water, simplified roads and restrained labels through MapKit `mutedStandard` on iPhone and the bounded custom Google style on Android. Pins are a separate interaction layer: they remain blue until selected and coral while selected, with unchanged identity and geometry. Selection recenters the existing viewport on the pin without zooming, resizing the marker, fetching providers or creating a false area-refresh prompt, keeping the sourced preview visually below it. Search and filter editing remain on the Explore route; the paired date/time wheel, selected-location card, Custom Budget's bounded `$10`–`$200` wheel and Age choices after Who retain filter authority. Optional rows put the selected neutral choice first: Flexible for Available For and Budget, and Any for Who and Age. Material user map movement exposes an explicit centered area-refresh control. The persistent coral SponSays action stages that query/filter draft, enters the deciding state immediately and invokes the hidden decision route, which reveals exactly one result with **View Experience** and **Show me another** actions without another search-screen confirmation. Picks uses the sparkle icon, separately lists accepted upcoming plans and performs no discovery; its genuine-empty state retains the title and Explore action without redundant acceptance instructions. Transient recommendation, planning and selected-pin states consume Android back before leaving their owning surface. Shared containers own safe-area, scrolling and keyboard behavior; loading, empty, permission and recoverable provider/persistence states remain explicit.

**Preserved authority**

This is a shell rebuild, not a discovery rewrite. `DiscoveryContext`, `ActivityCandidate`, provider adapters, central eligibility, Result Controls, Decision Policy, finalist validation, the immutable decision clock, exact-place/negation/rejected-place handling, and authenticated persistence retain their existing authority. No database, migration, Edge Function, deployment or credential boundary changes with this decision.

## ADR-000 — Live-only MVP supersedes runtime demo decisions

`codex/mvp-controlled-rebuild` is the current scoped candidate from the reviewed `codex/live-build-soft-coral` baseline. Supabase configuration and an authenticated session are required to enter product routes, and provider discovery stays behind authenticated Edge Functions. Missing configuration, signed-out state, location denial and provider failure must produce honest blocking or recoverable states; none may substitute Adelaide mock candidates.

The SDK 54 Gate 2 branch remains historical evidence. Its proven location recovery, local-first acceptance and one decision clock are already represented in the SDK 57 line, so it is not merged wholesale. `src/mocks/` remains deterministic engine test data, not a runtime data source. Older ADR passages below that describe optional authentication, signed-out demo operation, demo route keys or demo map pins are historical and superseded by this decision.

## ADR-001 — Expo SDK 57 canonical MVP candidate

**Decision**  
Use Expo SDK 57 with React Native 0.86, React 19 and TypeScript 6 for the canonical MVP candidate. Pin Quality CI to Node 22 and npm 10.9.3, and generate the lockfile with npm 10.9.3.

**Reason**  
The modern PR #15 application and its discovery, location, calendar, notification, maps, font, Supabase and routing dependencies now need one supported runtime baseline. SDK compatibility is an automated gate; current physical behavior still requires fresh acceptance on both phone platforms.

**Alternative considered**  
Retaining SDK 54 or merging historical SDK branches was rejected because it would discard or obscure the modern canonical application. Historical SDK commits are compatibility/version references only.

**Future implication**  
Do not generate native `ios/` or `android/` projects for this Expo MVP. Historical SDK 54 or PR #13 device evidence does not transfer; the exact committed SDK 57 live-only SHA needs fresh authenticated iPhone and physical Android acceptance.

## ADR-002 — Historical local-state and mock-data foundation

**Decision**  
Milestone 1 used local React state and curated Adelaide `PlaceCandidate` records. ADR-000 now restricts those records to tests.

**Reason**  
The complete product journey must be testable without credentials or network services.

**Alternative considered**  
Adding Supabase and Places immediately would make the first phone test depend on external setup and failure modes.

**Future implication**  
Later services must normalize their data into `PlaceCandidate`, preserving the UI and recommendation engine boundary.

## ADR-003 — Interpretable scoring with controlled spontaneous sampling

**Decision**  
Hard-filter places, assign an interpretable score, then weighted-sample from one bounded top pool.

**Reason**  
Always selecting rank one becomes repetitive; pure randomness becomes unreliable. Weighted sampling protects quality while allowing useful variation. Spontaneity is a property of SponSays, not a user setting.

**Alternative considered**  
AI selection was rejected for this milestone because ordinary logic is faster, cheaper, testable and does not require a secret.

**Future implication**  
Real history and feedback can be added as scoring inputs without putting ranking logic into UI components.

## ADR-007 — Discovery intent before provider search

**Decision**

Represent the Do input as a typed `DiscoveryIntent` containing the raw query and committed When/Budget/Who/Age session filters. Match supported keywords only against existing mock metadata in Task 4A.

**Reason**

This validates the UX and domain boundary without pretending the local Adelaide dataset is a live search provider. An empty query remains a valid “surprise me” request.

**Future implication**

Task 4B translates the same intent into provider requests. Task 4B.2 replaces the coarse When preference with one canonical local selection encoded as an ISO `requestedDateTime`. Signed-in sessions continue to persist meaningful budget and radius values. Exact requested datetime is deliberately not overloaded into `available_minutes`, and party size is not overloaded into `recommendation_sessions.social_context`; a future focused schema change should add dedicated columns for both. The legacy behaviour column remains non-destructive, receives only the fixed compatibility value, and is never user-facing.

## ADR-004 — No global state package in Milestone 1

**Decision**  
Keep short-lived decision-session state inside its owning screen.

**Reason**  
There is no persisted account or history yet, so a global dependency would add complexity without solving a current problem.

**Alternative considered**  
A state library was deferred until Supabase-backed identity and cross-screen history exist.

**Future implication**  
Introduce the smallest suitable store only when a concrete cross-screen persistence need is proven.

## ADR-005 — Reference-led visual refresh without changing the decision engine

**Decision**  
Adopt the founder-supplied visual reference while preserving one-result recommendation behaviour. The current palette authority is the soft-coral Option 1B reference: teal, sage, peach, warm cream and slate.

**Reason**  
The new reference is a clear visual approval. Its location context, rounded surfaces and concise detail hierarchy make the prototype feel more tangible and production-minded.

**Alternative considered**  
Copying the reference as a fully browsable map was rejected because it would conflict with SponSays’ decision-as-a-service promise.

**Future implication**  
Real map and photo data can replace current code-native placeholders without changing the screens’ information architecture.

## ADR-006 — Supabase boundary with database-enforced ownership

**Decision**

Keep Supabase behind a typed client and Auth provider, show a blocking configuration state when public settings are absent, and enforce all account-data ownership with Row Level Security in the database.

**Reason**

The live MVP requires a secure account boundary. Database policies protect data even if a modified client submits another user's identifier.

**Alternative considered**

Trusting client-side ownership checks was rejected because it creates an avoidable security weakness.

**Future implication**

After a project is linked and the schema is applied, database types should be regenerated with the Supabase CLI. Recommendation persistence remains a separate, explicitly authorized milestone.

## ADR-008 — Non-blocking persistence for signed-in activity

**Decision**

Keep recommendation selection local, then enqueue signed-in persistence behind typed feature services. Client-created UUIDs connect a shown recommendation to its accepted detail route without displaying database identifiers. Signed-out users cannot enter the journey.

**Reason**

Recommendation reveal, replacement, acceptance and directions are the core experience and must not wait for the network. RLS remains the authority for ownership even though the client supplies row identifiers.

**Alternative considered**

Blocking navigation until every database write completed was rejected because a slow or offline connection would make the decision flow unusable.

**Future implication**

The local Adelaide provider can later be replaced behind the existing place model without changing persistence ownership or the Option 1A screens.

## ADR-009 — Authenticated server-side real-place discovery

**Decision**

For authenticated users, route typed place intent to bounded Google Places Text Search (New), while an empty Surprise Me intent reuses the bounded broad Nearby Search groups and eligible Ticketmaster events. Normalize provider records into `DiscoveryCandidate`, then let the existing SponSays engine score and select one.

**Reason**

The Google server key must never reach Expo clients. Google establishes which places exist; it does not make the SponSays decision. Text Search is strongest for explicit intent, while the existing three-group Nearby strategy gives an empty query enough variety for the initial call and replacements without duplicating provider logic. Replacements reuse the same candidate pool, preserving variation and avoiding extra provider calls.

**Failure behavior**

Permission denial stops current-location discovery with recoverable copy and never substitutes coordinates. Current-location time interpretation prefers the server-resolved geographic timezone and falls back to a validated device IANA timezone when that lookup is unavailable. Destination mode never substitutes the device timezone for its verified destination timezone. If neither current-location timezone source is valid, discovery stops with provider-specific recovery copy rather than a no-match message. Provider failures never substitute mock suggestions. Partial provider failures receive provider-specific recovery copy, while a healthy but genuinely empty or hard-filtered pool uses the normal no-match state. Provider health is represented as `HEALTHY`, `DEGRADED` or `UNAVAILABLE` for internal handling.

**Navigation state**

Accepted recommendations are placed in a small in-memory typed cache keyed by the recommendation UUID. The detail route supports live candidates without serializing provider records into a URL. Authenticated recommendations are also persisted for Memories, while the existing non-blocking write queue remains intact.

**Legacy compatibility**

The onboarding route and `profiles.onboarding_complete` remain for backward compatibility, but neither controls entry. Successful authentication and restored sessions reach Do directly; signed-out navigation returns to Welcome. Long-term preferences are optional personalization in Me → Settings.

## ADR-010 — Concrete local decision time and bounded candidate reuse

**Decision**

Represent the committed When filter as one ISO `requestedDateTime`, created from the device's local date and time. Request at most 20 Google candidates once per material discovery key and reuse that pool for up to eight replacements.

**Reason**

One canonical datetime prevents coarse and exact time values from drifting apart. A key covering auth identity, normalized query, datetime, budget, party size, radius and location prevents stale pools while keeping replacement API cost bounded. Rejected provider IDs remain excluded, allowing an initial recommendation plus as many as eight distinct replacements when enough suitable candidates exist.

**Provider limitation**

Google `openNow` is sent only when the selected time is genuinely near the current device time. A future datetime is context, not proof that a place will be open then. Exact session-datetime persistence and robust future-hours evaluation remain explicit follow-up schema and availability work.

## ADR-011 — Planned lifecycle and nearby exploration

**Decision**

Keep the existing Do, Around Me, Memories and Me tabs. Planned is a first-class stack destination linked from the accepted state, Memories and Me. An accepted recommendation becomes a private `planned_experiences` record at the exact requested datetime; only a completed plan becomes a Memory. Acceptance is cached in memory first, then persisted to the authenticated account.

**Calendar and reminders**

Calendar and notification permission requests are contextual button actions. Native APIs are isolated behind small injectable gateways, calendar event IDs prevent duplicate creation, and reminder IDs are cancelled before rescheduling or closing a plan.

**Explore map**

Explore uses `react-native-maps` with the Expo Go platform-native renderer—MapKit on iOS and Google Maps on Android—and a separate JWT-protected `discover-nearby` Edge Function backed by Places Nearby Search (New). It does not force the Google renderer on iOS. The native map is not mounted until current device location resolves; its immutable initial region is that resolved, latitude-adjusted approximately 1 km-radius viewport, avoiding the renderer's global default and an asynchronous recenter race. An explicit current-location control reacquires the authoritative device coordinates, returns to the same approximately 1 km radius and reloads live supply for that viewport. MapKit retains its modern native marker artwork rather than substituting its legacy pin view; when iPhone reports native annotation selection, the supported marker ref immediately clears that native selection while SponSays retains the coral app state. Android retains its native Google pin. Both keep stable marker keys and coordinates, change only blue to coral on selection and recentre at the existing zoom. Android receives the reference-aligned custom style with warm land, white/Mist roads, pale green parks, pale blue water and hidden POI/transit/parcel clutter. Buildings, indoor details and traffic overlays stay off. This basemap layer must not modify the native candidate-marker layer. The map has one lightweight query field and the shared filter sheet, but neither mutates the pin supply or creates a second recommendation pipeline; they stage context for the canonical SponSays action. Meaningful viewport movement settles through a bounded debounce before refreshing a mixed, capped marker pool. Explore requires authentication and never substitutes mock pins. Google Places records stay normalized as shared candidates; the app displays Google Maps attribution and preserves provider source URLs.

Around Me and blank current-location Do share the bounded broad Nearby groups and current event source. Do reserves that map-source supply before semantic extras, then applies the normal hard filters, Result Controls, Decision Policy and finalist validation to return exactly one recommendation. Typed queries remain intent-specific and map interaction never becomes the Do product model.

Authenticated PLACE and ACTIVITY pins require `currentOpeningHours.openNow === true`. The provider normalizer enforces this for Around Me requests, and the client service plus map merge/cache boundary repeat the check defensively. Closed and unknown-opening places are omitted. EVENT candidates remain governed by their verified schedule and event horizon rather than venue opening status. The ten-minute viewport cache is unchanged and every cache read is filtered through the same visibility rule.

**Release gates**

The planned-experience migration and new Edge Function are repository changes only until explicitly reviewed and deployed. Standalone Google-map builds require platform-restricted Maps SDK keys; the existing server Places key remains only in Edge Function secrets. Expo Go needs no additional map setup for physical testing.

## ADR-012 — Destination-local discovery and scheduled events

**Decision**

Represent When as a local calendar date, local clock time, IANA destination timezone, and resolved UTC timestamp. A typed location selection is either current location or a resolved destination with coordinates, Google place ID, label and timezone. Changing any destination, datetime, availability, query, budget or party input changes the candidate-pool key.

Normalize discovery into a tagged `PLACE | EVENT | ACTIVITY` union. Google Places provides places and venues; Ticketmaster Discovery API v2 provides scheduled events. Both feed the same hard-filter, scoring and controlled-selection pipeline, which still returns one recommendation.

**Security and provider boundaries**

Authenticated, bounded Edge Functions perform city-only Google autocomplete/details/timezone lookup and Ticketmaster event discovery. `GOOGLE_PLACES_API_KEY` and `TICKETMASTER_API_KEY` remain Supabase secrets. The app receives normalized data, never provider keys, and no function accepts an arbitrary upstream URL.

**Time confidence and planning**

Google venue metadata confirms a place exists but does not prove an event is scheduled. Ticketmaster event timestamps carry high scheduled-time confidence. Event eligibility requires a future overlap with the selected availability window. Accepting an event preserves its verified start and optional end for Planned, calendar and reminders; places continue to use the chosen time plus an estimated/default duration.

**Future sources**

`EventSourceAdapter` is the seam for official APIs, partner feeds, public RSS/Atom or ICS, and approved structured feeds. It is not a generic scraper. Eventbrite, Meta and other social sources require official authorization and are not implemented.

## ADR-013 — Shared decision-first visual system

**Decision**

Use Expo-bundled Inter weights and central typography, control-height, radius, spacing, colour and shadow tokens. Shared buttons, inputs, chips, cards, metadata pills and navigation consume those tokens before screens add justified layout exceptions.

**Reason**

The founder-approved direction combines the established compact proportions and Option 1 palette with a map-first Explore home. A 30/27/20 px heading hierarchy, 54 px primary controls, 46 px secondary controls, 50 px inputs and restrained elevation keep the interface legible over the map. Central semantic tokens map Location Blue `#5BA7FF`, Warm Cream `#FFF6E6`, Ink `#1F1F23`, Action Coral `#FF6B57` and Mist `#E6E9EE` across the application. Every solid coloured button uses white labels, loading indicators and inline icons; this includes the exact Action Coral fill and solid Location Blue or Ink controls. Implementation must not darken or otherwise substitute the approved fills to achieve this pairing without explicit founder instruction. Pale tinted selection chips, including every selected filter category, use the shared blue selected border/background with legible dark text; Budget must not introduce a lower-contrast alternate selected state. Informational pills and white/cream or outline-only controls remain supporting surfaces. The supplied reference governs the Explore hierarchy without authorizing numeric scores or multi-result recommendation browsing.

**Future implication**

New screens should extend the shared tokens rather than introduce one-off type or control sizes. Product behavior, provider architecture and the one-result recommendation flow remain independent of this visual layer.

## ADR-014 — Global discovery context and optional Maps intelligence

**Decision**

Resolve one immutable `DiscoveryContext` per candidate-pool session. It owns the explicit CURRENT, DESTINATION or MAP_VIEWPORT mode; search center; label; place ID; timezone; NOW/FUTURE mode; requested instant; query; and committed filters. Google structured discovery and Ticketmaster consume that context through provider interfaces before every source converges on `DiscoveryCandidate`.

Maps semantic grounding, route intelligence and environmental context are disabled interfaces, not claimed capabilities. They may enrich the same candidate pipeline later without entering screens or replacing deterministic hard filters. Straight-line distance remains the MVP ranking input; Task 4C may add bounded travel-time feasibility.

**Reason**

Keeping location and time together prevents a selected destination from being replaced by device coordinates or timezone during Apply, cache invalidation, replacement, persistence or planning. Provider adapters also prevent the recommendation engine from coupling to Google endpoints.

**Cost and eligibility**

Task 4B.10 adds no provider calls. Semantic, Routes and weather adapters remain disabled. The exact current/future call budgets and hard-versus-soft signal contract are documented in `docs/discovery-intelligence.md`.

## ADR-018 — One-clock finalist validation and identity retention

**Decision**

Capture one immutable `discoveryNow` for each request and pass it through provider context, hard eligibility, selection and finalist validation. Retain each already-acquired live `ActivityCandidate` alongside its normalized recommendation candidate. After selection, capture the chosen canonical identity, call the PR #15 final-validation boundary only for that finalist and reject invalid, changed or stale results.

**Reason**

Multiple clocks can disagree at an opening or event boundary. Reacquiring a finalist can change identity, cost another provider call or silently substitute a different recommendation. The selection promise is one evidence-addressable activity, not whichever candidate is convenient after validation.

**Consequences**

Final validation makes zero provider calls in the mobile pipeline, never substitutes another candidate and fails closed on identity mismatch or malformed guards. Mock candidates remain test-only and never cross the live finalist-validation boundary or claim verified/approved evidence. Request generations and auth-keyed screen lifetimes discard stale results. Authenticated persistence is ordered session → shown → reject/accept, validates the expected user at execution time and does not block reveal. Around Me commits acceptance locally before remote persistence and retains map state across location/provider failures.

## ADR-019 — Preserve Explore beneath the one-result reveal

**Decision**

Launch Explore's staged SponSays request on a top-level transparent modal route that reuses the canonical decision screen and engine. Keep the Explore tab mounted underneath, blur and lightly dim it, and contain deciding, one-result, empty and recoverable-error states in one accessible cream window. Closing or Android back invalidates the active request and pops the modal. Acceptance replaces the modal with the existing experience route.

**Reason**

The founder reference calls for the recommendation to remain visually anchored to the map rather than appearing as an unrelated full-screen destination. Preserving the mounted route also restores the exact viewport, query, filters, pins and selection on dismissal without duplicating map or discovery state.

**Consequences**

The presentation boundary gains Expo Blur, but provider acquisition, `DiscoveryContext`, `ActivityCandidate`, eligibility, Result Controls, Decision Policy, finalist validation, the immutable clock, replacement limits and persistence remain unchanged. The result is still exactly one recommendation with no numeric score or browseable list. Physical blur quality, window fit and dismissal behavior remain a founder-device acceptance gate.

## ADR-020 — Evidence-led age suitability

**Decision**

Add Age to the committed discovery filters after Who with the visible choices `Any`, `0–12`, `13–17` and `18+`. `Any` is the default. The existing internal kids, teens and adults cohort values remain stable compatibility identifiers beneath those numerical labels. The selection belongs to the existing `DiscoveryContext`, cache identity, provider-only blank-query intent and central eligibility/Result Controls path; it does not create another provider or candidate pipeline.

For 0–12 and 13–17, hard exclusion uses only provider classifications for adult-oriented place categories or explicit `18+`, `21+` and adults-only event classifications. Names, descriptions and marketing prose cannot establish an age restriction. 18+ and Any retain otherwise-eligible candidates, while provider intent may favor the selected audience.

**Reason**

Age should materially affect one-result discovery without inventing legal admission rules or presenting unsourced safety claims. Conservative evidence-led filtering keeps unknown facts unknown and preserves usable live supply.

**Consequences**

Changing Age invalidates candidate and recent-context identity. No persistence schema, Edge Function request contract, provider-call budget or credential boundary changes. Physical-device testing must confirm the new controls, default and representative live results.

## ADR-021 — Approved web evidence and environmental safety

Location-aware web discovery is a bounded provider adapter, not a crawler. In `MVP-1.3.0` the server owned an approved-domain/locality scope while the client registry retained authority, legal-use and provenance policy. ADR-022 supersedes only that narrow acquisition scope: global leads are classified ActivityCandidates, but remain non-recommendable. The established entity resolution, temporal verification, Result Controls, Decision Policy and selected-finalist validation remain the only path to one recommendation.

Weather is a server-side environmental evidence provider. The mobile client never holds the commercial provider key. Solar-light classification is deterministic from candidate coordinates and the immutable requested instant. Result Controls fail closed for exposed outdoor supply when weather is missing, precipitation or severe weather is present, or light is unsafe; the selected finalist is checked again. Lighting and shelter exceptions require retained authoritative structured evidence and cannot be inferred from prose, user intent or model output. See `docs/source-and-environmental-policy.md` and `docs/production-readiness-gates.md`.

## ADR-022 — Broad discovery with classified evidence and bounded revisits

Worldwide spontaneity requires location-grounded search breadth, but breadth cannot grant factual authority. `discover-web` therefore searches broadly from a verified coarse locality while retaining its existing one-request/eight-lead/three-inspection/size/redirect/time limits and SSRF controls. Every returned page becomes a non-recommendable `ActivityCandidate` classified as authoritative, corroborated, discovery-only or signal-only. Discovery-only and signal-only pages never establish event facts. One approved corroborated source is insufficient; two independent matching approved sources may promote a resolved event. All promoted events still traverse the canonical entity, temporal, Result Controls, Decision Policy and selected-finalist gates.

Completed plans are the existing private record that an activity was done. Their exact provider identities are excluded by central eligibility, except for at most one deterministic revisit identity on approximately one in ten user/locality/date contexts. This exception is only a novelty control and cannot bypass safety or availability. The existing RLS-backed table is reused; no migration, alternate candidate pipeline or long-term raw web storage is introduced.

## ADR-023 — Search-first Explore and separate Around Me

**Decision**

Explore is the authenticated landing tab for the existing search field, shared filters and single SponSays action. Around Me is a separate tab for the existing live native map, approximately 1 km initial/current-location viewport, explicit moved-area refresh, selectable pins and selected-finalist validation. Picks replaces Saved in the tab bar; the existing completed-experience screen moves beneath Me as a Saved entry. This supersedes only the earlier map-first Explore navigation and presentation decisions, not their discovery, decision or safety contracts.

**Reason**

The founder wants spontaneous one-result discovery to start from a simple prompt rather than from a map. The map remains available for spatial exploration without duplicating search, filters or the decision CTA on that tab.

**Consequences**

Authenticated entry and home-return links target Explore. The existing Do engine remains the only search/filter recommendation path; moving the map does not change `ActivityCandidate`, provider acquisition, Result Controls, Decision Policy, finalist validation, persistence or credentials. Around Me's pin-to-plan path remains governed. The Saved entry preserves the existing completed-experience content; it is not a newly implemented bookmark feature. Physical iOS/Android navigation, map framing and result-flow acceptance remain open gates.

## Blank Explore AI web discovery pilot

The default-off `EXPO_PUBLIC_AI_WEB_PILOT` flag selects a web-only blank Explore arm. Typed searches, guest sign-in, Around Me and the default blank-search arm keep their existing routes. The pilot uses the selected location and a single destination-local decision window. It calls the authenticated `discover-web` function once, then uses the existing Brave Search and approved page inspection code.

The Edge Function requires both `AI_WEB_PILOT_ENABLED=true` and a reviewed server-side extractor before spending anything. No model adapter is configured in this build. Automated tests inject recorded-shape model responses and HTML at the server boundaries. The mobile app receives the same safe evidence envelope as the existing web evidence path.

The budget is two Brave calls with up to four leads each, three distinct approved landing pages total, and one extraction call. Existing page timeouts and redirect caps apply. The extractor receives up to 5,000 bytes of serialized factual evidence and must enforce a 6,000-input-token ceiling and 512-output-token ceiling. SponSays checks the response limits and binds every accepted citation to a supplied page and record. The model may identify a scheduled activity or an event. The title, location, hours, availability and citation all come from the retrieved record.

The first pilot supports explicit scheduled admission, including guided activities such as tours and workshops. It requires offset-bearing opening and ending times for the session, a matching city and country, coordinates, scheduled status and explicit in-stock evidence. Conflicting hours, status, availability or venue facts among inspected matching records withhold that occurrence. Walk-in venues and recurring opening-hours inference are outside this pilot. The existing source registry currently has approved scope in Adelaide and South Australia. Other locations retain their own resolved time zones and return no pilot recommendation when approved evidence is unavailable.

SponSays applies its existing eligibility, distance, suppression and finalist controls. Pilot records are treated as exposed when shelter evidence is absent. Daylight and authoritative weather must support the start time. The existing decision engine picks at most one candidate and runs finalist validation only for that selection. An empty decision tells the user that SponSays could not verify an activity or event.

### Pilot cost measurement

The server emits per-request search, inspection, model-call and token counts without logging the query, location or evidence. Missing model usage after an attempted call is recorded as unknown. Count a successful recommendation only after finalist validation. For a matched live sample, run the same location, filters and decision instant through the default and pilot arms. Subtract total baseline spend from total pilot spend and divide by the extra verified reveals. Include spend on unsuccessful searches. Report the ratio as unavailable when usage is unknown or there is no positive increase in verified reveals.

The paired web fixture yielded one extra verified reveal from two search calls, two inspected pages and one simulated extraction with 420 input and 60 output tokens. The fixture billed $0. Live incremental cost requires a provider-approved, billed comparison.

Supabase documentation for the authenticated request boundary is available in [Securing Edge Functions](https://supabase.com/docs/guides/functions/auth).
