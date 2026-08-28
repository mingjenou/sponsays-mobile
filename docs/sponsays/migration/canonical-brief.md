# SponSays canonical brief

Status: repository foundation; subject to normal review and pull-request gates

## Product purpose

SponSays reduces decision fatigue by turning a small amount of context into one realistic real-world recommendation.

The clearest promise is:

> SponSays turns “What should I do?” into something worth going out and doing.

The core interaction is:

```text
minimal context -> feasibility and eligibility -> controlled decision -> one recommendation -> action
```

SponSays must not become a directory, list-first marketplace, generic search engine, travel browser, social feed, map clone or infinite-swipe product.

## Product doctrine

- More intelligence underneath; fewer decisions above.
- One primary recommendation at a time.
- Hard feasibility precedes scoring, novelty and controlled randomness.
- Spontaneity is a system behaviour, not uncontrolled randomness.
- A user may reject a bounded number of recommendations before being prompted to change context.
- `I'M IN` is the primary acceptance action; replacement is secondary.
- The product should optimise for real-world action, not time spent in the app.

## AI role

AI may interpret vague human intent, structure optional explanations and assist within bounded candidate sets. It must not invent places, opening hours, events, prices or availability. It must not bypass deterministic eligibility, safety, provider policy or server-side revalidation.

The intended relationship is:

```text
providers establish what exists
SponSays verifies what is feasible
AI helps interpret intent
deterministic policy controls eligibility and ranking
SponSays returns one decision
```

## Discovery and recommendation architecture

The current architectural direction is provider-agnostic:

1. resolve one immutable discovery context;
2. query bounded provider adapters;
3. normalise candidates into canonical place, event or activity types;
4. apply hard eligibility and final validation;
5. score deterministically;
6. select from a bounded pool with versioned, controlled randomness;
7. optionally use bounded AI downstream of eligibility;
8. revalidate server-side before persistence or action;
9. preserve provenance, confidence and freshness.

Stable systems already represented in the repository must be extended rather than duplicated: `DiscoveryContext`, `ActivityCandidate`, eligibility/final validation, Decision Policy, Search Intelligence, Result Controls, Around Me lifecycle, Route Intelligence, Source Registry, Entity Resolution and Temporal Verification.

## Around Me

Around Me is a supporting discovery map, not the primary SponSays experience.

When foreground location permission and a real device fix are available, it should show a native live user-location point that is visually distinct from recommendation pins. The point must never be fabricated from Adelaide demo coordinates, destination coordinates or the viewport centre. Panning must not cause the camera to continuously snap back. Provider failure must not erase a still-valid user-location fix.

The live point applies to authenticated live Around Me. Signed-out Around Me
remains an explicitly labelled Adelaide demo: it does not request or display a
device location, and it must never turn demo coordinates into a user point.

Around Me pins remain subject to eligibility and availability. Moving the map, selecting pins and refreshing the viewport must not alter the meaning of the user-location indicator.

## Location and global portability

SponSays is a global platform physically validated first in Adelaide.

Adelaide may be an explicitly labelled demo and physical-test fixture. It is not a production fallback, architectural home market or global default. Current location, destination and map viewport are separate authorities. Destination-local timezone must remain attached to destination discovery.

Exact coordinates stay within device-authoritative location and route paths. Coarse locality may support web discovery; exact coordinates must not be sent to Brave web search.

## Data, privacy and provider boundaries

- Provider credentials and service-role credentials remain server-side.
- Signed-out demo activity remains local.
- User-owned Supabase data requires Row Level Security.
- Database or provider failures must not block reveal, replacement, acceptance or directions.
- Provider facts remain attributed; unknown stays unknown.
- Raw provider payloads and restricted provider content are not durable product data without an approved retention and rehydration policy.
- Git history does not prove live migrations, Edge Function deployment SHAs or live secrets/configuration.

## UX and brand

The approved direction is calm, warm and decision-first. The current repository uses the Option 1 visual system with Location Blue, Warm Cream, Ink, Action Coral and Mist. Colour carries meaning and must remain accessible.

Filters are optional precision controls, not a compulsory form. The normal journey should continue to work with little or no input.

## Business and validation hypotheses

The research conversations identify Adelaide as the initial validation market and London as a likely expansion market. These are strategic hypotheses, not implementation defaults.

The strongest validation model tests discovered utility, not only stated need:

- observe decision friction;
- let users experience SponSays;
- measure acceptance, completion, repeat use, rejection reasons and referrals;
- compare problem-aware and problem-unaware users;
- distinguish validated evidence from illustrative targets.

Funding, Kickstarter tiers, valuations, market sizes, grants, provider availability and competitor claims in historical chats must be freshly researched before external use.

## Operating model

- Current Git and live-system evidence outrank chat memory.
- Only one repository write owner may target a branch at a time.
- Read-only research and review can run in parallel.
- Every write starts from an exact branch/SHA/upstream/clean-tree preflight.
- Drift stops the task; agents never silently reset, stash, merge, rebase or repair.
- No merge, deployment, migration, secret change or branch deletion occurs without explicit authority.
- Architecture reviews end with an explicit gate decision and explain why.
