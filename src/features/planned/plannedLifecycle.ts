import type { RecommendationResult } from '@/src/features/recommendations/engine';
import {
  getCandidateDescription,
  getCandidateReadMoreSourceType,
  getCandidateSourceName,
  getCandidateReadMoreUrl,
} from '@/src/features/recommendations/candidateDescription';
import { getCandidateActionFromDetails } from '@/src/features/recommendations/candidateAction';
import type { NewPlannedExperience, PlannedExperience } from './types';
import { isEventCandidate, type DiscoveryCandidate } from '@/src/types/place';

export const createPlannedExperienceId = (): string => {
  if (typeof globalThis.crypto?.randomUUID === 'function') return globalThis.crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (character) => {
    const random = Math.floor(Math.random() * 16);
    const value = character === 'x' ? random : (random & 0x3) | 0x8;
    return value.toString(16);
  });
};

export const buildCandidatePlannedExperience = (
  candidate: DiscoveryCandidate,
  plannedFor: string,
  recommendationId?: string,
  plannedTimeZone?: string,
  planId?: string,
): NewPlannedExperience => {
  const sourceUrl = getCandidateReadMoreUrl(candidate);
  const sourceName = getCandidateSourceName(candidate);
  const sourceType = getCandidateReadMoreSourceType(candidate) ?? candidate.sourceType;
  return {
    id: planId ?? createPlannedExperienceId(),
    ...(recommendationId ? { recommendationId } : {}),
    externalPlaceId: candidate.providerId,
    provider: candidate.provider,
    candidateKind: isEventCandidate(candidate) ? 'EVENT' : candidate.kind ?? 'PLACE',
    placeName: candidate.name,
    description: getCandidateDescription(candidate),
    ...(sourceUrl ? { sourceUrl } : {}),
    ...(sourceName ? { sourceName } : {}),
    ...(sourceType ? { sourceType } : {}),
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
  };
};

export const getPlannedExperienceAction = (plan: Pick<PlannedExperience, 'candidateKind' | 'placeName' | 'category'>): string =>
  getCandidateActionFromDetails({ kind: plan.candidateKind, name: plan.placeName, category: plan.category });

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

export const getUpcomingPlannedExperiences = (
  plans: readonly PlannedExperience[],
  now = new Date(),
): PlannedExperience[] => [...plans]
  .filter((plan) => isUpcomingPlan(plan, now))
  .sort((left, right) => Date.parse(left.plannedFor) - Date.parse(right.plannedFor));

export const isMemoryEligible = (plan: Pick<PlannedExperience, 'status'>): boolean => plan.status === 'completed';
