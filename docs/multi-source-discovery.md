# Multi-source discovery

SponSays is building an activity-intelligence pipeline, not a provider directory. Every source must converge on one provider-independent candidate model, and the recommendation engine must continue returning one choice without provider-specific ranking branches.

## Canonical pipeline

The target flow is:

```text
source discovery
→ ingestion
→ extraction
→ normalization
→ verification
→ entity resolution and deduplication
→ live status
→ safety and legal checks
→ recommendation scoring
→ final validation
→ one SponSays choice
```

Raw search results, pages, user-submitted links and social signals are leads only. They remain `DISCOVERY_ONLY` or `NEEDS_VERIFICATION`; they cannot become recommendations merely because a parser extracted plausible fields.

The recommendation transaction is designed as:

1. Load the global `DiscoveryContext`.
2. Retrieve a bounded candidate pool from enabled sources.
3. Normalize each source record into `ActivityCandidate`.
4. Resolve identities and deduplicate evidence.
5. Remove hard-invalid candidates.
6. Refresh stale volatile facts only where policy requires it.
7. Verify availability.
8. Apply safety and legal checks.
9. Rank eligible candidates.
10. Build a bounded probability distribution.
11. Draw one candidate.
12. Run final validation on that finalist.
13. Return one SponSays choice.

Illegal, unsafe, blocked, closed, expired, cancelled and explicit user-constraint violations remain hard gates. Personal fit, context fit, novelty, quality, freshness, scarcity, trend and serendipity are future soft ranking signals; this task does not choose permanent weights.

## `ActivityCandidate`

`ActivityCandidate` is the canonical intelligence record. It supports an optional canonical identity; place, activity or event kind; content; venue and coordinates; time; commercial facts; attributes; provenance; field confidence; freshness; scarcity; verification; legal status and future ranking signals.

Incomplete source leads are valid in the canonical layer because unknown stays unknown. Today’s stricter `DiscoveryCandidate` remains the UI and recommendation-engine contract. Existing normalized Google and Ticketmaster records map into `ActivityCandidate` and retain their original `DiscoveryCandidate` for compatibility. Only a verified, legally approved, `RECOMMENDATION_ELIGIBLE` canonical record with that normalized recommendation record may cross back into the current engine. This avoids a competing model universe and avoids a destructive screen refactor.

## Global discovery context

Every provider consumes the same `DiscoveryContext`. `CURRENT`, `DESTINATION` and `MAP_VIEWPORT` location modes and `NOW` or `FUTURE` timing remain global inputs. Providers do not create their own location, timezone, filter or cache identity. Adelaide, Melbourne, London, New York and Tokyo require source-registry configuration, not city-specific recommendation logic.

The development-only global harness validates this separation across 14 cities. Do/Search resolves destinations through Google Place identity and structured geography. Around Me remains physical CURRENT location, with remote checks injecting a resolved coordinate as a simulated device location into the shared production acquisition coordinator. Around Me does not consume web search or destination UI, and web search never receives its exact coordinates. Full architecture and physical acceptance steps are in [global-location-validation.md](global-location-validation.md).

## Provider adapters

The shared `DiscoveryProvider` contract owns an ID and `SourceDefinition`, searches with the global context and common bounded options, normalizes raw records, reports source confidence, and may later fetch or refresh an individual record.

Working wrappers:

- `GooglePlacesProvider` delegates to the existing Google Maps intelligence provider.
- `TicketmasterProvider` delegates to the existing Ticketmaster event intelligence provider.

Both are lazy wrappers around existing calls. They do not add provider requests, alter Edge Function payloads or move credentials into the client. `searchDiscoveryProviders` isolates failures with `Promise.allSettled`, so a Ticketmaster outage does not discard healthy Google candidates.

Prepared contracts:

- `StructuredEventProvider`
- `TourismProvider`
- `WebDiscoveryProvider`
- `UserSubmissionProvider`

Only the interfaces and safe parser foundation exist. They are not live providers. Future implementations must use approved APIs, partner feeds, permitted structured pages, official websites or explicitly approved source links. There is no arbitrary URL-fetch endpoint or unrestricted crawler.

## Source registry

`SourceDefinition` records source ID, name/domain, source class, optional region/country/city, categories, access method, authority, enabled state, relative priority, optional refresh/parser/reliability/health metadata and legal usage status.

`MarketCapability` sits beside this registry and records evidence-backed provider availability by optional country/region/locality. It defaults to `UNKNOWN`; it neither invents provider coverage nor replaces source authority, legal status, categories or Result Controls. See [global-platform-portability.md](global-platform-portability.md).

Access classes include official API, partner API, structured web, official website, tourism, social signal, user submission and merchant submission. The active MVP registry enables only Google Places and Ticketmaster. Official structured-event and tourism definitions are prepared but disabled pending approved sources, ingestion and legal review.

Source authority classes are official organizer, official venue, ticketing, tourism, Google, trusted web, blog, social, user-generated and unknown. Registry priority is relative routing metadata, not a permanent truth score. Task 4E Result Controls can later enable or disable a source and configure reliability, refresh windows, authority policy, minimum confidence and source priority.

