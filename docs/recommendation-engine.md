# Recommendation engine — rules-v2

The engine lives outside the UI at `src/features/recommendations/engine/`.

```text
PlaceCandidate[]
  → hard filters
  → normalized concept and lexical intent matching
  → deterministic interpretable scores
  → bounded relative-quality pool
  → controlled spontaneous weighted sampling
  → one RecommendationResult
```

## Hard filters

A candidate is removed if it is closed or has unknown availability, has invalid coordinates, exceeds the chosen distance, exceeds or lacks the required duration, exceeds or lacks a constrained price, matches a supported negative idea, or was already rejected in the current session. Randomness never overrides these rules.

## Scoring

The initial centrally configured weights are:

- discovery intent match: 34%
- saved/demo interest match: 14%
- distance: 14%
- budget: 10%
- review-confidence-adjusted quality: 16%
- party fit: 6%
- novelty: 6%

The rules-v2 score contains no random component. Controlled randomness is applied only after deterministic ranking and only among the top seven candidates that score at least 72% of the best candidate. The query matcher uses normalized mock name/category/tag metadata, supported concepts and complete lexical evidence. Adelaide location framing is ignored as intent evidence, while explicit broad prompts such as `anything in Adelaide` remain valid discovery. A non-empty idea with no meaningful match returns an honest no-result response instead of an unrelated recommendation. Live music requires an explicit `live music` metadata signal; generic culture, entertainment or nightlife tags do not imply current availability.

Persisted behaviour is not a ranking input. It may be added only after explicit consent, deletion support, data sufficiency and evidence that it improves the non-personalized baseline.

## One product behaviour

SponSays uses one internal spontaneous configuration. There is no user-facing behaviour level. Historical `safe`, `spontaneous` and `chaos` database values remain valid legacy data but are ignored by the current UI.

## Replacements

Rejected place IDs are excluded for the rest of the current decision session. A synchronous per-recommendation transition prevents rapid taps from rejecting, counting or persisting the same visible choice twice. After three easy replacements, the UI asks the user to change context instead of offering infinite rerolls.

## No results

The engine returns diagnostics and ordered suggestions based on the actual exclusion causes. It never silently weakens a hard filter. The Do screen shows the first useful adjustment while preserving the one-result product model.

## Provider boundary

`src/features/discovery/providers/` defines a mock-only provider interface. Its request retains only radius and result-limit properties, and both constrain the Adelaide fixture response. The Do flow acquires candidates through this boundary without credentials or HTTP calls. Named live-provider IDs and adapters are outside the current milestone.

## Testing

Focused tests cover intent preservation, location-framing rejection, broad discovery, explicit live-music evidence, negative intent, filter mapping, fail-closed eligibility, legacy compatibility, deterministic scoring, review confidence, bounded top-pool selection, no-result honesty without constraint mutation, truthful provider request bounds, atomic replacement handling, reveal projection and the exact replacement limit. The selector accepts an injected random function for repeatable tests while production uses `Math.random`.
