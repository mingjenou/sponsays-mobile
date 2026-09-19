# Search intelligence foundation

Task 4F.1A introduced the offline, dependency-injected planning layer. Task 4F.1B adds the first live, authenticated web-search gateway without changing the Do screen or bypassing existing candidate verification and recommendation rules.

## Existing architecture reused

- `DiscoveryContext` remains the only authority for location mode, search centre, destination identity, timezone, requested datetime, filters and search mode.
- `ActivityCandidate` remains the provider-independent candidate model. Search results are deliberately weaker `DISCOVERY_LEAD` evidence records.
- Google Places, Ticketmaster, structured event, tourism and future web provider adapters remain behind the existing provider contracts.
- Existing entity resolution and field-authority verification continue to merge and verify candidates.
- Existing eligibility, final validation and recommendation selection remain the only path into a user-facing SponSays decision.

The conceptual boundaries are:

> SEARCH ENGINE finds candidate evidence.
>
> ACTIVITY INTELLIGENCE determines candidate.
>
> ELIGIBILITY safe/real/available.
>
> DECISION worth now.

## M1 search-intelligence layer

The isolated `src/features/discovery/searchIntelligence/` layer provides:

1. deterministic temporal and intent resolution;
2. controlled query expansion and date-scoped planning;
3. QUICK, NORMAL and DEEP execution budgets;
4. intent-aware freshness and current-state verification requirements;
5. an evidence-only web search gateway contract with mock and disabled implementations;
6. query-level coverage/confidence and saturation;
7. bounded planner recovery; and
8. explicit temporal consistency outcomes.

`ResolvedSearchRequest.discoveryContext` references the existing context object. It does not create another coordinate, location or timezone model. `LocalExperienceSignals` is only an M2-compatible interface seam; M1 does not rank local experiences.

## Temporal resolution and precedence

Natural-language phrases are converted to absolute windows using `DiscoveryContext.timeZone` and the existing `resolveZonedDateTime` machinery. Supported M1 language includes now, next two hours, today, tonight, tomorrow, this afternoon/evening, next weekday, weekday ranges, this weekend, after dinner and before 10pm. Multi-day ranges remain separate per-day windows so event discovery can issue date-scoped queries.

Remaining-day expressions clamp their start to the current destination-local instant. An already-passed expression returns `WINDOW_ALREADY_PASSED` with no invalid window or provider query. On Sunday, `this weekend` means the remainder of Sunday rather than the following weekend. Date-scoped provider queries remove only the resolved temporal phrase, retaining semantic phrases such as `night market`.

Precedence is observable:

- `QUERY_TIME`: the query supplies the active time and does not conflict with an explicit filter.
- `FILTER_TIME`: an explicit future When filter supplies the time.
- `CONFLICT`: query time and explicit filter time disagree. The filter stays authoritative and both interpretations are retained in diagnostics.
- `INHERITED`: no query time or explicit future time was supplied, so the existing context window is used.

The destination timezone is authoritative. Device timezone is not substituted for destination requests.

## Budgets and recovery

Budgets cap queries, provider operations, web searches, verification calls and elapsed-time targets. M1 ships fixed QUICK, NORMAL and DEEP profiles. The orchestrator cannot fan out beyond the selected profile.

Recovery is planner-level and bounded: widen terms, add alternate source classes, then prefer official sources. It does not duplicate provider adapter retries or the existing Do recommendation recovery. Saturation stops searching once time-window, intent, query, source and freshness coverage are sufficiently strong.

Geographic recovery carries `WIDER_WITHIN_PRODUCT_CAP` as structured query metadata. It reuses `DiscoveryContext` and the existing product cap; no coordinates or competing radius policy are copied into the planner.

## Freshness and current-state verification

Live or time-sensitive intents—including What's On, right now, live music, limited-time, markets, sports and nightlife—require live verification before any eventual recommendation. Stable place discovery can use a longer freshness window, while future event discovery uses proportionate current-day or recent-source policy without weakening final verification. Retrieval time proves only when SponSays found a page: for live/current-state confidence, undated content is not promoted as fresh. Publication date is freshness evidence only; it is never treated as an event occurrence date.

Event provenance optionally retains each source's supported `startTime` and `endTime`. Entity resolution preserves distinct evidence while the existing field-authority order still selects the canonical value, allowing temporal consistency checks to report genuine lower-authority disagreements.

Temporal validation never silently repairs conflicts. It returns `CONSISTENT`, `CONFLICT`, `INSUFFICIENT_EVIDENCE` or `OUTSIDE_REQUEST_WINDOW` for downstream verification.

## Brave live-search boundary

