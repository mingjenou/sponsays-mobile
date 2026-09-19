import type { DiscoveryFilters } from './types';

export interface MapHomeDecisionDraft {
  id: string;
  query: string;
  filters: DiscoveryFilters;
}

let sequence = 0;
let activeDraft: MapHomeDecisionDraft | undefined;

const cloneFilters = (filters: DiscoveryFilters): DiscoveryFilters => ({
  ...filters,
  location: { ...filters.location },
});

export const stageMapHomeDecision = (
  query: string,
  filters: DiscoveryFilters,
): string => {
  sequence += 1;
  const id = `map-home-${Date.now()}-${sequence}`;
  activeDraft = {
    id,
    query,
    filters: cloneFilters(filters),
  };
  return id;
};

export const readMapHomeDecision = (
  id: string,
): MapHomeDecisionDraft | undefined => {
  const draft = activeDraft?.id === id ? activeDraft : undefined;
  if (!draft) return undefined;
  return {
    ...draft,
    filters: cloneFilters(draft.filters),
  };
};
