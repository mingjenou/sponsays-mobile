# Web and event discovery architecture

Status: **Task 4F.1 architectural foundation only**

Parked branch: `codex/web-event-discovery-architecture`

Runtime integration: blocked until Tasks 4C, 4D and 4E are complete and stable.

This document describes a controlled, server-side path for discovering time-sensitive events beyond Google Places and Ticketmaster. The foundation adds provider-neutral contracts and deterministic registry behavior. It does not perform web searches, fetch pages, parse feeds, call AI, change the app UI, or add recommendation candidates to the current runtime.

## Product invariant

SponSays continues to return one recommendation in Do. Around Me may show multiple eligible candidates, but it does not become a directory. Every future event—regardless of source—must pass the same moderation, eligibility, availability and result-control gates as existing candidates.

Search is not verification. A search hit such as “Jazz tonight” is a `PotentialWebResult`, not an event and never a recommendation candidate. Unknown dates, times, locations and statuses remain unknown.

## Target pipeline

```text
User request
  -> intent parser
  -> deterministic query builder
  -> discovery orchestrator
       -> Google Places provider
       -> Ticketmaster provider
       -> structured feed providers
       -> approved website providers
       -> web search discovery provider
       -> future partner providers
  -> potential records
  -> canonical normalisation
  -> conservative deduplication
  -> verification
  -> Task 4D moderation / blocking
  -> Task 4C eligibility / availability
  -> Task 4E result controls
  -> ranking and opportunity scarcity
  -> controlled randomness
  -> one SponSays result
```

The new contracts are not wired into this pipeline yet. That separation prevents Task 4F from bypassing controls that are still being stabilized.

## Source registry

`SourceRegistry` is the policy boundary for where SponSays may look. A source records:

- stable ID, name and normalized domain;
- country, optional region and optional city;
- supported categories;
- authority and confidence tier;
- ingestion method;
- enabled and review state;
- priority and refresh interval;
- last success, last failure and failure count;
- terms, robots and structured-data notes.

Only enabled sources with `APPROVED` review status are returned for ingestion or included in an allowlist. Disabled, blocked and `PENDING_REVIEW` sources are excluded. New domains never become trusted automatically.

Source packs group registry IDs by geography. The model is not Adelaide-specific: an Adelaide pack, London pack, Melbourne pack or Tokyo pack uses the same registry behavior. A country-wide source can omit city; a city-specific source must match country, region and city.

### Source confidence tiers

| Tier | Meaning | Examples | Use |
| --- | --- | --- | --- |
| Tier 1 | Official or structured | official APIs, event feeds, ICS, RSS/Atom, Ticketmaster | strongest evidence |
| Tier 2 | Official website | venue, museum, council or festival page | high-trust evidence |
| Tier 3 | Trusted aggregator | approved ticketing, tourism or directory source | supporting evidence |
| Tier 4 | Web discovery | search result pointing to a possible page | discovery only |

Authority is provider-independent: `OFFICIAL`, `TICKETING`, `TOURISM`, `COUNCIL`, `VENUE`, `AGGREGATOR`, `COMMUNITY` or `UNKNOWN`.

Supported ingestion methods are `API`, `JSON_FEED`, `RSS`, `ATOM`, `ICS`, `SCHEMA_ORG`, `STRUCTURED_HTML`, `WEB_SEARCH`, `MANUAL` and `PARTNER`. `IngestionAdapter` keeps provider-specific details behind a common contract. API means Application Programming Interface, and official APIs are preferred when legitimately available.

## Provider and feed abstractions

`EventDiscoveryProvider` accepts a typed destination, local date window, intent, categories and a backend resource budget. It emits potential event records plus health, latency and cost data. One provider failure must not invalidate other provider results.

`StructuredFeedAdapter` is a parsing contract for official JSON Feed, RSS, Atom, ICS and Schema.org data. No parser or network retriever is included in 4F.1. Future adapters must observe these rules:

- RSS/Atom publication time is not event time.
- ICS recurrence expansion has a bounded look-ahead and maximum instance count.
- Schema.org `Event` data is stronger than arbitrary page text but still retains provenance.
- structured HTML is considered only for approved sources and permitted access.

