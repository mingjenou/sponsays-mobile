import type { DiscoveryCandidate } from '@/src/types/place';
import type { DiscoveryLocation } from './locationService';
import { hasMeaningfulViewportChange, type MapViewport } from './aroundMeViewport';

export type AroundMeLoadStatus =
  | 'idle'
  | 'initial-loading'
  | 'ready'
  | 'refreshing'
  | 'retry';

export interface AroundMeState {
  viewport: MapViewport;
  searchViewport?: MapViewport;
  candidates: DiscoveryCandidate[];
  selectedCandidateId?: string;
  loadStatus: AroundMeLoadStatus;
  searchAreaDirty: boolean;
  initializingMap: boolean;
  location?: DiscoveryLocation;
  timeZone?: string;
  message?: string;
}

export type AroundMeAction =
  | { type: 'reset-live'; viewport: MapViewport; timeZone?: string }
  | {
      type: 'set-demo';
      viewport: MapViewport;
      location: DiscoveryLocation;
      candidates: DiscoveryCandidate[];
      timeZone: string;
    }
  | { type: 'location-resolved'; viewport: MapViewport; location: DiscoveryLocation }
  | { type: 'location-acquisition-started' }
  | { type: 'load-started'; phase: 'initial' | 'refresh' }
  | {
      type: 'load-committed';
      viewport: MapViewport;
      candidates: DiscoveryCandidate[];
      timeZone?: string;
      message?: string;
    }
  | { type: 'load-failed'; message?: string }
  | { type: 'viewport-settled'; viewport: MapViewport; live: boolean }
  | { type: 'select-candidate'; candidateId?: string }
  | { type: 'set-message'; message: string }
  | { type: 'dismiss-message' };

export const createAroundMeState = (
  viewport: MapViewport,
  timeZone?: string,
): AroundMeState => ({
  viewport,
  candidates: [],
  loadStatus: 'idle',
  searchAreaDirty: false,
  initializingMap: true,
  timeZone,
});

const selectionAfterReplacement = (
  selectedCandidateId: string | undefined,
  candidates: readonly DiscoveryCandidate[],
): string | undefined => selectedCandidateId && candidates.some((candidate) =>
  `${candidate.provider}:${candidate.providerId}` === selectedCandidateId)
  ? selectedCandidateId
  : undefined;

export const aroundMeReducer = (
  state: AroundMeState,
  action: AroundMeAction,
): AroundMeState => {
  switch (action.type) {
    case 'reset-live':
      return {
        ...createAroundMeState(action.viewport, action.timeZone),
        loadStatus: 'initial-loading',
      };
    case 'set-demo':
      return {
        viewport: action.viewport,
        searchViewport: action.viewport,
        candidates: action.candidates,
        loadStatus: 'ready',
        searchAreaDirty: false,
        initializingMap: false,
        location: action.location,
        timeZone: action.timeZone,
      };
    case 'location-resolved':
      return {
        ...state,
        viewport: action.viewport,
        location: action.location,
        initializingMap: true,
      };
    case 'location-acquisition-started':
      return {
        ...state,
        loadStatus: 'initial-loading',
        initializingMap: true,
        message: undefined,
      };
    case 'load-started':
      return {
        ...state,
        loadStatus: action.phase === 'initial' ? 'initial-loading' : 'refreshing',
        message: action.phase === 'refresh' ? undefined : state.message,
      };
    case 'load-committed':
      return {
        ...state,
        searchViewport: action.viewport,
        candidates: action.candidates,
        selectedCandidateId: selectionAfterReplacement(state.selectedCandidateId, action.candidates),
        loadStatus: 'ready',
        searchAreaDirty: false,
        initializingMap: false,
        timeZone: action.timeZone,
        message: action.message,
      };
    case 'load-failed':
      return {
        ...state,
        loadStatus: 'retry',
        searchAreaDirty: true,
        initializingMap: false,
        message: action.message ?? (state.candidates.length
          ? "Live providers couldn't refresh this area. Existing pins are still available."
          : "Live discovery couldn't load this area. Try again."),
      };
    case 'viewport-settled':
      return {
        ...state,
        viewport: action.viewport,
        searchAreaDirty: action.live && !state.initializingMap && Boolean(
          state.searchViewport && hasMeaningfulViewportChange(state.searchViewport, action.viewport),
        ),
      };
    case 'select-candidate':
      return {
        ...state,
        selectedCandidateId: action.candidateId && state.candidates.some((candidate) =>
          `${candidate.provider}:${candidate.providerId}` === action.candidateId)
          ? action.candidateId
          : undefined,
      };
    case 'set-message':
      return { ...state, message: action.message };
    case 'dismiss-message':
      return { ...state, message: undefined };
  }
};
