# Discovery source and environmental policy

Status: implemented candidate policy. Development `discover-web` v5 was separately deployed from the tagged `MVP-1.6.0` files; authenticated event behavior, legal/source sign-off and release approval remain open. See `docs/build-state.md` for the deployment evidence.

## Source participation boundary

SponSays does not crawl the open web. The authenticated `discover-web` function may issue one location-grounded, bounded search request for a recommendation acquisition, retain at most eight safe leads, inspect at most three approved, in-scope public HTTPS pages concurrently and read at most 512 KiB of HTML per page. It follows at most three redirects, executes no page JavaScript, extracts at most twelve schema.org Event records per source and never accepts caller-selected URLs, pagination, headers or crawl depth. A blank or standalone open-ended SponSays request creates two coordinated internal questions from the same authoritative `DiscoveryContext`: an activity question for existing bounded Places/Nearby supply and a scheduled-event question for Ticketmaster plus the single dated web-evidence request. NOW/current-location uses “What is there to do?” and “What events are happening today?”; a selected destination or future time is rendered into both questions in that destination's local time. Ticketmaster receives the exact structured coordinates and time window without treating the generic event question as a literal keyword. A specific typed query retains its own intent.

Search breadth is global wherever a verified coarse locality can be resolved. Search rank grants no authority. Every returned page is represented by one non-recommendable `ActivityCandidate` and receives exactly one source classification:

| Classification | Sources | Permitted role |
| --- | --- | --- |
| `AUTHORITATIVE` | official organizer, official venue, council/government, tourism authority or licensed provider | May verify only the facts it owns when legal use is approved and required structured facts are present. |
| `CORROBORATED` | reviewed reputable event calendars, local media and aggregators | One source remains unverified. Two independent approved matching sources may verify the same resolved entity; an authoritative match also remains sufficient on its own. |
| `DISCOVERY_ONLY` | blogs, search snippets, community listings and unknown domains | May identify a possible activity page. It cannot establish event time, availability, location, opening status or safety. |
| `SIGNAL_ONLY` | social and trend sources | May supply a later popularity/urgency signal. It never creates an event or factual candidate. |

Unknown domains remain `UNKNOWN` for legal usage and `DISCOVERY_ONLY` for authority. Their snippets are not copied into factual descriptions. Only registered sources with explicit `APPROVED` legal status and `STRUCTURED_EVENT_FACTS` permission may contribute structured facts. Two corroborated sources must independently match through entity resolution; duplicated pages or repeated records from one source do not satisfy corroboration. For an approved authoritative event/tourism page only, a bounded schema.org Event description may supply result-card editorial copy after the event passes all recommendation gates. It is presentation-only: no description can establish hours, price, availability, lighting, shelter or safety. Unapproved-page descriptions are removed before the server returns inspections; generic copy remains the fallback. This does not authorize arbitrary venue-site or About-page fetching, and source terms and reuse rights remain a release gate.

Search leads from any location remain classified discovery-only leads, but only registered sources matching the selected country, region and city may be fetched for structured-event inspection or promoted as event evidence. The three-page inspection budget reserves the first approved lead from each matching source before considering another page from the same source. A registered Adelaide page returned for another city cannot verify an event there.

The initial reviewed Adelaide scope is deliberately small:

| Source id | Domain | Scope | Authority | Allowed use |
| --- | --- | --- | --- | --- |
| `city-of-adelaide-events` | `cityofadelaide.com.au` | Adelaide, AU | official organizer | search discovery, public structured event facts, attributed source link |
| `south-australia-tourism` | `southaustralia.com` | South Australia, AU | official tourism | search discovery, public structured event facts, attributed source link |
| `adelaide-festival-centre-events` | `adelaidefestivalcentre.com.au` | Adelaide, AU | official venue | search discovery, public structured event facts, attributed source link |

`APPROVED` means approved by this repository policy for bounded factual discovery; it does not represent external legal advice or production approval. Before release, the owner must re-check current source terms, robots behavior, attribution, commercial-use permission and provider agreements and record that evidence in the production-readiness gate matrix. Any uncertainty changes the source to `REVIEW_REQUIRED` or disables it.

The following out-of-market sources are **not** added to the approved registry: [City of Sydney What's On](https://whatson.cityofsydney.nsw.gov.au/pages/terms-and-conditions) restricts automated scripting and reuse, [What's On Melbourne](https://whatson.melbourne.vic.gov.au/disclaimer) restricts commercial reuse, and [GO TOKYO](https://www.gotokyo.org/en/about-tcvb/index.html) restricts copying and redistribution. They may appear as unverified search leads, but their pages must not be inspected or used to verify event facts without a separate source-use review and permission where needed. This is a product-policy classification, not legal advice.

## Evidence-to-recommendation boundary

Every raw web lead becomes a classified discovery-only `ActivityCandidate`, but it cannot enter Result Controls, Decision Policy, persistence or UI as a recommendation. A structured event can participate only after all of these gates pass:

1. authenticated, coarse-locality-grounded bounded search with server-selected URLs;
2. safe bounded page inspection and schema.org Event extraction;
3. authoritative source approval or two-source corroboration plus legal-use approval;
4. required event identity, venue, coordinates and occurrence time;
5. entity resolution and field-authority reconciliation;
6. temporal consistency with the resolved user window;
7. freshness/current-state verification;
8. canonical `ActivityCandidate` retention;
9. hard eligibility and Result Controls;
10. Decision Policy selection of one result; and
11. selected-finalist identity and status validation with no substitution.

Unknown or conflicting facts fail closed. Web response bodies and raw payloads are transient and are not persisted.

## Completed-experience novelty policy

Authenticated `planned_experiences` rows already marked `completed` are read through the existing user-scoped RLS policy. An exact `provider:external_place_id` match is a central hard exclusion, so normal recommendations prefer activities the user has not recorded as completed. No new table or migration is required.

Revisits are deliberately rare and bounded. A deterministic user/locality/date policy opens at most one exact completed identity on approximately one in ten context-days. That exception removes only the completed-history exclusion: current opening/event status, distance, filters, weather, daylight, Result Controls, Decision Policy and selected-finalist validation still apply. A failed history read disables this personalization and never blocks live discovery.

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
- no migration, secret change or additional Edge Function deployment in the bounded `discover-web` deployment step;
- no claim that broad global discovery equals globally approved factual coverage;
- no production-readiness claim from automated tests.
