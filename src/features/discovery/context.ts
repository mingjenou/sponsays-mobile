import type { DiscoverySearchContext } from './destination';
import type { DiscoveryCoarseLocality, DiscoveryFilters, DiscoveryTimeMode } from './types';
import { isValidIanaTimeZone } from './zonedWhen';

export type DiscoveryLocationMode = 'CURRENT' | 'DESTINATION' | 'MAP_VIEWPORT';

export interface DiscoveryContext {
  readonly locationMode: DiscoveryLocationMode;
  readonly searchCenter: {
    readonly latitude: number;
    readonly longitude: number;
    readonly source: DiscoverySearchContext['source'];
  };
  readonly locationLabel: string;
  readonly placeId?: string;
  readonly coarseLocality?: DiscoveryCoarseLocality;
  readonly timeZone: string;
  readonly temporalMode: DiscoveryTimeMode;
  readonly requestedDateTime: string;
  readonly query: string;
  readonly searchMode: 'EMPTY_SURPRISE' | 'TYPED_INTENT' | 'MAP_BROWSE';
  /** Around Me has no user-entered filter sheet, so its context intentionally uses null. */
  readonly filters: Readonly<DiscoveryFilters> | null;
}

const sameCoordinate = (left: number, right: number): boolean =>
  Math.abs(left - right) <= 0.00001;

const validRequestedDateTime = (value: string): boolean =>
  Boolean(value) && Number.isFinite(Date.parse(value));

export const createDoDiscoveryContext = (
  searchContext: DiscoverySearchContext,
  query: string,
  filters: DiscoveryFilters,
): DiscoveryContext | undefined => {
  if (searchContext.mode === 'map_viewport' || !isValidIanaTimeZone(searchContext.timeZone) ||
    !validRequestedDateTime(filters.requestedDateTime)) return undefined;

  if (filters.location.mode === 'destination') {
    if (searchContext.mode !== 'destination' || searchContext.source !== 'destination' ||
      searchContext.placeId !== filters.location.placeId ||
      searchContext.timeZone !== filters.location.timeZone ||
      !sameCoordinate(searchContext.latitude, filters.location.latitude) ||
      !sameCoordinate(searchContext.longitude, filters.location.longitude)) return undefined;
  } else if (searchContext.mode !== 'current') {
    return undefined;
  }

  return {
    locationMode: searchContext.mode === 'destination' ? 'DESTINATION' : 'CURRENT',
    searchCenter: {
      latitude: searchContext.latitude,
      longitude: searchContext.longitude,
      source: searchContext.source,
    },
    locationLabel: searchContext.label,
    ...(searchContext.placeId ? { placeId: searchContext.placeId } : {}),
    ...(searchContext.coarseLocality ? { coarseLocality: { ...searchContext.coarseLocality } } : {}),
    timeZone: searchContext.timeZone,
    temporalMode: filters.timeMode,
    requestedDateTime: filters.requestedDateTime,
    query,
    searchMode: query.trim() ? 'TYPED_INTENT' : 'EMPTY_SURPRISE',
    filters: { ...filters, location: { ...filters.location } },
  };
};

export const createMapViewportDiscoveryContext = (
  searchContext: DiscoverySearchContext,
  requestedDateTime: string,
): DiscoveryContext | undefined => {
  if (searchContext.mode !== 'map_viewport' || searchContext.source !== 'map_viewport' ||
    !isValidIanaTimeZone(searchContext.timeZone) || !validRequestedDateTime(requestedDateTime)) return undefined;
  return {
    locationMode: 'MAP_VIEWPORT',
    searchCenter: {
      latitude: searchContext.latitude,
      longitude: searchContext.longitude,
      source: searchContext.source,
    },
    locationLabel: searchContext.label,
    timeZone: searchContext.timeZone,
    temporalMode: 'NOW',
    requestedDateTime,
    query: '',
    searchMode: 'MAP_BROWSE',
    filters: null,
  };
};

/** Rebuilds only the mutable request inputs while retaining the resolved location identity. */
export const rebaseDoDiscoveryContext = (
  context: DiscoveryContext,
  query: string,
  filters: DiscoveryFilters,
): DiscoveryContext | undefined => context.locationMode === 'MAP_VIEWPORT'
  ? undefined
  : createDoDiscoveryContext(
      {
        mode: context.locationMode === 'DESTINATION' ? 'destination' : 'current',
        latitude: context.searchCenter.latitude,
        longitude: context.searchCenter.longitude,
        label: context.locationLabel,
        timeZone: context.timeZone,
        source: context.searchCenter.source,
        ...(context.placeId ? { placeId: context.placeId } : {}),
        ...(context.coarseLocality ? { coarseLocality: { ...context.coarseLocality } } : {}),
      },
      query,
      filters,
    );