Brave Search is the first provider because its ordinary structured web results provide a bounded source-discovery seam without requiring AI answers or summaries. `SupabaseWebSearchGateway` invokes only the authenticated `discover-web` Supabase Edge Function. The Brave endpoint, `X-Subscription-Token` header and `BRAVE_SEARCH_API_KEY` stay server-side. `WEB_SEARCH_PROVIDER=brave` is an optional server selector; there is no `EXPO_PUBLIC_` search secret.

The Edge Function accepts only one bounded planned query, its resolved time window, freshness requirement, geography strategy and coarse locality. It rejects arbitrary URLs, headers, credentials, coordinates, pagination and result counts above 10. JWT verification is enabled in Supabase configuration and the function also validates the signed-in user. The upstream request times out after at most eight seconds and is never retried inside the provider adapter; planner-level recovery remains bounded by `SearchBudget.maxWebSearchCalls`, `maxQueries` and `maxLatencyMs`.

Provider freshness translates as follows: `LIVE` and `CURRENT_DAY` use Brave `pd`, `RECENT` uses `pw`, and `STABLE` uses `pm`. Page freshness is evidence about the page only. It does not establish when an event occurs, and retrieval time is never copied into publication time.

Brave responses normalize only into transient `DISCOVERY_LEAD` records. Unsafe, malformed, localhost and private-network URLs are rejected. A result with no genuine provider publication date remains undated. Raw results and leads are not written to Supabase, AsyncStorage, recommendation history, favourites, planned experiences, caches or analytics. They exist only for the in-memory discovery/verification operation.

## Privacy-safe locality

`DiscoveryContext` remains authoritative for coordinates and timezone. It now permits optional coarse search metadata—locality, region and verified ISO country code—without introducing a competing location model.

For current physical location, the live gateway resolves city/region/country only when web search is explicitly invoked. It reverse-geocodes already-authorised device coordinates with Expo Location and keeps only a short-lived in-memory coarse value. It never requests permission as part of this resolution, persists the raw reverse-geocode response, or sends exact coordinates to Brave. A literal unresolved `Current location` fails safely with `LOCALITY_UNAVAILABLE`; Google Places and Ticketmaster remain independent and usable.

For destination mode, the existing Google Places (New) Place Details request includes the current `addressComponents` field. Structured `locality`/`postal_town`, `administrative_area_level_1`, and `country` components supply city, region, country name, and two-letter country code without parsing the formatted address. This is the same destination request used for coordinates, so web search adds no second Place Details call. When verified ISO metadata exists, Brave receives the `country` market parameter. If it is unavailable, the country name or already-verified full destination label stays in the provider query and aggregate diagnostics mark `marketCountryUnavailable`; no country is invented.

Geographic recovery consumes `PRIMARY` versus `WIDER_WITHIN_PRODUCT_CAP`. A wider query may use the verified region label but does not receive coordinates, create an arbitrary large-area search or alter SponSays distance caps.

## Verification and activation gate

BRAVE FINDS SOURCES.

BRAVE DOES NOT DECIDE WHAT IS TRUE.

SPONSAYS VERIFIES THE ORIGINAL SOURCE.

SPONSAYS DECIDES WHAT TO RECOMMEND.

M1B does not fetch lead URLs, copy Brave snippets into activity descriptions, create `ActivityCandidate` objects, or connect the gateway to Do, Blank Surprise or Around Me. 4F.1C adds bounded source extraction and independent fact verification before any web lead can approach the existing eligibility and decision systems. Provider identity remains internal diagnostics and is never surfaced as recommendation attribution.

## Bounded web evidence inspection

Task 4F.1C extends the authenticated `discover-web` function with an optional structured-event evidence mode. The client still submits only the planned query, resolved window, freshness policy, geography strategy and coarse locality. Brave runs first on the server; only the first three distinct HTTPS URLs from that same current result set can be inspected. The client cannot nominate or override an upstream URL, method, headers, cookies or credentials, so the function is not an arbitrary proxy.

Every initial and redirected target is checked separately. Inspection rejects credentials in URLs, non-HTTPS schemes, non-web ports, localhost, private/loopback/link-local/reserved IP targets and DNS resolutions containing a non-public address. Redirects are manual and capped at three. Each source has a maximum six-second timeout, HTML/XHTML-only content policy and 512 KB streaming response cap. Sources are inspected concurrently within the fixed three-source ceiling; there is no pagination, retry, recursive crawl, link following, subresource loading or access-control bypass.

The server scans at most 12 bounded `application/ld+json` blocks and uses `JSON.parse` only. JavaScript and prose are never evaluated. It returns a tightly bounded projection of schema.org Event facts—identity, name, dates/status, venue/address/geo, offer price/currency/HTTPS booking URL and publication/modification dates. Arbitrary website descriptions are deliberately excluded at this web-inspection boundary; trusted structured-provider inputs may still use the generic parser's description support. Raw HTML, response bodies and JSON-LD blobs are never returned or persisted.

