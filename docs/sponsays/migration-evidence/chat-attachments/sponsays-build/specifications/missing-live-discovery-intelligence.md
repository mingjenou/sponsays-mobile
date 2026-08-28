# SponSays Build — Missing Live Discovery Intelligence Layer

## Purpose

Do **not** rebuild or duplicate the existing SponSays discovery infrastructure.

SponSays already has or has planned:

- Google Places integration
- provider adapters
- canonical Activity/Event schemas
- structured event extraction
- web extraction
- entity resolution
- deduplication
- provenance
- source confidence
- freshness
- live availability
- hard safety/legality filtering
- recommendation scoring
- controlled randomness
- user preference/history handling
- provider fallback/health monitoring

This implementation should add **only the missing capabilities required for SponSays to search and reason about live local information in the way demonstrated by ChatGPT's current event-discovery workflow.**

The missing architecture is:

```text
Natural-language request
        ↓
Temporal + Geographic Resolver
        ↓
Discovery Intent Classifier
        ↓
Search Planning Engine
        ↓
Query Expansion Engine
        ↓
Live Web Search Gateway
        ↓
Existing SponSays Provider/Extraction Infrastructure
        ↓
Temporal Verification Layer
        ↓
Local-vs-Tourist Intelligence
        ↓
Trip / Session Coverage Optimiser
        ↓
Evidence-Aware Ranking
        ↓
Existing SponSays Recommendation Engine

```

---

# 1. Add a Search Planning Engine

SponSays currently has discovery providers, but it needs a layer that decides **what searches should be performed** before calling them.

Create:

```text
SearchPlanner

```

The Search Planner converts one user request into several targeted searches.

Example:

```text
User:
"What events are on in Melbourne next Tuesday to Thursday?"

```

Do not execute one generic search.

Generate something closer to:

```text
Melbourne events Tuesday 25 August 2026
Melbourne events Wednesday 26 August 2026
Melbourne events Thursday 27 August 2026

Melbourne live music 25 August 2026
Melbourne live music 26 August 2026
Melbourne live music 27 August 2026

Melbourne markets 25-27 August 2026
Melbourne festivals August 2026
Melbourne exhibitions August 2026
Melbourne pop ups August 2026
Melbourne what's on August 2026

```

Suggested interface:

```typescript
interface SearchPlan {
  originalQuery: string;

  location: SearchLocation;

  timeWindows: SearchTimeWindow[];

  intents: DiscoveryIntent[];

  queries: PlannedSearchQuery[];

  preferredSourceTypes: SourceType[];

  requiredFreshness: FreshnessPolicy;
}

```

```typescript
interface PlannedSearchQuery {
  query: string;

  intent:
    | "events"
    | "music"
    | "food"
    | "markets"
    | "nightlife"
    | "local"
    | "sports"
    | "culture"
    | "general";

  timeWindow?: SearchTimeWindow;

  priority: number;
}

```

---

# 2. Add a Temporal Resolution Engine

This is important.

SponSays must understand expressions such as:

```text
tonight
tomorrow
this afternoon
next Tuesday
Tuesday to Thursday
this weekend
after dinner
before 10pm
for the next two hours

```

These must become **absolute timestamps in the destination timezone**.

Example:

```text
User:
"I'm going to Melbourne next Tues-Thurs."

```

Resolve into:

```json
{
  "timezone": "Australia/Melbourne",
  "windows": [
    {
      "date": "2026-08-25",
      "start": "2026-08-25T00:00:00+10:00",
      "end": "2026-08-25T23:59:59+10:00"
    },
    {
      "date": "2026-08-26",
      "start": "2026-08-26T00:00:00+10:00",
      "end": "2026-08-26T23:59:59+10:00"
    },
    {
      "date": "2026-08-27",
      "start": "2026-08-27T00:00:00+10:00",
      "end": "2026-08-27T23:59:59+10:00"
    }
  ]
}

```

