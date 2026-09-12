# Recommendation engine — canonical SDK 57 MVP

The engine lives outside the UI at `src/features/recommendations/engine/`.

```text
ActivityCandidate[] + retained DiscoveryCandidate compatibility records
  → hard filters
  → exact-name / intent matching
  → interpretable scores
  → ranked eligible pool
  → controlled spontaneous weighted sampling
  → one selected finalist
  → retained-identity final validation
  → one RecommendationResult or fail closed
```

## Hard filters

A candidate is removed if it is closed, has invalid coordinates, exceeds the chosen distance, exceeds the available time, exceeds a required budget, or was already rejected in the current session. Randomness never overrides these rules.

## Scoring

The initial centrally configured weights are:

- discovery intent match: 35%
- saved/demo interest match: 18%
- distance: 12%
- budget: 10%
- quality: 12%
- behaviour proxy: 6%
- novelty: 10%
- controlled spontaneity: 7%

Task 4A rebalances these weights to add a strong discovery-intent signal while retaining distance, budget, quality, novelty and bounded randomness. A request-framed exact full name has precedence at deterministic random values 0, .35 and .999. The prefixes `anything but`, `avoid`, `except`, `no`, `not` and `without` exclude that exact named target and return no recommendation instead of silently substituting an unrelated mock. General matching uses existing candidate metadata; an empty demo query retains normal recommendation scoring.

The behaviour score is only a transparent interest proxy in the local demo. It must be replaced with consent-respecting history signals after persistence exists.

## One product behaviour

SponSays uses one internal spontaneous configuration. There is no user-facing behaviour level. Historical `safe`, `spontaneous` and `chaos` database values remain valid legacy data but are ignored by the current UI.

## Replacements

Rejected place IDs are excluded for the rest of the current decision session. The initial result plus up to eight easy replacements may produce nine distinct candidates before the UI asks the user to change context.

## Clock, validation and persistence

Each Do request owns one immutable `discoveryNow`. The same instant reaches provider context, hard eligibility, engine selection and finalist validation. A new request, material filter/query change, authentication change or unmount invalidates the prior request; stale acquisition, timer and validation results cannot reveal or persist.

For live acquisition, the selected normalized candidate retains its canonical `ActivityCandidate`. SponSays snapshots identity before calling final validation only for that finalist. The validator performs no additional provider call, cannot substitute another candidate and fails closed on invalid guards or identity mismatch. Curated mock candidates follow an explicitly labelled demo path and do not claim verified or approved evidence.

Authenticated writes run after a valid reveal in session → shown → rejection/acceptance order, recheck the expected user when executed and never block the reveal. Signed-out actions remain local. Around Me acceptance updates local state before its optional account write.

## Future testing

Focused tests cover intent preservation, filter mapping, legacy-mode compatibility, controlled variation, exact-name/negation semantics, one-clock consistency, stale requests/auth changes, persistence order, finalist guards/identity/no-substitution/zero-provider-call behavior, demo isolation, Around Me retry/acceptance, accessible contrast and rejection cooldown. The engine accepts injected random and decision-clock functions for repeatable tests while production captures one clock per request.
