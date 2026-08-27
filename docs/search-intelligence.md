# Search intelligence foundation

Task 4F.1A introduces an offline, dependency-injected planning layer for M1. It does not change the Do screen, call a live web provider, or bypass existing candidate verification and recommendation rules.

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

`ResolvedSearchRequest.discoveryContext` references the existing context object. It does not create another coordinate, location or timezone model. `LocalExperienceSignals` is only an M3-compatible interface seam; M1 does not rank local experiences.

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

## Web search gateway security

M1 includes only `MockWebSearchGateway` and `DisabledWebSearchGateway`. Leads contain title, URL, snippet, optional publication date, source domain and retrieval time. They cannot satisfy the `ActivityCandidate` or recommendation contracts.

A future M1B live gateway must run server-side. Intended server configuration names are:

- `WEB_SEARCH_PROVIDER`
- `WEB_SEARCH_API_KEY`

The API key must never use an `EXPO_PUBLIC_` name, enter the Expo bundle, or be returned to the mobile client. M1 adds no dependency, Edge Function, deployment or database migration.

## Milestone handoff

- M1 / 4F.1A: contracts, deterministic planning, mock execution, coverage and validation.
- M1B: server-only live web gateway and audited provider contract.
- M2: evidence extraction and verified `ActivityCandidate` creation through existing adapters.
- M3: local-experience signals and candidate-level intelligence.
- M4: broader product policy and operational controls.

The M1 orchestrator is not wired into `app/(tabs)/do.tsx`. Blank Surprise, decision policy, overnight invariants and Around Me continue using their physically verified paths.
