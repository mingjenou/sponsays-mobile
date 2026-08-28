# SponSays product requirements

Status: canonical migration summary, prepared 2026-08-28.

This document consolidates durable product intent from historical conversations and the current repository. When it conflicts with `AGENTS.md`, `docs/build-state.md`, current Git, or implementation, those higher-authority sources win.

## Product promise

**SponSays helps a person stop deciding and start doing.** The normal user provides a little context and receives one realistic real-world recommendation.

The core question is:

> SponSays, what should I do?

The core interaction is:

```text
context -> SponSays -> one recommendation -> I'M IN -> action
```

The product is for locals as well as travellers. It belongs broadly to local experience discovery and lifestyle technology, but its differentiator is decision-making rather than catalogue breadth.

## Required user outcome

- Reduce the time and mental effort needed to choose a real-world activity.
- Recommend something feasible for the user's actual location, time, budget, duration, party, and hard constraints.
- Prefer a confident decision over a long result list.
- Encourage exploration and controlled spontaneity without ignoring safety or suitability.
- Move the user out of the app and into the activity.

## Core journey

The founder journey remains:

```text
splash -> welcome/account choice -> Do -> idea/filters -> SponSays
-> one recommendation -> replacement or I'M IN -> action
```

Required behaviours:

1. Signed-out demo use remains possible.
2. The Do screen accepts minimal context and optional filters.
3. The SponSays action remains visually dominant.
4. The result is one recommendation, never a ranked directory.
5. **I'M IN** is the primary acceptance action.
6. **Not this one** is secondary and bounded; rejected places do not repeat in the session.
7. If no safe, feasible result exists, explain that calmly and invite a context change.
8. Directions may open the device's external maps app; SponSays does not provide turn-by-turn navigation.

## Discovery and decision requirements

- Retrieve real places and scheduled events only through approved provider boundaries.
- Normalize providers into the shared candidate model before eligibility and ranking.
- Treat discovery, verification, eligibility, ranking, selection, and presentation as separate concerns.
- Apply hard filters before scoring or spontaneous sampling.
- Validate the final selected result again before reveal.
- Use bounded weighted randomness among good candidates; do not expose a user-facing spontaneity level.
- Preserve source evidence, provenance, freshness, and uncertainty.
- Never claim that an event is happening, a venue is open, or inventory is available without sufficient evidence.
- Web evidence is not automatically eligible for recommendation.

## Context and filters

Supported context includes:

- current device location or a resolved destination;
- now or a destination-local future date/time;
- available duration;
- semantic relative budget;
- party size or compatibility group;
- search idea or discovery intent;
- current-session rejections and bounded recent context.

Presets remain one tap. Custom values use one focused editor at a time and appear as category-owned removable pills where appropriate. Filters are optional precision, not prerequisites.

## Around Me

Around Me is a supporting map for nearby opportunity awareness. It must:

- distinguish the native live device-location point from SponSays pins;
- never fabricate a user location from Adelaide demo, destination, fallback, or viewport coordinates;
- keep the live dot independent of provider results, pin selection, refresh state, and map movement;
- avoid continuously snapping the camera back after manual pan or zoom;
- retain valid pins during recoverable provider errors where the current implementation supports it;
- remain secondary to the decision-first Do experience.

## Accounts and persistence

- Supabase Auth owns authenticated identity.
- Signed-in profiles, preferences, recommendations, plans, favourites, and feedback may persist only through reviewed typed services and Row Level Security.
- Signed-out/demo activity remains local.
- Database failure must not block recommendation reveal, replacement, acceptance, or directions.
- Memories are private and lightweight in the MVP.

## Research and validation requirements

Historical research established useful hypotheses, not validated market facts:

- Test stated need, observed decision friction, and discovered utility separately.
- Include both problem-aware and problem-unaware participants.
- Measure recommendation acceptance, completion, repeat use, rejection reasons, time-to-decision, and referrals.
- Adelaide is the first physical validation market; London is the intended expansion test after portability and local supply are proven.
- Investor, funding, market-size, revenue, valuation, and adoption numbers remain hypotheses until supported by current evidence.

## Communication

- User-facing: SponSays uses real-world information and decision intelligence to recommend something nearby, suitable, and worth doing.
- Investor-facing: SponSays is a decision platform for real-world discovery, combining live place/event evidence with context, availability, safety, and controlled personalisation.
- Short pitch: **SponSays turns “What should I do?” into something worth going out and doing.**

The current app uses deterministic recommendation intelligence. It does not currently depend on an OpenAI model at runtime. Any future model integration requires a separately reviewed task and must remain downstream of deterministic eligibility and verification.

## Explicit non-goals for the MVP

- directory or list-first marketplace;
- social feed, followers, messaging, or influencer profiles;
- infinite swipe or engagement-maximising experience;
- bookings or a business advertising portal;
- points, cryptocurrency, or complicated subscriptions;
- broad travel itinerary planning;
- turn-by-turn navigation;
- unreviewed scraping or raw social-media ingestion.

## Requirement status

- Product promise and decision-first flow: **Confirmed current**.
- Core discovery, decision, persistence, filters, Around Me, and result actions: **Confirmed current in repository source**.
- Live deployment parity: **Unverified**.
- Adelaide beta metrics and latent-demand claims: **Unverified hypotheses**.
- Marketplace, merchant tools, social features, and large-scale monetisation concepts: **Deferred or superseded for MVP scope**.