Suggested service:

```typescript
class TemporalResolver {
  async resolve(
    query: string,
    currentTime: Date,
    userTimezone: string,
    destinationTimezone?: string
  ): Promise<ResolvedTimeContext>;
}

```

---

# 3. Separate User Timezone From Destination Timezone

This is particularly important for travel.

Store:

```typescript
interface TimeContext {
  userTimezone: string;
  destinationTimezone: string;

  currentUserTime: string;
  currentDestinationTime: string;

  requestedWindows: SearchTimeWindow[];
}

```

Example:

```text
User located in Adelaide
+
requesting Melbourne activities

```

SponSays must evaluate:

```text
event date/time = Melbourne time

```

rather than applying the user's current timezone blindly.

---

# 4. Add Date-Scoped Searching

For multi-day requests, do not use only:

```text
events Melbourne 25-27 August

```

Search individual dates as well.

Example:

```typescript
for (const day of requestedDays) {
  searches.push(
    createEventSearch(day),
    createMusicSearch(day),
    createLocalSearch(day)
  );
}

```

This prevents search engines/providers from returning mostly events from only one day.

---

# 5. Add a Live Web Search Gateway

Current SponSays architecture includes web extraction, but it still needs a general **live search discovery layer**.

This is different from extracting a known webpage.

The system needs to be able to ask:

```text
"What webpages currently contain information relevant to this query?"

```

Architecture:

```text
SearchPlanner
      ↓
WebSearchGateway
      ↓
Search results
      ↓
Existing Web Extraction Adapter
      ↓
Existing Entity Resolution

```

Interface:

```typescript
interface WebSearchGateway {
  search(
    query: string,
    options: WebSearchOptions
  ): Promise<WebSearchResult[]>;
}

```

```typescript
interface WebSearchOptions {
  location?: string;
  recencyDays?: number;
  domains?: string[];
  resultLimit?: number;
}

```

Possible implementation providers should remain abstracted.

```typescript
class SearchProviderA
  implements WebSearchGateway {}

class SearchProviderB
  implements WebSearchGateway {}

```

Do not tightly couple SponSays to one search engine.

---

# 6. Add Search Query Expansion

A major difference between good discovery and literal search is **query expansion**.

Example:

```text
User:
"What is there to do tonight?"

```

Internally expand into:

```text
events tonight
live music tonight
night markets tonight
comedy tonight
exhibitions tonight
pop ups tonight
food events tonight
free events tonight
late night activities tonight

```

For:

```text
"What do locals do?"

```

expand differently:

```text
local live music
neighbourhood pubs
independent bars
local markets
community events
independent galleries
local favourites
new openings
neighbourhood events

```

Create:

```typescript
function expandDiscoveryIntent(
  intent: DiscoveryIntent
): SearchExpansion[];

```

---

# 7. Add Semantic Query Expansion

Do not rely only on fixed keywords.

Example:

```text
live music

```

could expand to:

```text
gig
concert
band
DJ
acoustic
jazz
blues
open mic
live performance
music venue

```

Example:

```text
market

```

could expand to:

```text
night market
makers market
food market
vintage market
design market
artisan market

```

Use Artificial Intelligence to suggest expansions, but map them back into controlled SponSays categories.

---

# 8. Add Discovery Intent Modes

Create explicit discovery modes beyond existing Safe / Spontaneous / Chaos.

These are not user-facing modes necessarily.

They are **search intents**.

Suggested internal intents:

```typescript
type DiscoveryIntent =
  | "whats_on"
  | "right_now"
  | "live_music"
  | "local_experience"
  | "tourist_highlights"
  | "limited_time"
  | "food"
  | "nightlife"
  | "social"
  | "hidden_gems"
  | "trip_discovery"
  | "open_discovery";

```

These should modify:

- queries generated;
- providers searched;
- ranking weights;
- neighbourhood selection;
- freshness requirements.

