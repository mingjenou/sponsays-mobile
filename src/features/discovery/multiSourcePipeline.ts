import {
  isRecommendationEligible,
  type ActivityCandidate,
} from './activityCandidate';
import type { DiscoveryContext } from './context';
import { entityResolution, type EntityResolution } from './entityResolution';
import {
  captureFinalistIdentitySnapshot,
  compareFinalistIdentity,
  validateFinalistIdentitySnapshot,
  type FinalRecommendationValidator,
  type FinalValidationResult,
} from './finalValidation';
import {
  searchDiscoveryProviders,
  type DiscoveryProvider,
  type DiscoveryProviderSearchOptions,
} from './providerAdapters';
import type { ProviderHealthSnapshot } from './providerTypes';
import type { DiscoveryCandidate } from '@/src/types/place';

export interface MultiSourcePipelineResult {
  readonly canonicalCandidates: readonly ActivityCandidate[];
  readonly recommendationCandidates: readonly DiscoveryCandidate[];
  readonly providerHealth: readonly ProviderHealthSnapshot[];
}

export interface MultiSourceDiscoveryPipeline {
  discover(
    providers: readonly DiscoveryProvider[],
    context: DiscoveryContext,
    options: DiscoveryProviderSearchOptions,
  ): Promise<MultiSourcePipelineResult>;
  finalValidate(
    candidate: ActivityCandidate,
    context: DiscoveryContext,
    validator: FinalRecommendationValidator,
    expectedFinalist?: unknown,
    now?: Date,
  ): ReturnType<FinalRecommendationValidator['validate']>;
}

export const createMultiSourceDiscoveryPipeline = (
  resolver: EntityResolution = entityResolution,
): MultiSourceDiscoveryPipeline => ({
  async discover(providers, context, options) {
    // Source discovery/ingestion/extraction are provider-owned. Only normalized
    // records cross this boundary; canonicalization occurs before eligibility.
    const discovered = await searchDiscoveryProviders(providers, context, options);
    const canonicalCandidates = resolver.resolve(discovered.candidates);
    return {
      canonicalCandidates,
      recommendationCandidates: canonicalCandidates.filter(isRecommendationEligible)
        .map((candidate) => candidate.recommendationCandidate),
      providerHealth: discovered.health,
    };
  },
  async finalValidate(candidate, context, validator, expectedFinalist, now = new Date()) {
    const decisionTimestamp = now.getTime();
    if (!Number.isFinite(decisionTimestamp)) {
      return { valid: false, reason: 'INVALID_FINALIST_GUARD', field: 'finalistGuard' };
    }
    // Stage 2 is intentionally a selected-finalist hook, not a second call for every candidate.
    // Capture happens before a validator may refresh volatile facts.
    const expected = expectedFinalist === undefined
      ? captureFinalistIdentitySnapshot(candidate)
      : validateFinalistIdentitySnapshot(expectedFinalist);
    if (!expected.valid) return expected satisfies FinalValidationResult;
    if (expectedFinalist !== undefined) {
      const selectedIdentity = compareFinalistIdentity(candidate, expected.snapshot);
      if (!selectedIdentity.valid) return selectedIdentity satisfies FinalValidationResult;
    }

    const validation = await validator.validate(candidate, context, new Date(decisionTimestamp));
    if (!validation.valid) return validation;
    const identity = compareFinalistIdentity(
      validation.refreshedCandidate ?? candidate,
      expected.snapshot,
    );
    if (!identity.valid) return identity satisfies FinalValidationResult;
    return validation;
  },
});

export const multiSourceDiscoveryPipeline = createMultiSourceDiscoveryPipeline();