## Field-specific authority and confidence

One provider is not authoritative for every fact. Authority order is field-specific:

- Event dates and times prefer official organizer, official venue, ticket provider, tourism, Google, then lower-authority web/social/user evidence.
- Location prefers Google and official venue evidence, followed by organizer, ticketing and tourism evidence.
- Opening status prefers Google’s current opening information and official venue evidence.
- Price and availability prefer official organizer/ticketing/venue evidence.
- Popularity and trend will eventually use reviews, booking velocity and verified trend signals, not factual inventory claims from social posts.

`FieldConfidence<T>` stores a value, confidence, source ID and optional verification time. The initial fields cover venue, location, start time, end time, availability, price, opening status and dietary attributes. Screens do not consume wrappers yet. The verification engine selects by field-specific authority and then confidence; independent agreement can increase confidence without discarding any evidence.

This lets one canonical candidate strongly trust an official organizer for time while independently trusting Google for coordinates or current opening status. Uncertain ticket availability can remain lower confidence even when venue identity is strong.

## Provenance

`ActivitySourceEvidence` records source ID/type/name/authority, external ID or URL when known, retrieval/publication time, confidence and fields supported. Canonicalization retains multiple evidence records instead of erasing secondary sources.

For a conflict such as a blog saying Friday and an official organizer saying Saturday, the official time wins and the blog remains provenance. Conflict resolution is deterministic and authority-based; there is no AI-generated factual arbitration.

## Entity resolution and deduplication

The `EntityResolution` seam compares normalized name alongside independent signals: provider IDs, coordinates, address, source hostname, venue and event datetime. Name alone is never enough. Corroborated Google, ticketing, official and tourism records can become one canonical opportunity with multiple provenance entries.

Different scheduled opportunities at the same venue remain distinct. “Comedy at 7 PM” and “Music at 9 PM” do not merge merely because coordinates and venue match. The current runtime’s conservative provider-ID deduplication remains unchanged while this canonical layer matures.

Google remains an important future factual venue backbone for place identity, coordinates, business state, address, website and opening status. This foundation does not automatically make extra Google verification calls.

## Structured events and tourism

`schemaOrgEventParser` extracts offline `schema.org/Event` data for approved inputs: name, bounded description, start/end, status, location/geo, address and offers. It accepts single objects, arrays and `@graph`, preserves source-level temporal evidence and defaults structured web events to `FIXED_START`. Tests cover valid, cancelled, missing-datetime, missing-venue/geo, paid/free events, malformed blocks, conflicts, unsafe booking links and requested-window failures. Missing facts remain unknown; cancellation is hard-invalid; incomplete events need verification.

The parser does not fetch pages. Task 4F.1C adds a separate server-only inspection boundary: Brave discovers the current lead set, `discover-web` inspects at most three server-selected HTTPS pages, and returns only sanitized structured Event facts. That boundary performs target/redirect/DNS checks, timeout/content-type/byte limits and deterministic JSON parsing; it never returns HTML or accepts a caller URL. The application parser then normalizes facts into `ActivityCandidate`, existing entity resolution and field authority canonicalize them, and existing temporal consistency verifies occurrence evidence against `ResolvedTimeWindow`.

Source extraction is not source approval. Unknown Brave domains stay `UNKNOWN`/`REVIEW_REQUIRED` and cannot become recommendation eligible. Approved structured feeds, trusted official websites, tourism bodies, council calendars, cultural listings and museum feeds require explicit registry/legal policy. 4F.1C remains transient evidence infrastructure and does not connect web candidates to normal recommendations; 4F.1D owns controlled participation through Result Controls and the later decision/final-validation stages.

## Freshness and scarcity

Every canonical candidate carries retrieval time plus optional last-verified and source-modified times. Freshness policy can later distinguish a volatile event tonight from a permanent venue and decide which finalist needs refresh.

Scarcity supports one-off, tonight-only, weekend-only, temporary, seasonal, recurring, permanent and unknown opportunities. Existing event scarcity behavior remains intact. A limited opportunity may receive a bounded probability boost only after eligibility; it cannot revive expired, cancelled, unsafe or unavailable candidates. Task 4E owns permanent weight configuration.

## Experience and source diversity

Experience-family diversity and source diversity are separate. A Google restaurant and Google museum may be diverse experiences even though they share a provider. The `SourceDiversityPolicy` hook can later apply a bounded penalty when recent choices overuse one source, protecting the mix of independent businesses, temporary events, free activities, public spaces and local discoveries. The foundation does not change current ranking weights.

## Provider health and fallback

Provider health supports `HEALTHY`, `DEGRADED`, `UNAVAILABLE` and `MISCONFIGURED`, with provider ID and optional success/failure, count and latency metadata. This is a contract, not a monitoring platform. Providers fail independently and alternate verified candidates may continue. SponSays never lowers verification, safety or legal gates merely to return something.

## Two-stage availability and final validation

Stage 1 candidate generation asks whether a record appears eligible using current normalized facts. Stage 2 runs `FinalRecommendationValidator` immediately before returning the one selected finalist. The hook can later recheck volatile opening, event, ticket, reachability, route, weather, block or safety facts.