---

# 9. Add a “Local Experience” Classifier

This is one of the clearest missing capabilities.

The request:

```text
"What are things that locals do?"

```

should **not** simply sort Google Places by rating.

Create:

```text
LocalExperienceClassifier

```

Signals could include:

```text
independent venue
neighbourhood location
repeat visitation patterns
local review language
community event
small music venue
traditional pub
independent café
record shop
bookshop
market
local cultural institution
low tourist-package presence
local media coverage
neighbourhood guide mentions

```

Output:

```typescript
interface LocalExperienceSignals {
  localAffinity: number;
  touristAffinity: number;
  independentVenueScore: number;
  neighbourhoodCultureScore: number;
  communityScore: number;
}

```

---

# 10. Add Tourist-Bias Detection

SponSays should distinguish:

```text
"Show me Melbourne"

```

from:

```text
"Show me how people in Melbourne actually spend their weekend."

```

Add:

```typescript
touristAffinity

```

Potential signals:

```text
major sightseeing attraction
extremely high visitor volume
heavy tourism-site coverage
tour-bus destination
iconic photo stop
major landmark

```

Then:

```typescript
if (intent === "local_experience") {
  score *= 1 - touristAffinity * localModePenalty;
}

```

Do not permanently penalise tourist venues.

Only adjust them according to user intent.

---

# 11. Add Neighbourhood Personality Data

Current geographic filtering should be extended with **neighbourhood intelligence**.

Example:

```json
{
  "name": "Fitzroy",
  "city": "Melbourne",
  "traits": {
    "live_music": 0.92,
    "independent_food": 0.88,
    "nightlife": 0.85,
    "design": 0.82,
    "vintage": 0.90,
    "tourist": 0.44,
    "local_culture": 0.91
  }
}

```

This enables SponSays to infer:

```text
live music + local Melbourne
→ Fitzroy / Collingwood / Brunswick-type areas

```

without hardcoding individual venue recommendations.

Suggested table:

```sql
CREATE TABLE neighbourhood_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

  city text NOT NULL,
  neighbourhood text NOT NULL,

  geographic_boundary geography,

  traits jsonb NOT NULL,

  local_affinity numeric,
  tourist_affinity numeric,

  updated_at timestamptz DEFAULT now()
);

```

---

# 12. Add Search Result Coverage Optimisation

When a user asks about several days, don't simply return the ten highest-scoring events overall.

Otherwise Thursday could dominate Tuesday and Wednesday.

Create:

```text
CoverageOptimiser

```

Example:

```typescript
const constraints = {
  minimumPerDay: 2,
  maximumPerCategory: 2,
  includeLimitedTime: true
};

```

Then optimise across:

```text
date
category
neighbourhood
price
day/night

```

---

# 13. Add Multi-Day Trip Discovery

Create a special mode for:

```text
"I'm in Melbourne Tuesday–Thursday."

```

The result should understand:

```text
multiple days
+
limited user time
+
events that only happen once
+
things available every day

```

Prioritisation should become:

```text
1. Event only happening once during trip
2. Event ending during trip
3. Recurring event with limited sessions
4. Permanent attraction

```

Example:

```typescript
tripUrgency =
  uniquenessDuringTrip *
  timeLimitedScore *
  availabilityScore;

```

---

# 14. Add “Opportunity Cost” Ranking

This is different from normal relevance scoring.

Example:

```text
Permanent museum:
Available every day.

Night market:
Only Wednesday.

```

Even if the museum has a higher general rating, Wednesday's market may be a better recommendation.

Add:

```typescript
function opportunityCostScore(
  item: DiscoveryItem,
  tripWindow: TripWindow
): number;

```

High score when:

```text
the user will lose the opportunity if they don't do it now

```

This should feed into the existing SponSays ranking engine.

---

# 15. Add Source-Date vs Event-Date Validation

Freshness already exists in SponSays.

