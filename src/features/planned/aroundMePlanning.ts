import {
  ensureZonedSelectionIsFuture,
  getNearestFutureSelection,
} from '@/src/features/discovery/zonedWhen';
import type { DiscoveryCandidate } from '@/src/types/place';
import { buildCandidatePlannedExperience } from './plannedLifecycle';
import type { NewPlannedExperience } from './types';

export interface PlanningWheelSelection {
  dateKey: string;
  timeKey: string;
  requestedDateTime: string;
}

export const createPlanningWheelSelection = (
  timeZone: string,
  now = new Date(),
): PlanningWheelSelection => getNearestFutureSelection(timeZone, now);

export const selectPlanningDate = (
  selection: PlanningWheelSelection,
  dateKey: string,
  timeZone: string,
  now = new Date(),
): PlanningWheelSelection => ensureZonedSelectionIsFuture(dateKey, selection.timeKey, timeZone, now);

export const selectPlanningTime = (
  selection: PlanningWheelSelection,
  timeKey: string,
  timeZone: string,
  now = new Date(),
): PlanningWheelSelection => ensureZonedSelectionIsFuture(selection.dateKey, timeKey, timeZone, now);

export const buildAroundMePlannedExperience = (
  candidate: DiscoveryCandidate,
  selection: PlanningWheelSelection,
  timeZone: string,
  planId: string,
): NewPlannedExperience => buildCandidatePlannedExperience(
  candidate,
  selection.requestedDateTime,
  undefined,
  timeZone,
  planId,
);
