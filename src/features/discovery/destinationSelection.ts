import type { DestinationErrorCode, ResolvedDestination } from './destinationContract';
import type { DestinationSuggestion, DiscoveryLocationSelection } from './types';

export type DestinationUiStatus =
  | 'IDLE'
  | 'SEARCHING'
  | 'SUGGESTIONS'
  | 'RESOLVING'
  | 'SELECTED'
  | 'ERROR';

export interface DestinationUiState {
  status: DestinationUiStatus;
  inputText: string;
  resolvedDestination?: ResolvedDestination;
  resolvingLabel?: string;
  suggestions: DestinationSuggestion[];
  errorCode?: DestinationErrorCode;
  message?: string;
}

export type DestinationUiEvent =
  | { type: 'RESET'; location: DiscoveryLocationSelection }
  | { type: 'INPUT_CHANGED'; value: string }
  | { type: 'SEARCH_STARTED' }
  | { type: 'SEARCH_SUCCEEDED'; suggestions: DestinationSuggestion[] }
  | { type: 'RESOLVE_STARTED'; suggestion: DestinationSuggestion }
  | { type: 'RESOLVE_SUCCEEDED'; destination: ResolvedDestination }
  | { type: 'FAILED'; code: DestinationErrorCode; message: string }
  | { type: 'CANCEL_CHANGE' }
  | { type: 'CURRENT_SELECTED' };

export const createDestinationUiState = (
  location: DiscoveryLocationSelection,
): DestinationUiState => ({
  status: location.mode === 'destination' ? 'SELECTED' : 'IDLE',
  inputText: '',
  ...(location.mode === 'destination' ? { resolvedDestination: location } : {}),
  suggestions: [],
});

export const destinationUiReducer = (
  state: DestinationUiState,
  event: DestinationUiEvent,
): DestinationUiState => {
  switch (event.type) {
    case 'RESET':
      return createDestinationUiState(event.location);
    case 'INPUT_CHANGED':
      return {
        ...state,
        status: event.value.trim().length >= 2 ? 'SEARCHING' : state.resolvedDestination ? 'SELECTED' : 'IDLE',
        inputText: event.value,
        suggestions: [],
        resolvingLabel: undefined,
        errorCode: undefined,
        message: undefined,
      };
    case 'SEARCH_STARTED':
      return { ...state, status: 'SEARCHING', suggestions: [], errorCode: undefined, message: undefined };
    case 'SEARCH_SUCCEEDED':
      return {
        ...state,
        status: event.suggestions.length ? 'SUGGESTIONS' : 'ERROR',
        suggestions: event.suggestions,
        ...(event.suggestions.length ? {} : { message: 'No matching destinations found. Try a broader city name.' }),
      };
    case 'RESOLVE_STARTED':
      return {
        ...state,
        status: 'RESOLVING',
        resolvingLabel: event.suggestion.mainText,
        suggestions: [],
        errorCode: undefined,
        message: `Resolving ${event.suggestion.mainText}...`,
      };
    case 'RESOLVE_SUCCEEDED':
      return {
        status: 'SELECTED',
        inputText: '',
        resolvedDestination: event.destination,
        suggestions: [],
      };
    case 'FAILED':
      return {
        ...state,
        status: 'ERROR',
        suggestions: [],
        resolvingLabel: undefined,
        errorCode: event.code,
        message: event.message,
      };
    case 'CANCEL_CHANGE':
      return {
        status: state.resolvedDestination ? 'SELECTED' : 'IDLE',
        inputText: '',
        ...(state.resolvedDestination ? { resolvedDestination: state.resolvedDestination } : {}),
        suggestions: [],
      };
    case 'CURRENT_SELECTED':
      return {
        status: 'IDLE',
        inputText: '',
        suggestions: [],
      };
  }
};

export const getDestinationApplyError = (
  state: DestinationUiState,
  draftLocation: DiscoveryLocationSelection,
): string | undefined => {
  if (state.status === 'RESOLVING') return 'Wait for the destination to finish resolving.';
  if (state.inputText.trim()) return 'Choose a destination from the suggestions or cancel the change.';
  if (draftLocation.mode === 'destination' && !state.resolvedDestination) {
    return 'Choose a resolved destination before applying.';
  }
  return undefined;
};

export const isDestinationApplyBlocked = (
  state: DestinationUiState,
  draftLocation: DiscoveryLocationSelection,
): boolean => Boolean(getDestinationApplyError(state, draftLocation));

export const getLocationForDestinationApply = (
  state: DestinationUiState,
  draftLocation: DiscoveryLocationSelection,
): DiscoveryLocationSelection => state.resolvedDestination ?? draftLocation;

export const destinationResolutionMessage = (
  code: DestinationErrorCode,
  label: string,
  fallback: string,
): string => {
  const destinationName = label.split(',')[0]?.trim() || 'that destination';
  if (code === 'TIMEZONE_UNAVAILABLE' || code === 'TIMEZONE_PROVIDER_ERROR') {
    return `We found ${destinationName}, but couldn't confirm its local time.`;
  }
  if (code === 'PLACE_DETAILS_FAILED') {
    return `We found ${destinationName}, but couldn't confirm its place details.`;
  }
  return fallback;
};

/** Kept for compatibility with existing location-safety callers and tests. */
export const validateDestinationApply = ({
  destinationBusy,
  destinationQuery,
  destinationRequiresSelection,
}: {
  destinationBusy: boolean;
  destinationQuery: string;
  destinationRequiresSelection: boolean;
}): string | undefined => {
  if (destinationBusy) return 'Wait for the destination to finish resolving.';
  if (destinationRequiresSelection && destinationQuery.trim()) {
    return 'Choose a destination from the suggestions.';
  }
  return undefined;
};
