# SponSays Result Controls

Result Controls is the synchronous, deterministic participation boundary between existing hard eligibility and recommendation ranking. It does not discover candidates, call providers, score experiences, or replace final validation.

The authoritative flow is:

```text
candidate acquisition
→ existing eligibility
→ Result Controls
→ existing ranking and Decision Policy
→ final validation
→ one result
```

## Responsibilities

Eligibility continues to own opening hours, event schedule validity, distance, Available For, budget, already-shown identities, exploration suitability, overnight outdoor suitability, location integrity, and freshness. Result Controls calls that authority and maps its structured decisions into `ALLOW`, `HARD_EXCLUDE`, `REQUIRE_VERIFICATION`, or `SOFT_CONTROL`; it does not duplicate those rules.

Decision Policy still chooses the experience, including Decision Lanes, limited-time opportunity weighting, and controlled randomness. The optional `LIMITED_TIME`, `PERMANENT`, or `NEUTRAL` classification in Result Controls is diagnostic only and adds no score.

Final Validation remains the last volatile check of the selected winner. Result Controls is an earlier participation boundary and does not replace or duplicate the final validator.

## Structured evidence only

Safety and legal suppression require structured evidence such as `attributes.unsafe`, `attributes.blocked`, a non-approved legal usage status, an authoritative cancellation, or supplied moderation evidence. Candidate titles, descriptions, and web snippets are never keyword-scanned to guess that a real-world experience is unsafe or illegal.

`ActivityCandidate` provides the structured seam for verification status, recommendation eligibility, legal usage, event status, and bounded attributes. A `WebSearchLead` remains a `DISCOVERY_LEAD`; it cannot enter Result Controls or the recommendation engine without a later verification and normalization stage.

## Route evidence

Result Controls accepts route evidence produced beforehand for finalists. It performs no route call and never routes the raw candidate universe. The existing three-finalist maximum remains unchanged.

A high-confidence infeasible route can hard-exclude only when the travel mode is explicitly user-authoritative and the evidence explicitly confirms an authoritative current-device origin. An internally assumed mode can produce only a soft control. Unknown travel authority, destination searches, map viewports, demo/fallback origins, provider failures, and non-route fallbacks never create a route hard exclusion. SponSays currently has no travel-mode selector, so current production behavior does not claim that Drive or any other mode is the user's preference.

## Suppression seam

Task 4D can supply already-fetched `NONE`, `REVIEW_REQUIRED`, or `SUPPRESSED` identity evidence through the synchronous suppression provider interface. `SUPPRESSED` hard-excludes; `REVIEW_REQUIRED` pauses participation pending verification. There is no reports table, moderation UI, admin system, migration, or network request in this task.

## Authority boundaries

DISCOVERY FINDS CANDIDATES.

VERIFICATION ESTABLISHES FACTS.

RESULT CONTROLS DECIDE WHO MAY PARTICIPATE.

DECISION POLICY CHOOSES THE EXPERIENCE.

FINAL VALIDATION CHECKS THE WINNER AGAIN.