The formats are grounded in the [iCalendar standard (RFC 5545)](https://www.rfc-editor.org/rfc/rfc5545), [Atom standard (RFC 4287)](https://www.rfc-editor.org/rfc/rfc4287), [RSS 2.0 specification](https://www.rssboard.org/rss-specification), and [Schema.org Event vocabulary](https://schema.org/Event).

## Canonical events and provenance

`PotentialEventRecord` is incomplete adapter output. `CanonicalEvent` is the provider-independent representation intended for later canonicalisation. It includes identity, description, category, schedule, timezone, attendance mode, venue, location, price, URLs, status, verification, scarcity and provenance.

Optional fields remain absent when evidence does not establish them. An adapter must never derive an event date from a publication date or invent a start time, location or price.

Every canonical event retains an array of `EventProvenance` records. Each record includes the source identity, URL, authority, tier, retrieval/publication/modification timestamps, provider identity, external ID and field-level evidence. Deduplication must merge provenance instead of discarding it.

### Conservative deduplication (future 4F.4)

Candidate signals include normalized event name, venue, start date/time, performer, official URL and ticket URL. Sharing a venue alone is never sufficient. Field precedence is official source, ticketing, government/tourism, then trusted aggregator. Lower-authority data cannot overwrite a known higher-authority value. Unresolved disagreement becomes `CONFLICTING` rather than a guessed value.

No deduplication implementation is present in 4F.1.

## Verification

Verification status is one of:

- `VERIFIED`: recent, authoritative evidence establishes the required facts;
- `PROBABLE`: good evidence exists but is incomplete or lacks confirmation;
- `UNVERIFIED`: discovery evidence is insufficient;
- `CONFLICTING`: material sources disagree;
- `STALE`: evidence is older than the configured freshness window.

Confidence is an internal value from 0 to 1. It is not consumer-facing copy. Exact thresholds, source weights and freshness windows are inputs from a versioned `VerificationControlProfile`; they are not scattered magic numbers. A later verification engine can raise confidence when independent authoritative sources agree while preserving conflicts and missing fields.

Task 4F does not make a candidate eligible. Task 4C must check schedule validity, overlap with the user's availability, travel feasibility, destination, age limits, distance and other hard constraints. Task 4D exclusions and Task 4E minimum-confidence/source/category controls remain mandatory. Cancelled and ended events are hard exclusions; postponed events require a confirmed new time.

## Event lifecycle and freshness

Canonical statuses are `SCHEDULED`, `CANCELLED`, `POSTPONED`, `RESCHEDULED`, `MOVED_ONLINE`, `ENDED` and `UNKNOWN`. Events close to their start require shorter freshness windows than events months away. A cached time-sensitive event must be reverified when its result-control threshold says it is stale.

Future recurrence processing must bound both look-ahead time and expanded instances. A recurring feed can never create endless records.

## Web search

`WebSearchProvider` is a vendor-neutral, server-only interface. It accepts one bounded query, geographic and date context, categories, an optional approved-domain allowlist, and a maximum result count. It returns only title, URL, snippet, domain and source timestamps as `PotentialWebResult` values.

There is no web-search implementation in 4F.1 and no unrestricted scraper. Search API credentials must never enter the React Native bundle. A later deterministic query builder will generate a small number of location-aware, time-aware queries. Web search should run only for event/temporary intent or genuine provider scarcity—not routine “coffee near me” requests.

## Retrieval and SSRF security plan

Safe page retrieval belongs to future phase 4F.6 and is not implemented here. `WebPageRetriever` must run server-side and enforce:

- HTTPS only; reject `file:`, `ftp:`, `javascript:`, `data:` and arbitrary schemes;
- DNS/IP checks that reject loopback, private, link-local, multicast and cloud metadata destinations;
- the same safety validation after every redirect;
- approved/allowlisted source policy and blocked-domain checks;
- bounded timeouts, redirects and response bytes;
- allowed content types only;
- no credentials, authentication bypass, paywall bypass, CAPTCHA bypass or robots bypass;
- no recursive crawling and no Instagram, Facebook or TikTok scraping.

The implementation must defend against DNS rebinding and validate the connected address, not only the original hostname. The design follows the [OWASP SSRF Prevention Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html). Redirect, private-network, size-limit and content-type behavior will receive fixture-based tests before retrieval is enabled.

## Extraction and AI policy

Future extraction priority is structured event data, embedded JSON/JSON-LD, official calendar/feed metadata, deterministic approved-page parsing, then optional AI-assisted extraction. AI is never the only evidence source and cannot invent missing facts. Every AI-derived field must retain value, quoted source evidence and confidence. Automated tests must use mocked model output; no real model calls belong in tests.

No AI integration or extraction exists in 4F.1.

## Opportunity scarcity and ranking

`OpportunityScarcity` can represent one-off events, ending-soon experiences, limited occurrences, recurring activities, permanent experiences and unknown scarcity. It is a future ranking feature only. It cannot override safety, moderation, cancellation, expiration, availability, travel feasibility or distance limits. Ranking runs only after all hard gates.

## Resource budgets, caching and failure isolation

`DiscoveryBudgetConfig` bounds provider calls, web searches, results per search, pages, extraction calls/tokens, latency, response size and redirects. The default architectural profile permits three search queries and eight results per query; these are backend resource controls, unrelated to a user's price budget.

Future caches are separated into search-query, page-retrieval, structured-event and verification layers. Keys include destination, local date/time window, normalized intent, provider and source. TTLs vary by evidence type and event proximity. A near-start event must not reuse stale status.

Providers report health independently. If web search fails, structured sources can continue; if a ticketing provider fails, verified indexed events or Places can continue. The orchestrator remains within the total request budget and records cost units rather than retrying without bounds.

## Discovery traces and privacy

`DiscoveryTrace` records request ID, source/provider outcomes, aggregate stage counts, health, latency, cost units and optional selected candidate ID. It intentionally excludes raw user queries and precise coordinates. Runtime discovery may use coordinates in process, but logs should retain only a coarse destination key where necessary. Precise location must not be persisted merely for debugging.

## Proposed persistence (not implemented)

No migration is added in 4F.1. Subject to founder approval and review after Tasks 4C–4E, future migrations may introduce:

- `discovery_sources`: approved source registry, policy/configuration and health timestamps;
- `discovered_events`: canonical event index, lifecycle, verification and freshness;
- `event_sources`: multi-source provenance and field evidence;
- optional bounded cache/ingestion-run metadata if operational evidence shows it is needed.

All tables require least-privilege access, RLS/admin policy review, explicit retention rules and generated database types. No live DDL has been run.

## Proposed server architecture (not implemented)

A later phase may use one shared discovery Edge Function boundary with internal adapters rather than immediately creating many functions. Possible responsibilities are `discover-web-events`, `verify-event` and scheduled `refresh-event-source`, but function count should follow measured latency and maintenance needs. Keys, page retrieval, provider calls and AI extraction remain server-side.

No Edge Function is created, changed or deployed in 4F.1. The Supabase changelog was reviewed before design; no current breaking change affects these provider-neutral contracts.

## Phased delivery

1. **4F.1 — complete here:** canonical interfaces, source registry, provider/feed/search contracts, verification/provenance/trace types, budgets, docs and deterministic tests.
2. **4F.2 — next:** structured feed adapters and offline fixtures for ICS, RSS/Atom, JSON Feed and Schema.org Event.
3. **4F.3:** verification engine.
4. **4F.4:** conservative deduplication/canonicalisation.
5. **4F.5:** controlled server-side web search provider and deterministic bounded query builder.
6. **4F.6:** safe page retrieval and structured extraction.
7. **4F.7:** optional AI-assisted extraction fallback.
8. **4F.8:** bounded event cache/index.
9. **4F.9:** integrate Tasks 4C, 4D and 4E before ranking/recommendation.
10. **4F.10:** approved Adelaide source pack and physical validation.

The architecture branch is intentionally based on stable `main`, not PR #6. Keep it parked as `codex/web-event-discovery-architecture`; after Tasks 4B–4E merge and stabilize, rebase this small foundation onto the then-current `main`, resolve against the final eligibility/moderation/result-control contracts, rerun validation, and only then open or update a production integration PR.