Add another check:

```text
When was the webpage published?

```

versus:

```text
When is the event actually happening?

```

These are different.

Example failure:

```text
Search result published August 2025
title says "Melbourne Winter Night Market"

```

This must not accidentally become:

```text
Winter Night Market 2026

```

Add:

```typescript
interface TemporalEvidence {
  publicationDate?: string;
  updatedDate?: string;

  extractedEventDate?: string;

  requestedDate: string;

  dateAgreementScore: number;
}

```

Reject or heavily downgrade date conflicts.

---

# 16. Add Temporal Consistency Validation

Before showing an event, validate:

```text
Search result date
Official source date
Extracted date
Requested date
Timezone
Recurring schedule

```

Example:

```typescript
if (
  officialEventDate &&
  extractedEventDate &&
  officialEventDate !== extractedEventDate
) {
  flagForReverification();
}

```

This should happen **after extraction but before ranking**.

---

# 17. Add Search Freshness Policies by Intent

Different searches require different freshness.

Example:

```typescript
const freshnessPolicies = {
  right_now: {
    maxAgeHours: 3
  },

  tonight: {
    maxAgeHours: 12
  },

  upcoming_event: {
    maxAgeHours: 48
  },

  local_experience: {
    maxAgeDays: 30
  },

  permanent_place: {
    maxAgeDays: 90
  }
};

```

This extends the existing general freshness infrastructure with **query-dependent freshness rules**.

---

# 18. Add Official-Source Escalation

If a search engine discovers:

```text
Concert X

```

then SponSays should attempt to verify through:

```text
artist
venue
ticket provider
official festival
government/city calendar

```

before relying on:

```text
aggregator
blog
generic event site

```

Add:

```typescript
async function escalateEvidence(
  candidate: DiscoveryItem
): Promise<DiscoveryItem>;

```

The existing provenance/confidence system remains responsible for recording the evidence.

---

# 19. Add Evidence Bundles to Recommendations

Internally retain:

```typescript
interface RecommendationEvidence {
  primarySource: SourceReference;

  corroboratingSources: SourceReference[];

  verifiedFields: {
    date: boolean;
    time: boolean;
    venue: boolean;
    price: boolean;
    availability: boolean;
  };
}

```

This means SponSays can eventually show:

```text
Verified today
Official event source
Tickets available

```

instead of giving users an unexplained recommendation.

---

# 20. Add Query-Level Confidence

Existing source confidence evaluates individual activities.

Also calculate:

```text
How confident are we that our SEARCH itself was comprehensive enough?

```

Example:

```typescript
interface SearchConfidence {
  providersQueried: number;
  providersSuccessful: number;

  officialSourcesFound: number;

  categoryCoverage: number;

  temporalCoverage: number;

  geographicCoverage: number;

  overall: number;
}

```

This allows SponSays to distinguish:

```text
"I found very strong evidence that these are the best options."

```

from:

```text
"Only two providers responded, so results may be incomplete."

```

---

# 21. Add Search Recovery

If the first search finds very little:

```text
do not immediately return weak results

```

Automatically broaden.

Example:

```text
Stage 1:
"live music Fitzroy Thursday"

Stage 2:
"live music Melbourne Thursday"

Stage 3:
"gigs Melbourne 27 August"

Stage 4:
individual venue calendars

```

Implement:

```typescript
async function searchWithRecovery(
  searchPlan: SearchPlan
) {
  let results = await runPrimaryPlan(searchPlan);

  if (coverageScore(results) < MINIMUM_COVERAGE) {
    results = merge(
      results,
      await runExpandedPlan(searchPlan)
    );
  }

  return results;
}

```

---

# 22. Add Search Saturation

Do not keep querying indefinitely.

Stop when sufficient quality and diversity have been found.

Example:

```typescript
if (
  highConfidenceResults >= 15 &&
  categoryCoverage >= 0.75 &&
  temporalCoverage >= 0.9
) {
  stopSearching();
}

```

