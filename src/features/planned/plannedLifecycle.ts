import type { RecommendationResult } from '@/src/features/recommendations/engine';
import { getCandidateDescription, getCandidateSourceName, getCandidateSourceUrl } from '@/src/features/recommendations/candidateDescription';
import type { NewPlannedExperience, PlannedExperience } from './types';
import { isEventCandidate, type DiscoveryCandidate } from '@/src/types/place';

export const buildCandidatePlannedExperience = (
  candidate: DiscoveryCandidate,
  plannedFor: string,
  recommendationId?: string,
  plannedTimeZone?: string,
): NewPlannedExperience => ({
  id: typeof globalThis.crypto?.randomUUID === 'function'
    ? globalThis.crypto.randomUUID()
    : `plan-${Date.now()}-${Math.random().toString(16).slice(2)}`,
  ...(recommendationId ? { recommendationId } : {}),
  externalPlaceId: candidate.providerId,
  provider: candidate.provider,
  candidateKind: isEventCandidate(candidate) ? 'EVENT' : candidate.kind ?? 'PLACE',
  placeName: candidate.name,
  description: getCandidateDescription(candidate),
  ...(getCandidateSourceUrl(candidate) ? { sourceUrl: getCandidateSourceUrl(candidate) } : {}),
  ...(getCandidateSourceName(candidate) ? { sourceName: getCandidateSourceName(candidate) } : {}),
  ...(candidate.sourceType ? { sourceType: candidate.sourceType } : {}),
  ...(candidate.address ? { address: candidate.address } : {}),
  latitude: candidate.latitude,
  longitude: candidate.longitude,
  ...(candidate.category ? { category: candidate.category } : {}),
  plannedFor: isEventCandidate(candidate) ? candidate.startsAt : plannedFor,
  ...(isEventCandidate(candidate) && candidate.timeZone
    ? { timeZone: candidate.timeZone }
    : plannedTimeZone ? { timeZone: plannedTimeZone } : {}),
  ...(isEventCandidate(candidate) && candidate.endsAt ? { endsAt: candidate.endsAt } : {}),
  status: 'planned',
  reminderOffsetMinutes: null,
  ...(candidate.estimatedDurationMinutes ? { estimatedDurationMinutes: candidate.estimatedDurationMinutes } : {}),
});

export const buildPlannedExperience = (
  recommendation: RecommendationResult,
  plannedFor: string,
  recommendationId?: string,
  plannedTimeZone?: string,
): NewPlannedExperience => buildCandidatePlannedExperience(
  recommendation.place,
  plannedFor,
  recommendationId,
  plannedTimeZone,
);

export const isUpcomingPlan = (plan: PlannedExperience, now = new Date()): boolean =>
  plan.status === 'planned' && Date.parse(plan.plannedFor) >= now.getTime();

export const isMemoryEligible = (plan: Pick<PlannedExperience, 'status'>): boolean => plan.status === 'completed';
