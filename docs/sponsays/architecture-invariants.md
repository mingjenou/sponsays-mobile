# SponSays architecture invariants

Status: canonical migration summary, prepared 2026-08-28.

These invariants protect the current product architecture. Historical prompts may propose broader systems, but they do not authorize replacement of implemented boundaries.

## Authority and separation

1. Current remote Git and verified branch state outrank chat history.
2. Screens, reusable UI, domain logic, provider adapters, and persistence services remain separated.
3. `DiscoveryContext` is the immutable request context across provider acquisition, cache identity, eligibility, selection, persistence, and result actions.
4. `ActivityCandidate` and existing discovery candidate contracts remain vendor-compatible canonical models.
5. Provider-specific translation happens at adapters; canonical domain logic does not import provider credentials or raw vendor assumptions.

## Decision pipeline

The authoritative shape is:

```text
intent/context
-> bounded provider acquisition
-> normalization and evidence
-> entity resolution/deduplication
-> temporal and availability verification
-> hard eligibility
-> scoring and decision lanes
-> bounded stochastic selection
-> final validation
-> one recommendation
```

- Hard constraints run before scoring.
- Final validation may reject a candidate that became stale or infeasible.
- Randomness varies good choices; it never rescues an ineligible candidate.
- Simple recommendation explanations are deterministic and do not require a model call.
- No provider or web result bypasses central Result Controls or suppression.

## Stable systems

Do not duplicate or casually rebuild:

- `DiscoveryContext`;
- `ActivityCandidate`;
- eligibility and final recommendation validation;
- Decision Policy and decision lanes;
- Search Intelligence;
- Result Controls;
- Around Me lifecycle;
- Route Intelligence;
- Source Registry and evidence;
- Entity Resolution;
- Temporal Verification.

Extend these systems through narrow contracts and adapters.

## Server and provider boundaries

- Google Places, Ticketmaster, Brave, and Google Routes credentials remain server-side.
- Privileged provider calls occur through authenticated Supabase Edge Functions.
- Mobile-safe public configuration is distinct from secret configuration.
- Web search accepts bounded queries and coarse locality, never arbitrary fetch targets or exact device coordinates.
- Structured web evidence remains non-participating until a reviewed activation milestone.
- Route evidence remains advisory until the user or product supplies authoritative travel-mode policy.

## Location and time authority

- Current device, destination, viewport, demo, and fallback locations are distinct authority types.
- Demo, destination, viewport centre, or fallback coordinates never masquerade as the physical user.
- Exact device coordinates stay within approved device-location, nearby discovery, and routing paths.
- Destination-local date/time uses resolved IANA timezone semantics.
- NOW and FUTURE are explicit; device timezone is not silently substituted for a destination timezone.

## Persistence and identity

- Supabase Auth owns user identity; public user data references `auth.users.id` by UUID.
- Row Level Security is mandatory for user-data tables.
- Signed-out activity remains local and must not be written to Supabase.
- Persistence is non-blocking for the recommendation journey.
- Database changes use reviewed migrations; migration presence in Git does not prove live application.
- Provider content retention requires separate terms/compliance approval.

## UX architecture

- The Do screen remains minimal and decision-first.
- Around Me is not the home-screen architecture.
- One recommendation is presented at a time.
- Shared design tokens, typography, controls, and `BrandMark` remain centralized.
- No global state library is added until real persisted cross-screen requirements justify it.

## Resilience and observability

- Provider calls are bounded by timeout, budget, and recovery policy.
- Unknown provider facts remain unknown.
- Provider degradation must produce controlled fallback or no-result states, not fabricated certainty.
- Logs and telemetry avoid credentials, exact-location leakage, and raw provider payloads.
- Automated tests use fixtures and do not depend on paid live APIs.

## Artificial intelligence boundary

The current runtime has no OpenAI dependency. Historical descriptions of “AI-assisted” SponSays express the product category and future direction, not current model execution.

If a language model is later introduced, it must be:

- optional rather than the sole path to a recommendation;
- downstream of deterministic eligibility and live evidence;
- constrained to structured, validated output;
- protected by timeouts, cancellation, cost controls, and deterministic fallback;
- prohibited from inventing venue, event, availability, price, safety, or location facts.

## Change rule

Any change to these invariants requires an explicit architecture decision, scoped branch, acceptance criteria, tests, independent review, and human approval where deployment, migrations, secrets, or provider compliance are involved.