This controls:

- latency;
- API cost;
- Artificial Intelligence cost.

---

# 23. Add Search Parallelisation

The Search Planner should execute independent discovery queries concurrently.

Example:

```typescript
const batches = await Promise.all([
  searchEvents(plan),
  searchLiveMusic(plan),
  searchMarkets(plan),
  searchLocalCulture(plan),
  searchOfficialCalendars(plan)
]);

```

Then feed all returned candidates into the **existing SponSays canonicalisation/deduplication system**.

---

# 24. Add Search Budget Controls

Each recommendation request needs a search budget.

Example:

```typescript
interface SearchBudget {
  maxQueries: number;
  maxProviderCalls: number;
  maxAIExtractionCalls: number;
  maxLatencyMs: number;
}

```

Possible levels:

```text
Quick:
local database + Google

Normal:
database + Google + event providers

Deep:
database + providers + web discovery + official verification

```

The user does not necessarily need to see these levels.

SponSays can choose automatically.

---

# 25. Add Discovery Escalation Rules

Suggested logic:

```text
STEP 1
Search internal SponSays index.

STEP 2
Search structured providers.

STEP 3
If insufficient:
perform live web discovery.

STEP 4
Extract candidate events.

STEP 5
Verify high-ranking candidates against authoritative sources.

STEP 6
Send candidates through existing validation/ranking infrastructure.

```

This prevents expensive live searching when the SponSays database already has current information.

---

# 26. Add Current-State Verification Trigger

Certain language should automatically activate live verification.

Trigger terms include:

```text
today
tonight
now
right now
tomorrow
this weekend
open
available
tickets
what's on
events
current

```

Example:

```typescript
function requiresLiveVerification(
  intent: ParsedIntent
): boolean {
  return (
    intent.timeSensitivity > 0.7 ||
    intent.requiresAvailability ||
    intent.requiresOpeningHours
  );
}

```

---

# 27. Add “Here” Resolution

A conversational request may simply say:

```text
"Search here."

```

or:

```text
"What's around here?"

```

Resolve geographic references in this priority:

```text
1. Explicit location in current request
2. Active trip/destination context
3. Current session location
4. Device location
5. Last location referenced in conversation

```

Do not allow an old conversation location to silently override a newer trip location.

Create:

```typescript
interface GeographicContext {
  deviceLocation?: Coordinates;
  conversationLocation?: Place;
  activeDestination?: Place;
  explicitLocation?: Place;

  resolvedLocation: Place;
  resolutionReason:
    | "explicit"
    | "active_destination"
    | "device"
    | "conversation";
}

```

---

# 28. Add Conversational Location Persistence

Within a SponSays recommendation session:

```text
User:
"I'm going to Melbourne."

User:
"What events are on?"

User:
"What do locals do?"

User:
"Anything tonight?"

```

All should continue using:

```text
Melbourne

```

until:

```text
the user changes location
or
the session expires

```

Store:

```typescript
session.activeDestination
session.activeTimeWindow
session.activeDiscoveryIntent

```

---

# 29. Add Conversational Constraint Inheritance

Likewise:

```text
User:
"Show me live music tonight."

then:

"What about tomorrow?"

```

should inherit:

```text
category = live music

```

while changing:

```text
date = tomorrow

```

Implement:

```typescript
function mergeConversationContext(
  previous: SearchContext,
  newIntent: ParsedIntent
): SearchContext;

```

Only override fields explicitly changed by the user.

---

# 30. Add Result Explanation Metadata

The existing recommendation engine decides what to show.

Add metadata explaining **why it won**.

Example:

```json
{
  "recommendationReasons": [
    "only happening Wednesday",
    "0.8 km away",
    "free entry",
    "popular with locals",
    "high-confidence official listing"
  ]
}

```

The Artificial Intelligence presentation layer can then turn this into:

```text
"Go Wednesday because this night market only runs that evening while you're in Melbourne."

```

The explanation must come from computed signals, not invented reasoning.

---

# 31. Add “Why Now?” Score

This should complement the existing recommendation score.

```typescript
whyNowScore =
  urgencyScore * 0.35 +
  temporaryAvailability * 0.25 +
  scheduleFit * 0.20 +
  proximity * 0.10 +
  spontaneityEase * 0.10;

```

This is especially valuable to the SponSays product proposition.

SponSays should explain not just:

```text
WHY this suits you

```

but:

```text
WHY you should do it NOW

```

---

# 32. Add Local Discovery Result Types

Extend the discovery ontology where necessary to explicitly recognise:

```text
neighbourhood_experience
local_hangout
temporary_pop_up
night_market
small_gig
community_event
independent_venue
street_precinct
local_routine

```

This prevents all discovery from being forced into:

```text
place
or
event

```

Example:

```text
Walk Gertrude Street → Smith Street

```

is an **experience**, not one venue.

---

# 33. Add Composite Experiences

SponSays should eventually support recommendations constructed from multiple verified entities.

Example:

```text
Coffee in Fitzroy
↓
Gertrude Street browsing
↓
Smith Street dinner
↓
local gig

```

Represent as:

```typescript
interface CompositeExperience {
  id: string;

  steps: ExperienceStep[];

  estimatedDuration: number;

  travelMinutes: number;

  totalEstimatedCost?: number;

  activeWindow: SearchTimeWindow;

  score: number;
}

```

Every component must originate from validated SponSays discovery data.

Artificial Intelligence may assemble the sequence but must not invent venues.

---

# 34. Add Event-to-Neighbourhood Combination Logic

This is particularly useful for travel.

Example:

```text
User has concert in Northcote at 7:30pm.

```

SponSays can search:

```text
what is nearby before 7:30pm?

```

Then construct:

```text
local café
→ neighbourhood exploration
→ dinner
→ concert

```

This turns isolated search results into spontaneous plans.

---

# 35. Add Open-Time Gap Detection

Given:

```text
Event starts 7:30pm
Current time 4:00pm

```

calculate:

```text
free window = 4:00pm–7:00pm

```

Then run discovery specifically for that window.

```typescript
const gap = calculateFreeWindow(
  currentTime,
  committedEvent.startTime,
  travelBuffer
);

```

This becomes valuable later when SponSays integrates calendars.

---

# 36. Add Search Analytics

Track not just recommendation clicks, but **discovery performance**.

Suggested events:

```text
search_plan_created
search_query_executed
provider_returned
provider_failed
search_expanded
search_recovered
candidate_extracted
candidate_verified
candidate_rejected_temporal
candidate_rejected_confidence
candidate_ranked
search_saturated

```

Key metrics:

```text
queries per recommendation
provider success rate
verified candidates per query
percentage of recommendations requiring web search
search latency
search cost
temporal-error rate
duplicate rate
local-intent success rate
event coverage by day

```

---

# 37. Recommended New Services

Add approximately:

```text
src/services/discovery/
  search-planner.ts
  query-expander.ts
  temporal-resolver.ts
  geographic-context.ts
  web-search-gateway.ts
  search-recovery.ts
  search-confidence.ts
  temporal-validator.ts
  local-experience-classifier.ts
  neighbourhood-intelligence.ts
  trip-coverage-optimizer.ts
  opportunity-cost.ts
  evidence-bundler.ts
  composite-experience-builder.ts

```

Existing provider, extraction, canonicalisation, safety and ranking services should remain intact.

---

# 38. Recommended Pipeline After Upgrade