The Expo domain layer passes those sanitized facts through the existing `schemaOrgEventParser`, which creates the existing `ActivityCandidate` and defaults structured web events to `FIXED_START`. Existing entity resolution canonicalizes only corroborated identities; name alone remains insufficient. Existing field-authority verification selects facts while preserving source-level start/end evidence, and existing temporal consistency returns `CONSISTENT`, `CONFLICT`, `INSUFFICIENT_EVIDENCE` or `OUTSIDE_REQUEST_WINDOW`. An authoritative cancellation remains hard-invalid. Publication/modified dates remain freshness evidence and never substitute for occurrence time.

Unknown domains receive `UNKNOWN` authority and legal usage, even when valid Event facts are present. A registered, enabled source must explicitly provide its authority and legal status. Page policy remains source-local: an unapproved page is reported as `SOURCE_NOT_APPROVED` even when its event merges with an independently verified official record. Canonical candidate verification is not downgraded by that additional evidence. `sourceNotApprovedCount` counts distinct inspected page URLs once when they contain structured Event evidence and their resolved source policy is not `APPROVED`, regardless of the number of Event nodes on the page. 4F.1C can therefore produce a `VERIFIED` factual evidence outcome for an approved source while still keeping web candidates outside normal Do: there is no `recommendationCandidate` bridge and no Do, Blank Surprise, Around Me, Decision Policy or Result Controls integration. 4F.1D owns that future controlled activation.

Development-only, authenticated smoke diagnostics reuse Adelaide, Melbourne and London with the existing six-search ceiling. Each LIVE variant may inspect at most three pages, for a total ceiling of nine source inspections. The Me diagnostic shows only city/country, source domain, inspection status, structured Event count, bounded event identity/time/venue, temporal status, verification status, legal status and aggregate latency/counts. It never shows HTML, raw JSON-LD, exact coordinates, API keys or JWTs.

WEB SEARCH FINDS POSSIBILITIES.

STRUCTURED EXTRACTION FINDS FACTS.

VERIFICATION ESTABLISHES CONFIDENCE.

RESULT CONTROLS DECIDE WHO MAY PARTICIPATE.

DECISION POLICY CHOOSES THE EXPERIENCE.

## UX/UI impact assessment

4F.1C changes no normal-user screen. The extra evidence is optional, bounded intelligence and currently appears only in an authenticated `__DEV__` diagnostic. For 4F.1D, the user-facing contract should remain one calm recommendation with category, title, short action, factual description, verified event date/time when needed, legitimate image, Read More, Show Location, View Experience and Show me another. Confidence numbers, source counts, Brave/schema.org terminology, temporal states and provider-health internals should remain hidden unless research proves they materially improve trust.

The three-source/six-second-per-source limits and aggregate latency diagnostics preserve a future choice between parallel verification, high-value-intent verification and recovery-only verification. Product integration must avoid a visible serial waterfall, retain clear loading/error recovery, preserve the existing primary-action hierarchy and accessibility, and translate technical failures into simple product states.

## Milestone handoff

- M1 / 4F.1A: contracts, deterministic planning, mock execution, coverage and validation.
- M1B / 4F.1B: server-only Brave gateway, privacy-safe locality and an audited transient provider contract.
- M1C / 4F.1C: bounded web evidence extraction and temporal verification through existing adapters.
- 4F.1D: controlled web participation through the existing result and decision authorities.
- M2: local, tourist-bias and neighbourhood intelligence.
- M3: decision intelligence, opportunity/Why Now and trip coverage.
- M4: composite experience intelligence.

The M1 orchestrator is not wired into `app/(tabs)/do.tsx`. Blank Surprise, decision policy, overnight invariants and Around Me continue using their physically verified paths.

## Global location validation

Task 4F.1C.2 adds a manually triggered authenticated development harness over the real destination resolver, context, planner and gateway. Quick mode compares LIVE/RECENT for Adelaide, Melbourne and London; Global mode makes one bounded LIVE search for each of 14 international cities; the optional multilingual comparison adds Tokyo, Berlin, São Paulo and Mexico City. Country/timezone expectations only flag bad resolution and are never injected into production requests. English-only search remains unchanged while local-language and tourism-source observations form a documented future decision gate. See [global-location-validation.md](global-location-validation.md).

Task 4F.1C.3 names the classifier, temporal grammar, expansion and provider-search language as explicit English MVP policies. Display locale, user language, provider language and destination language remain separate. No multilingual fan-out or extra provider call is active. See [global-platform-portability.md](global-platform-portability.md).