The existing `ActivityCandidate` path now captures a provider-independent, immutable finalist identity snapshot before that selected-finalist hook runs. It binds candidate kind; any established canonical, activity and event-occurrence identities; source IDs and available external-ID/URL record locators; venue ID/name; event start/end/timezone; and the selected title, category, coordinates, address and tags. Existing normalized scheduled-event IDs are retained as their occurrence identity; no compound or fallback identifier is generated. Optional facts are omitted when unknown rather than synthesized. Snapshot arrays and nested plain records are cloned and frozen, so later provider-input mutation cannot rewrite what was selected.

When a caller supplies a previously selected snapshot, the pipeline runtime-validates it and compares the selected candidate against it before invoking the validator. After validation or refresh, it compares that same selected candidate against the same snapshot again. A malformed snapshot—including unsafe source-record URLs, malformed Unicode text, impossible timestamps, invalid timezones or reversed timing—fails with `INVALID_FINALIST_GUARD` and the exact field; a kind, identity, occurrence, venue, timing, source or guarded-fact change fails with `FINALIST_CHANGED` plus the mismatched field. Source-record URLs must be absolute credential-free HTTPS URLs, while valid Unicode and vendor identifier formats remain supported. The boundary never substitutes another candidate or repairs conflicting facts. Existing verification, eligibility, legal status, Result Controls and Decision Policy remain authoritative before this identity check.

This task provides deterministic local hard-invalid checks and the selected-finalist refresh seam. It does not double-call every provider for every candidate. Task 4C decides when a live refresh is worth its latency and cost.

The canonical SDK 57 MVP wires this boundary into Do without reacquisition. The request captures one immutable `discoveryNow`; provider context, eligibility, selection and `finalValidate` receive that same instant. Already-acquired live candidates retain their matching `ActivityCandidate` through the recommendation engine. After one candidate is selected, its canonical identity is captured and only that finalist is passed to `finalValidate`. The boundary performs no provider request, never chooses a replacement and is ignored if its request generation has gone stale. Invalid guards or any identity mismatch fail closed.

The signed-out Adelaide fixture takes a separate, explicit demo path. Its source is `demo`, verification is at most `PARTIALLY_VERIFIED`, recommendation status remains `NEEDS_VERIFICATION` and legal status stays `UNKNOWN`; it is never reported as verified live evidence or an approved source.

## Social sources are trend sensors

There is **no unrestricted Instagram, TikTok or Facebook scraping**. Social content is not factual activity inventory. A future approved integration may emit a `TrendSignal`—entity lead, mentions, velocity, engagement, observed time and confidence—which must then pass ordinary extraction, entity resolution, authoritative verification, eligibility, safety and legal checks.

Supported future pathways may include venue-connected accounts, venue-submitted URLs, user-shared URLs, ordinary permitted web-discovery signals and approved commercial integrations. There is no CAPTCHA, paywall, login or robots/terms bypass.

## Share-to-SponSays and merchant network

`UserSharedDiscovery` reserves a domain record for a user-shared URL and its verification lifecycle. A future iOS share extension may accept a link from Instagram, TikTok, Safari, Chrome or Facebook, treat it as a candidate lead, verify it and optionally learn a preference signal. No share extension is implemented now.

`MerchantSubmission` reserves a verification lifecycle for future approved business submissions. There is no merchant publishing portal, commercial partner onboarding or `business.sponsays.com` implementation in this milestone.

## MVP and later phases

Live today:

- Google Places through authenticated Supabase Edge Functions
- Ticketmaster through an authenticated Supabase Edge Function
- credential-free local Adelaide demo data for signed-out use

Architecture only today:

- approved official structured event pages
- tourism, council and destination sources
- curated/manual registry expansion
- web-discovery leads
- user/admin-submitted source links
- social trend signals
- merchant submissions

Staged provider roadmap:

- **MVP:** Google Places, Ticketmaster, approved official structured events, tourism/official sources and curated registry.
- **V1.1:** Booking Attractions only if legitimate production access is available. Not implemented.
- **V1.2:** Expedia Activities only when partner access is available. Not implemented.
- **V1.3:** approved social trend discovery. Not implemented.
- **V1.4:** Share-to-SponSays. Not implemented.
- **V2:** merchant publishing network. Not implemented.

Task 4F implements approved structured feeds, trusted websites, web search, verification and event ingestion against these contracts. Task 4C owns practical availability and arrival feasibility. Task 4D attaches trust, blocking and safety signals to canonical candidates. Task 4E configures authority, confidence, freshness, scarcity, source diversity and provider controls.

## Persistence, calls and security

This foundation is TypeScript/domain infrastructure. It adds no database tables and requires no migration. A persisted source registry can wait until sources need operational administration; creating empty long-term tables now would be premature.

It adds zero live provider calls per recommendation. Existing Google and Ticketmaster function behavior and payloads are unchanged, so no Edge Function redeployment is required.

Provider secrets remain server-only. There is no arbitrary proxy, unrestricted URL fetch, social scraper, or new client credential.
