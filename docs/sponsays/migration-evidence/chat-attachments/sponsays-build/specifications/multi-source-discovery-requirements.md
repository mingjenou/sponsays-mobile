Yes. This is absolutely buildable, but the backend should be designed as a **multi-source discovery system**, not as one giant scraper.

The architecture I would add into **Sponsays Build** is:

> **Source discovery → ingestion → extraction → normalization → verification → deduplication → live-status checks → safety/legal checks → recommendation scoring → one Sponsays choice**

The key is that **raw internet content never goes straight to the user**.

## 1. Add a new backend module: Discovery Ingestion Layer

I would add this to the Sponsays Build plan immediately after the foundation/data layer and before the final recommendation engine.

### New module

**M1.5 — Multi-Source Discovery & Activity Intelligence**

Its job is to turn:

- travel blogs
- Expedia
- Booking.com
- Instagram
- TikTok
- Facebook events
- event websites
- tourism sites
- venue websites
- Google Places

into the same internal object:

### `ActivityCandidate`

Every candidate should eventually contain fields like:

```text
activity_id
title
description
category
subcategories

venue_name
venue_id
latitude
longitude
address
city
country
timezone

start_at
end_at
recurrence
open_now
next_close_at

price_min
price_max
currency
free

booking_required
availability_status
booking_url

solo_suitability
couple_suitability
group_suitability
family_suitability

indoor_outdoor
energy_level
duration_minutes
accessibility
dietary_attributes

source_type
source_name
source_url
source_external_id

source_published_at
source_last_checked_at

source_confidence
location_confidence
time_confidence
availability_confidence

trend_score
social_signal_score
novelty_score
quality_score
freshness_score

verification_status
legal_usage_status
```

That gives the recommendation engine one consistent format regardless of origin.

---

# 2. Use different acquisition methods for different sources

I would classify every data source into **five access levels**.

| LevelMethodExample |                            |                               |
| ------------------ | -------------------------- | ----------------------------- |
| **A**              | Official API               | Google Places, Booking.com    |
| **B**              | Partner/licensed API       | Expedia activities            |
| **C**              | Structured public web data | event websites, tourism sites |
| **D**              | Social discovery signal    | Instagram/TikTok/Facebook     |
| **E**              | User/venue submitted       | links, merchant portal        |

The engine should strongly prefer A/B data for factual availability while C/D sources are often better for **discoverability and trend detection**.

---

# 3. Google Places should become the factual backbone

I would make Google Places one of the primary **venue verification layers**.

Google's current Places API can provide:

- nearby/text place search
- Place IDs
- coordinates
- ratings/reviews
- photos
- price level
- business status
- regular hours
- current opening hours
- `openNow`
- next opening time
- next closing time
- special hours. ([Google for Developers](https://developers.google.com/maps/documentation/places/web-service/reference/rest/v1/places?utm_source=chatgpt.com "REST Resource: places  |  Places API  |  Google for Developers"))

That is ideal for the infrastructure we previously discussed around preventing Sponsays from suggesting businesses that are closed.

### Example

Instagram discovers:

> “New hidden cocktail bar in Shoreditch.”

Sponsays extracts the venue.

Then:

```text
Instagram signal
      ↓
Entity resolution
      ↓
Google Places
      ↓
Place ID
      ↓
Business status = OPERATIONAL
      ↓
Open now = true
      ↓
Next close = 01:00
      ↓
Candidate verified
```

This is much safer than trusting the Instagram post's opening-hours text.

---

# 4. Expedia is increasingly feasible

This is promising.

Expedia now documents a **Rapid Activities API** intended specifically for activities and experiences.

It can expose:

- experiences
- activities
- locations
- categories
- descriptions
- imagery
- attributes
- booking
- tickets
- potentially availability.

The API is currently in early-access preview, with beta programs scheduled for Q3 2026 and general availability planned for 2027. ([Expedia Group Developers](https://developers.expediagroup.com/rapid/activities?locale=en_US\&utm_source=chatgpt.com "Activities - Expedia Group Developer Hub"))

That timeline could align extremely well with Sponsays' development.

### Sponsays integration

```text
Expedia
   ↓
Expedia Adapter
   ↓
Activity Normalizer
   ↓
Sponsays ActivityCandidate
   ↓
Recommendation Engine
```

I'd apply to the Expedia partner program early rather than waiting until launch because Rapid production access requires partner onboarding. ([Expedia Group Developers](https://developers.expediagroup.com/rapid/setup?locale=en_US\&utm_source=chatgpt.com "Get started - Expedia Group Developer Hub"))

### Later monetisation

If Expedia gives:

> Pottery workshop — £32

and Sponsays chooses it:

> **Sponsays says: Pottery Workshop**

user taps **I'm In**

↓

Expedia booking.

That creates potential affiliate/commission revenue.

---

# 5. Booking.com is also viable

Booking.com now has an **Attractions API beta** capable of searching:

- attractions
- activities
- experiences

by:

- location
- dates
- currency
- preferences/filters

and it can return **real-time availability and current prices**. ([Booking.com](https://developers.booking.com/demand/docs/attractions/search-attractions?utm_source=chatgpt.com "Search for attractions Beta"))

That's very useful for Sponsays.

### Example

User:

> London
> £40
> Saturday
> 3 hours

Backend:

```text
Booking Attractions search
        ↓
25 bookable experiences
        ↓
hard filters
        ↓
Sponsays ranking
        ↓
one recommendation
```

Booking.com explicitly warns that availability/pricing should be checked again before showing stored inventory, so we should treat it as **live inventory**, not something cached indefinitely. ([Booking.com](https://developers.booking.com/demand/docs/attractions/search-attractions?utm_source=chatgpt.com "Search for attractions Beta"))

---

# 6. Travel blogs require a different approach

Travel blogs are extremely valuable because they discover things that structured APIs often miss:

> hidden bars
> local markets
> unusual walks
> neighbourhood favourites
> pop-ups
> viewpoints
> independent businesses

But I would **not indiscriminately scrape every travel site**.

Build:

## Web Discovery Service

It searches/indexes only:

1. permitted pages
2. publicly accessible content
3. sites whose terms allow the intended use
4. structured metadata
5. licensed feeds where available.

Then use an AI extraction model.

Example article:

> “17 unusual things to do in London this weekend.”

AI extracts:

```text
Candidate 1
Name: God's Own Junkyard
Category: gallery / unusual attraction
Location: Walthamstow
Evergreen: probably
Confidence: 0.84
Source: travel blog
```

It **doesn't immediately recommend it**.

Then verification begins:

```text
Travel blog
   ↓
Candidate extraction
   ↓
Google Places match
   ↓
Official venue website
   ↓
Opening hours
   ↓
Location
   ↓
Operational status
   ↓
Candidate accepted
```

Travel blogs therefore become:

> **Discovery sources**

rather than:

> **truth sources.**

That distinction is important.

---

# 7. Event websites are especially valuable

A lot of modern event pages expose structured **Schema.org Event** data.

The standard can include:

- event name
- location
- start date/time
- status
- organiser
- ticket offer
- price
- availability
- URL. ([Schema.org](https://schema.org/Event?utm_source=chatgpt.com "Event - Schema.org Type"))

That means Sponsays can build a structured-event parser.

### Example HTML

Website contains:

```text
@type: Event
name: Rooftop Cinema
startDate: 2026-08-28T19:30
location: Adelaide
price: 25
availability: InStock
```

Sponsays reads this automatically.

### This should be one of our strongest web-ingestion methods.

Because we're reading structured data rather than trying to infer everything from arbitrary prose.

---

# 8. Build an Event Crawler Registry

Don't crawl “the internet.”

Maintain:

```text
source_registry
```

For example:

```text
source:
    adelaide_fringe

access_method:
    structured_web

crawl_permission:
    approved

refresh:
    every 2 hours

parser:
    schema_org_event

reliability:
    0.96
```

Another:

```text
source:
    local_food_blog

access_method:
    webpage

refresh:
    daily

parser:
    ai_article_extractor

reliability:
    0.70
```

This makes crawling controlled and auditable.

---

# 9. Instagram is more difficult

This is one of the areas where I would **not build the company around unrestricted public API access**.

Broad commercial access to every public Instagram post is not something we should assume will be available indefinitely.

Instead I would use **four pathways**.

### Instagram Path A — Venue-connected accounts

A business connects its Instagram account to Sponsays.

Then Sponsays can ingest permitted content from that account through approved APIs/integrations.

This is ideal long-term.

---

### Instagram Path B — Venue submits Instagram URL

Merchant portal:

> Add event

Paste:

> instagram.com/p/....

Sponsays extracts permitted data from the provided resource or requests structured details from the venue.

This turns the venue into the data provider.

---

### Instagram Path C — User submits post

User:

> “Sponsays, find this.”

Paste Instagram link.

We process it as a user-supplied discovery lead, subject to permitted access.

This is very powerful.

Imagine users sharing:

> reels
> TikToks
> event posts

into Sponsays.

The product can say:

> **Saved. I'll remember this type of activity.**

---

### Instagram Path D — external web discovery

Some public Instagram pages/posts are indexed by ordinary search engines.

Web search can sometimes identify them.

But this should be:

> discovery signal only.

Not guaranteed inventory.

---

# 10. TikTok is similar — and more restricted

TikTok technically offers a Research API that can query public videos by:

- keyword
- hashtag
- region
- creation date
- engagement. ([TikTok Developers](https://developers.tiktok.com/docs/en/research-api-specs-query-videos?utm_source=chatgpt.com "Query Videos | TikTok for Developers"))

However, TikTok states its Research Tools are for qualifying **independent/non-profit research organisations**, so that is **not an appropriate commercial Sponsays ingestion strategy**. ([TikTok Developers](https://developers.tiktok.com/docs/en/about-research-api?utm_source=chatgpt.com "About Research Tools | TikTok for Developers"))

Therefore I would **not architect Sponsays around the Research API**.

Instead use:

### TikTok pathway

```text
Creator/venue partnership
        +
user-shared TikTok URLs
        +
permitted commercial integrations
        +
public web discovery
```

TikTok also launched **TikTok GO for Dining** and associated software-as-a-service APIs in January 2026, which is worth monitoring for possible commercial local-discovery integrations. ([TikTok Developers](https://developers.tiktok.com/doc/changelog?utm_source=chatgpt.com "TikTok for Developers"))

That could become highly relevant.

---

# 11. Build social sources as “Trend Sensors”

This is the big architectural insight.

Don't try to treat Instagram and TikTok as databases.

Treat them as:

# **Trend Sensors**

Suppose the system detects:

```text
47 posts
+
12 videos
+
high engagement growth
+
same venue
+
same weekend
```

That tells Sponsays:

> Something is happening here.

Then verify elsewhere.

Example:

```text
TikTok / Instagram
        ↓
Trend Detector
        ↓
"The Garden of Unearthly Delights"
        ↓
Event website
        ↓
Official dates
        ↓
Google Maps
        ↓
Location/open status
        ↓
verified candidate
```

Now social media contributes value without being the sole authority.

---

# 12. Facebook Events

Facebook Events can still be a useful **discovery layer**, but I would similarly avoid making unrestricted Facebook crawling a critical dependency.

Pathways:

### Venue-managed Page

Venue connects Page/business account.

↓

import its own event data where permitted.

### Public event URLs

User/venue submits event URL.

↓

extract the event information we have permission to access.

### Search discovery

Search engines/event aggregators identify public event pages.

↓

verify against official organiser/venue source.

---

# 13. Tourism platforms

These should receive relatively high trust.

Examples:

- official city tourism boards
- state tourism bodies
- VisitBritain
- South Australian Tourism Commission
- city council event calendars
- museum/venue APIs
- destination management organisations.

They are excellent for:

- attractions
- festivals
- seasonal events
- trails
- cultural venues
- public attractions.

Create:

```text
TourismProviderAdapter
```

instead of writing custom recommendation logic for every provider.

---

# 14. The adapter architecture matters enormously

Every source should implement roughly the same interface:

```text
interface DiscoveryProvider {

    search(location, time_window, query)

    fetch(id)

    refresh(id)

    normalize()

    sourceConfidence()

}
```

Then:

```text
GooglePlacesProvider
ExpediaProvider
BookingProvider
TourismProvider
EventWebProvider
BlogProvider
SocialSignalProvider
MerchantProvider
```

The recommendation engine doesn't care where an activity originated.

That gives us huge flexibility.

If one provider stops working:

> disable adapter.

Sponsays continues operating.

---

# 15. Create a Source Confidence Score

Every piece of information should carry provenance.

Example:

### Event start time

Official venue:

**0.99**

Booking platform:

**0.97**

Tourism website:

**0.94**

Travel blog:

**0.72**

Instagram venue post:

**0.82**

Random TikTok:

**0.35**

User report:

**0.50**

We should not hard-code those exact numbers without testing, but the principle is essential.

---

# 16. Confidence should work per field

Better still:

Don't give the entire activity one confidence score.

Give each **attribute** a confidence score.

Example:

```text
activity:
Rooftop Jazz

venue confidence:
0.99

location confidence:
0.99

start time confidence:
0.94

price confidence:
0.82

availability confidence:
0.55

vegetarian confidence:
0.90
```

Then the engine knows where uncertainty exists.

---

# 17. Cross-source verification

This is one of the strongest features we can build.

Suppose three sources say:

### Instagram

Saturday 8pm.

### Venue website

Saturday 8pm.

### Event ticketing platform

Saturday 8pm.

Confidence becomes extremely high.

If:

Instagram:

> Friday

official venue:

> Saturday

Then:

**official venue wins.**

---

# 18. Build a Source Authority hierarchy

For dates/times:

```text
Official event organiser
>
Official venue
>
Booking/ticket provider
>
Tourism board
>
Google
>
Blog
>
Social post
>
user generated
```

For venue opening hours:

```text
Official venue
+
Google current opening hours
```

For popularity:

```text
Social engagement
+
reviews
+
booking velocity
```

Different sources should dominate different fields.

---

# 19. Deduplication becomes critical

Imagine:

Expedia:

> London Eye Experience

Booking:

> London Eye Ticket

Blog:

> Visit London Eye

Instagram:

> @londoneye

Google:

> London Eye

Without entity resolution, the system sees five activities.

We need:

# Entity Resolution Service

Compare:

```text
name similarity
coordinates
address
website
phone
provider IDs
venue
event time
```

Then unify them under:

```text
canonical_activity_id
```

All source records remain attached.

---

# 20. Provenance database

Create:

```text
activity_sources
```

Example:

| activitysourceexternal ID |           |        |
| ------------------------- | --------- | ------ |
| A123                      | Google    | abcXYZ |
| A123                      | Booking   | 93847  |
| A123                      | Expedia   | 22891  |
| A123                      | Instagram | URL    |
| A123                      | Website   | URL    |

This gives Sponsays something very powerful:

> **one activity with multiple evidence sources.**

---

# 21. Freshness must affect probability

This relates directly to our probability discussions.

An event happening:

**tonight only**

should usually receive a greater urgency boost than:

> museum open every day.

Introduce:

# `scarcity_score`

Example concept:

```text
one-night-only event        1.00
weekend festival            0.90
temporary exhibition        0.70
seasonal attraction         0.60
permanent attraction        0.20
restaurant                  0.10
park                        0.05
```

Again, values should be tested rather than assumed.

Then:

```text
recommendation_score +=
scarcity_weight × scarcity_score
```

This implements something we've already discussed:

> **prioritise opportunities the user may not get another chance to experience.**

---

# 22. Social trend score

We can add:

```text
trend_score
```

Potential inputs:

- number of recent mentions
- velocity of mentions
- engagement
- number of independent creators mentioning it
- search interest
- ticket velocity
- recent reviews.

Importantly:

> 50 posts over the last 24 hours

can matter more than:

> 5,000 posts over ten years.

So use **velocity**, not just total popularity.

---

# 23. But trend should never dominate quality

Otherwise Sponsays becomes TikTok recommendations.

Suggested conceptual structure:

```text
utility_score =
personal_fit
+ context_fit
+ novelty
+ quality
+ urgency
+ trend
```

but with safety/feasibility as hard gates.

Trend should influence selection, not decide it.

---

# 24. Availability verification should happen twice

This is important technically.

### Stage 1 — Candidate generation

Check:

> appears available.

### Stage 2 — Final recommendation

Immediately before Sponsays displays:

> **Sponsays says: rooftop cinema**

run:

# Final Validation

```text
still open?
event not cancelled?
ticket availability?
travel time still reasonable?
weather still compatible?
booking window valid?
```

Only then show it.

---

# 25. Recommendation transaction

Internally:

```text
POST /recommendations
```

could run:

```text
1. Load user context
2. Retrieve candidate pool
3. Remove hard-invalid candidates
4. Refresh stale candidates
5. Check availability
6. Safety rules
7. Rank
8. Probability distribution
9. Draw candidate
10. FINAL VALIDATION
11. Return ONE
```

That final validation step is crucial.

---

# 26. Introduce fallback chains

Suppose Booking.com goes offline.

Don't fail.

```text
Booking unavailable
        ↓
Expedia
        ↓
local event APIs
        ↓
Google Places
        ↓
verified web sources
```

We can define:

```text
provider_health
```

and automatically reduce traffic to unhealthy providers.

---

# 27. Where access is impossible: build demand

You asked to keep thinking until things become possible.

This is where we shouldn't try to defeat technical restrictions.

We create alternative routes.

## If Instagram API won't expose enough content

Build:

### Sponsays Venue Portal

Businesses submit:

- activity
- offer
- event
- Instagram/TikTok URL
- availability.

---

## If TikTok access is restricted

Build:

### Share to Sponsays

User sees TikTok:

> Hidden London ramen bar.

Share → Sponsays.

The app parses the link/context where permitted.

Then:

> **Want me to remember this?**

Now TikTok becomes a **customer acquisition source** rather than something Sponsays must scrape.

---

# 28. Share-to-Sponsays could be huge

Imagine iPhone share sheet:

```text
Instagram
TikTok
Chrome
Safari
Facebook
        ↓
Share
        ↓
Sponsays
```

Then:

> **Added to your discovery profile.**

AI extracts:

```text
activity
location
category
visual vibe
budget estimate
```

Later:

> Sponsays says this ramen place.

That gives us personalised social discovery without needing unrestricted social-platform APIs.

---

# 29. Build a merchant publishing network

Eventually:

```text
business.sponsays.com
```

Venue:

> “We have 8 spaces left tonight.”

They publish:

```text
Pottery Workshop
Tonight
7:00 PM
8 tickets
£35
```

Sponsays immediately increases:

```text
availability confidence
scarcity score
```

Now you are no longer dependent entirely on third-party platforms.

This is strategically important.

---

# 30. Long-term: Sponsays should become its own activity graph

Initially:

```text
Google
Booking
Expedia
Blogs
Social
Tourism
Events
```

feed Sponsays.

Over time Sponsays builds:

# **Sponsays Activity Graph**

containing relationships between:

```text
People
Places
Activities
Events
Interests
Time
Weather
Friends
Neighbourhoods
Venues
Trends
```

For example:

```text
User
likes → jazz
avoids → large crowds
lives → London
has visited → Soho
has not visited → Dalston

Activity
category → live music
location → Dalston
starts → 20:00
capacity → small
trend → rising
scarcity → tonight only
```

That becomes a meaningful technology asset.

---

# 31. Updated Sponsays Build architecture

I would now formalise the backend as:

```text
                    DISCOVERY SOURCES
                           │
       ┌───────────────────┼───────────────────┐
       │                   │                   │
    Official             Web                Social
      APIs              Sources             Signals
       │                   │                   │
 Google Places         Event pages        Instagram
 Booking.com           Blogs              TikTok
 Expedia               Tourism            Facebook
       │                   │                   │
       └──────────────┬────┴───────────────────┘
                      ↓
              PROVIDER ADAPTERS
                      ↓
                RAW SOURCES
                      ↓
             AI DATA EXTRACTION
                      ↓
             ENTITY RESOLUTION
                      ↓
               DEDUPLICATION
                      ↓
             ACTIVITY CANDIDATE
                      ↓
         CROSS-SOURCE VERIFICATION
                      ↓
         ┌────────────┼────────────┐
         ↓            ↓            ↓
      Places       Official      Booking
     verification   website     availability
         └────────────┼────────────┘
                      ↓
             HARD SAFETY FILTER
                      ↓
              ACTIVITY GRAPH
                      ↓
            RECOMMENDATION ENGINE
                      ↓
              FINAL LIVE CHECK
                      ↓
               🎲 SPONSAYS
                      ↓
              ONE EXPERIENCE
```

---

# 32. Database additions for Sponsays Build

I'd add these tables:

```text
providers
provider_credentials
provider_health

raw_source_items
source_documents

venues
activities
events

activity_sources
activity_occurrences

activity_prices
activity_availability

activity_attributes

social_signals
trend_snapshots

activity_verifications
field_confidence

canonical_entities
entity_aliases

recommendation_candidates
recommendation_runs
recommendation_decisions

merchant_submissions
user_shared_discoveries
```

This is probably the right level of architecture for future multi-city scaling.

---

# 33. MVP: do NOT build everything immediately

For the first Adelaide build, I would start with:

### MVP Sources

**1. Google Places**
→ permanent businesses/venues.

**2. Selected official event websites**
→ temporary activities/events.

**3. Tourism sources**
→ attractions.

**4. Manually curated source registry**
→ Adelaide-specific content.

**5. User/administrator submissions**
→ fill gaps.

Then:

### V1.1

Booking Attractions.

### V1.2

Expedia Activities when access becomes available.

### V1.3

Social trend discovery.

### V1.4

Share-to-Sponsays.

### V2

Venue publishing platform.

That avoids spending months fighting Instagram before the core product is validated.

---

# 34. London makes this architecture even more important

This backend solves the relocation/expansion issue we discussed.

Adding London becomes:

```text
city = London
```

Then connect:

- Google inventory
- Booking inventory
- Expedia inventory
- London tourism sources
- London event sites
- London blogs
- social trend detectors
- merchant sources.

The recommendation system doesn't change.

That means:

> **Adelaide validates the engine. London validates the ingestion architecture at scale.**

---

# 35. One more feature I'd add: Source Diversity

We should prevent the app from becoming dependent on one commercial provider.

For example, if the top 50 recommendations all come from Booking because those records are structured nicely, Sponsays stops discovering truly interesting local experiences.

Create:

```text
source_diversity_penalty
```

so candidate selection intentionally preserves:

- commercial activities
- free activities
- independent venues
- temporary events
- public spaces
- hidden/local discoveries.

This directly protects the **serendipity** principle.

---

# 36. The recommendation formula should now expand

Our earlier model was roughly:

[
Score =
Preference +
Time +
Distance +
Budget +
Availability +
Novelty +
SocialFit
]

I would now evolve it to conceptually include:

[
Score\_i =
w\_pP\_i+
w\_cC\_i+
w\_nN\_i+
w\_qQ\_i+
w\_fF\_i+
w\_uU\_i+
w\_tT\_i+
w\_sS\_i
]

where:

**P** = personal fit
**C** = contextual fit
**N** = novelty
**Q** = quality
**F** = freshness
**U** = urgency/scarcity
**T** = trend
**S** = serendipity

Then multiply or gate it through:

**availability confidence**

and:

**source confidence**.

Safety, legality, opening status and hard user constraints remain **filters**, not merely weights.

---

# 37. What I would put into Sponsays Build now

### **M1.5 — Multi-Source Discovery Infrastructure**

**Objective:** Build a provider-independent activity intelligence layer capable of sourcing, verifying and normalising real-world activities from commercial APIs, public web sources, social discovery signals, tourism sources and first-party submissions.

### Deliverables

1. canonical Activity schema
2. Provider Adapter interface
3. Google Places adapter
4. structured Event parser
5. web article extraction service
6. entity-resolution engine
7. deduplication service
8. provenance/source database
9. per-field confidence scoring
10. freshness engine
11. live availability checker
12. source authority rules
13. safety/legality filter
14. trend signal schema
15. final recommendation validator
16. provider-health/fallback system
17. admin source registry
18. user-shared discovery architecture
19. future merchant portal schema
20. analytics for source quality.

### Acceptance criterion

The backend should be able to receive five different records for the same experience from five different sources and produce:

> **one canonical, verified, fresh activity record suitable for the Sponsays recommendation engine.**

---

## The bigger strategic implication

This changes Sponsays from:

> **an app that searches APIs for things to do**

into:

> **an activity intelligence platform that continuously assembles a live picture of what is possible around a person right now.**

That is a significantly stronger technical foundation.

And it solves the difficult-source problem in the right way: **we do not make the business dependent on bypassing Instagram, TikTok or Facebook restrictions.** When direct data isn't commercially available, we use permitted discovery signals, venue partnerships, user sharing, structured web sources and cross-source verification instead.

That makes the architecture much more robust—and much more capable of eventually moving from Adelaide to London and then adding cities without rebuilding the recommendation engine.