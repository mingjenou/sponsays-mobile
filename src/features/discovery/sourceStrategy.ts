import { isOpenEndedDiscoveryQuery } from './openEndedQuery';

export type DiscoverySourceStrategy = 'places' | 'events_and_places';
export type PlaceDiscoveryStrategy = 'text_search' | 'broad_nearby';

export const getPlaceDiscoveryStrategy = (query: string): PlaceDiscoveryStrategy =>
  !query.trim() || isOpenEndedDiscoveryQuery(query) ? 'broad_nearby' : 'text_search';

export const getDiscoverySourceStrategy = (query: string): DiscoverySourceStrategy => {
  const normalized = query.trim().toLowerCase();
  if (!normalized || isOpenEndedDiscoveryQuery(query)) return 'events_and_places';
  if (/\b(food|eat|restaurant|vegetarian|vegan|coffee|cafe|bakery|bakeries|hike|hiking|trail|walk|park|outdoors)\b/.test(normalized)) {
    return 'places';
  }
  return /\b(event|concert|gig|live music|music|festival|show|theatre|theater|comedy|sport|exhibition|art|market)\b/.test(normalized)
    ? 'events_and_places'
    : 'places';
};
