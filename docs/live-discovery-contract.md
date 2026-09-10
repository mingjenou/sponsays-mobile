# Live discovery evidence candidate contract

## Purpose

This local-only boundary prepares discovery records for the existing `PlaceCandidate` recommendation input. It does not fetch providers, call AI, change the mock provider, or connect the contract to a screen or persistence path.

The boundary keeps a permanent place separate from a time-bound event occurrence:

- `PlaceEvidenceCandidate` is identified by `placeIdentity` and must be verified open.
- `EventOccurrenceEvidenceCandidate` has separate event, occurrence and venue identities. The occurrence identity, not the venue or parent event identity, becomes the projected `PlaceCandidate.id`. Its timing includes an explicit destination/event timezone expressed as a non-empty IANA timezone identifier such as `Australia/Adelaide`.

## Evidence rules

Every critical field is a non-empty set of `EvidenceClaim` values. Each claim carries:

- source identity and evidence kind (`live`, `mock` or `ai_generated`);
- source authority;
- retrieval, verification and expiry timestamps;
- factual confidence; and
- the claimed value.

Source authority and factual confidence are independent. An official source does not automatically make a claim high-confidence, and agreement from a lower-authority source does not cure a low-confidence claim.

The validator rejects a record before projection when critical evidence is missing, expired, temporally invalid, low-confidence, internally conflicting, or inconsistently labelled. It never resolves a conflict by silently choosing the most authoritative source. All critical claims must agree.

Evidence metadata timestamps and event start/end timestamps use the same canonical UTC format: ISO 8601 with a `Z` suffix, whole seconds, and optional three-digit milliseconds. Local, offset-only, ambiguous and calendar-invalid timestamps are rejected.

AI-generated material is not factual evidence. An `ai_generated` source variant exists only so the boundary can reject it explicitly; it can never produce a candidate.

Fixture sources must use `kind: 'mock'` with `authority: 'fixture'`. A successful projection retains `evidenceLabel: 'mock'`; fixture data is never reported as live. Mixing live and mock evidence in one projected record is rejected.

## Eligibility and projection

`projectVerifiedCandidate` accepts a deterministic `nowIso` and optional previously selected `expectedIdentity`. It projects only when:

- all required evidence passes the evidence rules;
- identity is unchanged when an expected identity is supplied;
- names, categories, addresses, tags and coordinates are valid;
- a place is verified open; or
- an event occurrence is scheduled, available or limited, has valid start/end times, and has not ended.

Optional facts are projected only when their supplied evidence also passes validation. Ratings must be from 0 through 5, review counts must be non-negative integers, price levels must be integers from 0 through 4, distances must be non-negative, and estimated durations must be positive. Event duration is derived from verified occurrence timing when a separately evidenced duration is absent.

The result is a discriminated union. `accepted` carries the existing `PlaceCandidate`, the original record kind and record ID, the evidence label, observed source authorities, and a frozen per-field provenance snapshot containing source IDs, confidence, retrieval time, verification time and expiry. That retained evidence supports finalist refresh and audit without relabelling mock data. `rejected` carries a deterministic reason and, when applicable, the failing field.

Only a place with verified opening availability sets `PlaceCandidate.isOpen`. Event availability is not opening-hours evidence, so event projections deliberately omit `isOpen` rather than fabricate it.

## Deliberate limits

This task does not rank candidates, apply user-specific distance/budget/time constraints, deduplicate provider results, choose source precedence, refresh providers, write data, or change recommendation behavior. Task 4B.2 must add event-aware engine eligibility before projected events can enter the current recommendation engine; until then, its fail-closed `isOpen` rule keeps event projections out. Later stages must consume only accepted projections and retain the one-recommendation SponSays flow.