```text
USER
 ↓
Natural-language request
 ↓
Conversation Context Resolver
 ↓
Geographic Resolver
 ↓
Temporal Resolver
 ↓
Discovery Intent Classifier
 ↓
Search Planner
 ↓
Query Expansion
 ↓
┌────────────────────────────────────┐
│ Internal SponSays index            │
│ Existing structured providers      │
│ Google Places                      │
│ Live Web Search Gateway            │
│ Official-source lookup             │
└────────────────────────────────────┘
 ↓
EXISTING SPONSAYS PIPELINE
 ↓
Extraction
 ↓
Canonical Activity/Event schema
 ↓
Entity resolution
 ↓
Deduplication
 ↓
Provenance
 ↓
Confidence
 ↓
Freshness
 ↓
Availability
 ↓
Safety
 ↓
NEW TEMPORAL CONSISTENCY CHECK
 ↓
NEW LOCAL / TOURIST SIGNALS
 ↓
Existing Recommendation Engine
 ↓
NEW Opportunity-Cost / Why-Now scoring
 ↓
NEW Trip Coverage Optimisation
 ↓
Diversity / Randomisation
 ↓
Evidence-backed recommendations

```

---

# 39. MVP Implementation Priority

Implement in this order.

## M1 — Essential

```text
Temporal Resolver
Search Planner
Query Expansion
Live Web Search Gateway
Date-scoped searching
Current-state verification trigger
Search recovery
Temporal consistency validation

```

These capabilities produce the largest improvement in SponSays' ability to discover **what is actually happening**.

## M2 — Local Intelligence

```text
Local Experience classifier
Tourist bias
Neighbourhood intelligence
Conversational location persistence
Conversational constraint inheritance

```

These enable:

```text
"What do locals do?"
"Something less touristy."
"Where would people who live here go?"

```

## M3 — Decision Intelligence

```text
Trip Coverage Optimiser
Opportunity Cost
Why Now score
Evidence bundles
Search confidence

```

These move SponSays from search toward **decision-making**.

## M4 — Experience Construction

```text
Composite experiences
Open-time gap detection
Event + neighbourhood sequencing

```

These enable SponSays to generate experiences rather than isolated places.

---

# 40. Critical Product Principle

Do **not** attempt to replicate ChatGPT by simply attaching a web search API to the application.

The valuable system is:

```text
Search intelligence
+
live external discovery
+
SponSays verification
+
SponSays ranking
+
SponSays spontaneity logic

```

The live search engine's role is:

> Find candidates that SponSays does not already know about.

The existing SponSays system's role is:

> Decide whether those candidates are real, safe, available and worth recommending.

And the new decision-intelligence layer's role is:

> Decide why this particular activity is the best thing for this particular person to do at this particular moment.

That separation should remain a core architectural rule.

---

# Implementation Instruction for Codex

Review the existing `mingjenou/sponsays-mobile` repository before making changes.

Do **not** recreate existing:

- provider adapters;
- Activity/Event schemas;
- Google Places infrastructure;
- entity resolution;
- deduplication;
- provenance;
- confidence scoring;
- freshness infrastructure;
- availability validation;
- safety filters;
- recommendation scoring;
- Safe / Spontaneous / Chaos controls;
- preference/history infrastructure.

First identify where the existing discovery pipeline currently begins.

Then introduce the missing **Search Intelligence Layer immediately before candidate retrieval** and the missing **Temporal / Local / Trip intelligence immediately before final ranking**.

Produce:

1. proposed files to add;
2. existing files requiring modification;
3. interfaces and TypeScript types;
4. database migrations if required;
5. environmental variables required for a web-search provider;
6. provider abstraction for web search;
7. TemporalResolver;
8. SearchPlanner;
9. QueryExpander;
10. SearchRecovery;
11. TemporalConsistencyValidator;
12. LocalExperienceClassifier;
13. TripCoverageOptimiser;
14. automated unit tests;
15. integration tests;
16. mocked provider fixtures.

Do not write production code until the proposed integration points have been checked against the current repository architecture.

The objective is to **extend the existing SponSays recommendation engine, not replace it**.