# Discovery source and environmental policy

Status: implemented candidate policy; not deployment, legal advice or release approval.

## Source participation boundary

SponSays does not crawl the open web. The authenticated `discover-web` function may issue one bounded search request for a recommendation acquisition, retain at most eight safe leads, inspect at most three public HTTPS pages concurrently and read at most 512 KiB of HTML per page. It follows at most three redirects, executes no page JavaScript, extracts at most twelve schema.org Event records per source and never accepts caller-selected URLs.

Only a domain that is both enabled and `APPROVED` in the repository source registry may be inspected for recommendation evidence. The server owns an equivalent allowlist and filters both the search query and returned leads. A missing locality, missing country, unknown domain, mismatched region, disabled source, prohibited source or review-required source produces no recommendation candidate.

The initial reviewed Adelaide scope is deliberately small:

| Source id | Domain | Scope | Authority | Allowed use |
| --- | --- | --- | --- | --- |
| `city-of-adelaide-events` | `cityofadelaide.com.au` | Adelaide, AU | official organizer | search discovery, public structured event facts, attributed source link |
| `south-australia-tourism` | `southaustralia.com` | South Australia, AU | official tourism | search discovery, public structured event facts, attributed source link |
| `adelaide-festival-centre-events` | `adelaidefestivalcentre.com.au` | Adelaide, AU | official venue | search discovery, public structured event facts, attributed source link |

`APPROVED` means approved by this repository policy for bounded factual discovery; it does not represent external legal advice or production approval. Before release, the owner must re-check current source terms, robots behavior, attribution, commercial-use permission and provider agreements and record that evidence in the production-readiness gate matrix. Any uncertainty changes the source to `REVIEW_REQUIRED` or disables it.

## Evidence-to-recommendation boundary

Raw web leads are discovery evidence only. They cannot enter `ActivityCandidate`, Result Controls, Decision Policy, persistence or UI. A structured event can participate only after all of these gates pass:

1. server-owned domain and locality allowlist;
2. safe bounded page inspection and schema.org Event extraction;
3. source authority and legal-use approval;
4. required event identity, venue, coordinates and occurrence time;
5. entity resolution and field-authority reconciliation;
6. temporal consistency with the resolved user window;
7. freshness/current-state verification;
8. canonical `ActivityCandidate` retention;
9. hard eligibility and Result Controls;
10. Decision Policy selection of one result; and
11. selected-finalist identity and status validation with no substitution.

Unknown or conflicting facts fail closed. Web response bodies and raw payloads are transient and are not persisted.

## Weather and daylight policy

Weather is acquired only through authenticated `discover-weather`. The function accepts bounded coordinates plus one requested instant, authenticates the user JWT, and uses only the commercial Open-Meteo customer endpoint with a server-held `OPEN_METEO_API_KEY`. The free/non-commercial endpoint is intentionally unsupported. The mobile client receives only the selected hourly facts, retrieval time, source attribution and approval status; it never receives the credential.

Daylight is deterministic and provider-independent. Solar elevation is calculated from candidate coordinates and the immutable requested instant. Exposed outdoor candidates are treated as follows:

- darkness without authoritative lighting evidence: hard exclusion;
- twilight or unknown light without authoritative lighting evidence: verification required and therefore excluded from the eligible pool;
- rain, snow or positive precipitation without authoritative shelter evidence: hard exclusion;
- severe weather: hard exclusion even when shelter is recorded;
- missing, unapproved or invalid weather evidence: verification required and therefore excluded;
- indoor/not-exposed candidates: weather absence does not exclude them.

Lighting or shelter exceptions must be structured `ActivityCandidate.attributes.environmentalFacilities` facts, marked `CONFIRMED`, name one or more retained provenance source ids and resolve to an approved official organizer, official venue or tourism authority. Names, descriptions, search snippets, user intent and model inference cannot create an exception. Result Controls applies the rule to the pool and selected-finalist validation applies it again before reveal or planning.

## Explicit non-goals

- no unrestricted crawling, pagination, recursive link following or arbitrary URL proxy;
- no social scraping, booking integration or user-generated factual promotion;
- no client-side provider credentials;
- no migration or Edge Function deployment in this milestone;
- no claim of global source coverage from the initial Adelaide registry;
- no production-readiness claim from automated tests.
