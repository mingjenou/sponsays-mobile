# SponSays global platform requirements

Status: canonical migration summary, prepared 2026-08-28.

## Platform principle

SponSays is a global platform physically validated first in Adelaide. Adelaide is an explicit demo and validation fixture—not an architectural home market, production fallback, or universal default.

The intended sequence is Adelaide validation followed by London expansion validation. Historical dates are not commitments.

## Location authority

- Preserve explicit current-device, destination, viewport, demo, and fallback authorities.
- Never silently substitute one authority for another.
- Resolve destinations to stable identity, coordinates, country, region/locality, and IANA timezone before use.
- Use material viewport movement plus explicit refresh for map discovery.
- Provider market capability is evidence-based; unknown is the safe default.

## Time and calendar

- Evaluate NOW and FUTURE in the destination's resolved IANA timezone.
- Do not use device-local time for a remote destination.
- Handle overnight opening intervals and cross-midnight events explicitly.
- Week start, weekend convention, public holidays, and cultural temporal defaults are replaceable market policy—not hard-coded universal facts.
- Event timing must include start/end certainty, arrival feasibility where authoritative, and expired-event exclusion.

## Language and locale

- English is the replaceable MVP provider-search policy, not a universal market assumption.
- Provider query language, display locale, and canonical data fields remain separate concerns.
- New language policies must not require rewriting canonical provider request types.
- User-visible formatting follows locale while machine contracts remain stable.
- Translated or long text must fit accessible layouts.

## Units, currency, and budget

- Presentation distance and units follow market/user context without changing canonical calculations.
- Budget filters remain semantic relative provider levels unless reliable currency-specific price evidence exists.
- Do not invent currency amounts from provider price levels.
- Currency presentation requires known currency authority.
- Unit/currency helpers remain vendor-neutral and centrally configured.

## Provider and market capability

- Source Registry describes sources and evidence; market capability describes where a provider or feature is known to work.
- Capability resolution must be deterministic from most specific to least specific.
- A global or country wildcard cannot shadow a more-specific city rule.
- Unsupported or unknown markets degrade honestly instead of falling back silently to Adelaide.
- New providers enter through adapters and the existing verification/decision pipeline.

## Privacy and safety across markets

- Exact device coordinates stay in approved location and routing paths.
- Web search uses coarse locality.
- Legal access, source terms, age/safety constraints, accessibility, cultural expectations, and retention requirements may vary by market and require current review.
- Physical validation in one market does not establish safety or provider completeness in another.

## Validation

The repository contains a simulated 14-city global validation harness. It tests structural portability but does not replace:

- physical current-location testing;
- local provider coverage analysis;
- local legal/compliance review;
- language and formatting review;
- market-specific safety and suitability evaluation;
- real user research.

London readiness requires a dedicated physical and product gate covering providers, destination-local time, locale/language, pounds sterling, metric/imperial presentation expectations, transport assumptions, local categories, event sources, and source legality.

## Acquisition and vendor portability

- Keep canonical domain logic vendor-neutral.
- Keep platform policy in reviewed proprietary source or controlled server configuration.
- Avoid personal account or local filesystem identifiers in production configuration.
- Maintain a technical asset register and transfer-ready account inventory.
- Replacing Google, Ticketmaster, Brave, Routes, Supabase, or another vendor must not require rewriting the decision product.
