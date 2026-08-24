import {
  isRecommendationEligible,
  type ActivityCandidate,
} from './activityCandidate';
import type { DiscoveryContext } from './context';
import { entityResolution, type EntityResolution } from './entityResolution';
import type { FinalRecommendationValidator } from './finalValidation';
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
  finalValidate(candidate, context, validator) {
    // Stage 2 is intentionally a selected-finalist hook, not a second call for every candidate.
    return validator.validate(candidate, context);
  },
});

export const multiSourceDiscoveryPipeline = createMultiSourceDiscoveryPipeline();
