import type { EventCandidate } from '../../types/place.ts';
import { distanceInKm, MAX_CANDIDATES, MAX_QUERY_LENGTH, MAX_RADIUS_METERS, MIN_RADIUS_METERS } from './googlePlaces.ts';
import type { DiscoveryTimeMode } from './types.ts';
import { DEFAULT_WHATS_ON_NOW_CONTROLS } from './whatsOnNow.ts';
import { isSafeSourceUrl } from '../../utils/safeSourceUrl.ts';

export { eventOverlapsAvailability } from './eventAvailability.ts';

export const TICKETMASTER_DISCOVERY_URL = 'https://app.ticketmaster.com/discovery/v2/events.json';
export const MIN_AVAILABILITY_MINUTES = 60;
export const MAX_AVAILABILITY_MINUTES = 4_320;

export interface EventProviderRequest {
  query: string;
  latitude: number;
  longitude: number;
  radiusMeters: number;
  requestedDateTime: string;
  availabilityMinutes: number;
  destinationTimeZone: string;
  timeMode?: DiscoveryTimeMode;
  nowWindowMinutes?: number;
  maxCandidates?: number;
}

// Ticketmaster rejects fractional seconds. Limit rounding to the outbound
// search window so eligibility and finalist validation retain the decision clock.
export const toEventSearchRequest = (request: EventProviderRequest): EventProviderRequest => {
  const instant = Date.parse(request.requestedDateTime);
  if (!Number.isFinite(instant)) throw new RangeError('Invalid event search time');
  return {
    ...request,
    requestedDateTime: new Date(Math.floor(instant / 1_000) * 1_000).toISOString(),
  };
};

export type ValidatedEventProviderRequest = EventProviderRequest & {
  query: string;
  latitude: number;
  longitude: number;
  radiusMeters: number;
  requestedDateTime: string;
  availabilityMinutes: number;
  destinationTimeZone: string;
  timeMode: DiscoveryTimeMode;
  nowWindowMinutes: number;
  maxCandidates: number;
};

export const encodeGeoHash = (latitude: number, longitude: number, precision = 9): string => {
  const alphabet = '0123456789bcdefghjkmnpqrstuvwxyz';
  let latitudeRange: [number, number] = [-90, 90];
  let longitudeRange: [number, number] = [-180, 180];
  let hash = '';
  let bits = 0;
  let value = 0;
  let even = true;
  while (hash.length < precision) {
    const range = even ? longitudeRange : latitudeRange;
    const coordinate = even ? longitude : latitude;
    const midpoint = (range[0] + range[1]) / 2;
    value = (value << 1) | (coordinate >= midpoint ? 1 : 0);
    if (coordinate >= midpoint) range[0] = midpoint; else range[1] = midpoint;
    even = !even;
    bits += 1;
    if (bits === 5) { hash += alphabet[value]; bits = 0; value = 0; }
  }
  return hash;
};

const finite = (value: unknown): number | undefined =>
  typeof value === 'number' && Number.isFinite(value) ? value : undefined;

const numeric = (value: unknown): number | undefined => {
  if (typeof value === 'number') return Number.isFinite(value) ? value : undefined;
  if (typeof value !== 'string' || !value.trim()) return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
};

export const selectTicketmasterImage = (value: unknown): string | undefined => {
  if (!Array.isArray(value)) return undefined;
  const images = value.flatMap((item) => {
    if (!item || typeof item !== 'object') return [];
    const image = item as Record<string, unknown>;
    const url = optionalString(image.url);
    const width = finite(image.width);
    const height = finite(image.height);
    if (!url || !isSafeSourceUrl(url)) return [];
    const ratio = width && height ? width / height : undefined;
    const ratioDistance = ratio ? Math.abs(ratio - 16 / 9) : 10;
    return [{
      url,
      fallback: image.fallback === true,
      ratioDistance,
      pixels: (width ?? 0) * (height ?? 0),
    }];
  });
  return images.sort((left, right) =>
    Number(left.fallback) - Number(right.fallback) ||
    left.ratioDistance - right.ratioDistance ||
    right.pixels - left.pixels)[0]?.url;
};

export const validateEventProviderRequest = (
  value: unknown,
): { ok: true; value: ValidatedEventProviderRequest } | { ok: false; message: string } => {
  if (!value || typeof value !== 'object') return { ok: false, message: 'Request body must be an object.' };
  const input = value as Record<string, unknown>;
  const query = typeof input.query === 'string' ? input.query.trim() : undefined;
  const latitude = finite(input.latitude);
  const longitude = finite(input.longitude);
  const radiusMeters = finite(input.radiusMeters);
  const availabilityMinutes = finite(input.availabilityMinutes);
  const timeMode = input.timeMode === undefined ? 'FUTURE' : input.timeMode;
  const nowWindowMinutes = input.nowWindowMinutes === undefined
    ? DEFAULT_WHATS_ON_NOW_CONTROLS.nowWindowMinutes
    : finite(input.nowWindowMinutes);
  const maxCandidates = input.maxCandidates === undefined ? MAX_CANDIDATES : finite(input.maxCandidates);
  const destinationTimeZone = typeof input.destinationTimeZone === 'string' ? input.destinationTimeZone.trim() : '';
  if (query === undefined || query.length > MAX_QUERY_LENGTH) return { ok: false, message: `Query must be ${MAX_QUERY_LENGTH} characters or fewer.` };
  if (latitude === undefined || latitude < -90 || latitude > 90) return { ok: false, message: 'Latitude is invalid.' };
  if (longitude === undefined || longitude < -180 || longitude > 180) return { ok: false, message: 'Longitude is invalid.' };
  if (radiusMeters === undefined || radiusMeters < MIN_RADIUS_METERS || radiusMeters > MAX_RADIUS_METERS) return { ok: false, message: 'Radius is invalid.' };
  if (typeof input.requestedDateTime !== 'string' || !Number.isFinite(Date.parse(input.requestedDateTime))) return { ok: false, message: 'Requested date and time are invalid.' };
  if (availabilityMinutes === undefined || availabilityMinutes < MIN_AVAILABILITY_MINUTES || availabilityMinutes > MAX_AVAILABILITY_MINUTES) return { ok: false, message: 'Availability is invalid.' };
  if (!['NOW', 'FUTURE'].includes(String(timeMode))) return { ok: false, message: 'Time mode is invalid.' };
  if (nowWindowMinutes === undefined || nowWindowMinutes < MIN_AVAILABILITY_MINUTES || nowWindowMinutes > MAX_AVAILABILITY_MINUTES) return { ok: false, message: 'Now window is invalid.' };
  if (!destinationTimeZone || destinationTimeZone.length > 80) return { ok: false, message: 'Destination timezone is invalid.' };
  try { new Intl.DateTimeFormat('en', { timeZone: destinationTimeZone }).format(); } catch { return { ok: false, message: 'Destination timezone is invalid.' }; }
  if (maxCandidates === undefined || !Number.isInteger(maxCandidates) || maxCandidates < 1 || maxCandidates > MAX_CANDIDATES) return { ok: false, message: 'Candidate count is invalid.' };
  return { ok: true, value: { query, latitude, longitude, radiusMeters, requestedDateTime: new Date(input.requestedDateTime).toISOString(), availabilityMinutes, destinationTimeZone, timeMode: timeMode as DiscoveryTimeMode, nowWindowMinutes, maxCandidates } };
};

const optionalString = (value: unknown): string | undefined =>
  typeof value === 'string' && value.trim() ? value.trim() : undefined;

const localDateTimeToUtc = (localDate: string, localTime: string, timeZone: string): string | undefined => {
  try {
    // Imported lazily by design is unavailable in Edge bundling; use the same
    // offset iteration locally to normalize Ticketmaster local-only timestamps.
    const [year, month, day] = localDate.split('-').map(Number);
    const [hour, minute, second = 0] = localTime.split(':').map(Number);
    const wanted = Date.UTC(year!, month! - 1, day!, hour!, minute!, second!);
    let candidate = wanted;
    for (let index = 0; index < 4; index += 1) {
      const parts = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(candidate));
      const get = (type: string) => Number(parts.find((part) => part.type === type)?.value);
      candidate += wanted - Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second'));
    }
    const resolved = new Date(candidate);
    const final = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(resolved);
    const get = (type: string) => Number(final.find((part) => part.type === type)?.value);
    if (get('year') !== year || get('month') !== month || get('day') !== day || get('hour') !== hour || get('minute') !== minute) return undefined;
    return resolved.toISOString();
  } catch { return undefined; }
};

const parseEventDate = (dates: unknown, fallbackTimeZone: string, end = false): string | undefined => {
  if (!dates || typeof dates !== 'object') return undefined;
  const dateInfo = dates as Record<string, unknown>;
  const segment = dateInfo[end ? 'end' : 'start'];
  if (!segment || typeof segment !== 'object') return undefined;
  const item = segment as Record<string, unknown>;
  const dateTime = optionalString(item.dateTime);
  if (dateTime && Number.isFinite(Date.parse(dateTime))) return new Date(dateTime).toISOString();
  const localDate = optionalString(item.localDate);
  const localTime = optionalString(item.localTime);
  return localDate && localTime ? localDateTimeToUtc(localDate, localTime, fallbackTimeZone) : undefined;
};

const firstObject = (value: unknown): Record<string, unknown> | undefined =>
  Array.isArray(value) && value[0] && typeof value[0] === 'object' ? value[0] as Record<string, unknown> : undefined;

interface TicketmasterClassification {
  segment?: string;
  genre?: string;
  subGenre?: string;
  tags: string[];
}

const classificationName = (
  classification: Record<string, unknown>,
  key: 'segment' | 'genre' | 'subGenre' | 'type' | 'subType',
): string | undefined => {
  const item = classification[key];
  if (!item || typeof item !== 'object') return undefined;
  const value = optionalString((item as Record<string, unknown>).name);
  const clean = value?.replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ').trim();
  return clean && clean.toLowerCase() !== 'undefined' ? clean.slice(0, 80) : undefined;
};

const collectClassification = (event: Record<string, unknown>): TicketmasterClassification => {
  const classification = firstObject(event.classifications);
  if (!classification) return { tags: [] };
  const segment = classificationName(classification, 'segment');
  const genre = classificationName(classification, 'genre');
  const subGenre = classificationName(classification, 'subGenre');
  const tags = ['segment', 'genre', 'subGenre', 'type', 'subType']
    .flatMap((key) => {
      const value = classificationName(classification, key as 'segment' | 'genre' | 'subGenre' | 'type' | 'subType');
      return value ? [value.toLowerCase()] : [];
    });
  return { ...(segment ? { segment } : {}), ...(genre ? { genre } : {}), ...(subGenre ? { subGenre } : {}), tags };
};

export const normalizeTicketmasterResponse = (
  payload: unknown,
  request: EventProviderRequest,
): EventCandidate[] => {
  if (!payload || typeof payload !== 'object') return [];
  const embedded = (payload as Record<string, unknown>)._embedded;
  const events = embedded && typeof embedded === 'object' ? (embedded as Record<string, unknown>).events : undefined;
  if (!Array.isArray(events)) return [];
  return events.flatMap((raw): EventCandidate[] => {
    if (!raw || typeof raw !== 'object') return [];
    const event = raw as Record<string, unknown>;
    const providerId = optionalString(event.id);
    const name = optionalString(event.name);
    const url = optionalString(event.url);
    const embeddedEvent = event._embedded;
    const venue = embeddedEvent && typeof embeddedEvent === 'object'
      ? firstObject((embeddedEvent as Record<string, unknown>).venues)
      : undefined;
    const location = venue?.location;
    const latitude = location && typeof location === 'object' ? numeric((location as Record<string, unknown>).latitude) : undefined;
    const longitude = location && typeof location === 'object' ? numeric((location as Record<string, unknown>).longitude) : undefined;
    const timeZone = optionalString(venue?.timezone) ?? request.destinationTimeZone;
    const startsAt = parseEventDate(event.dates, timeZone);
    const endsAt = parseEventDate(event.dates, timeZone, true);
    const status = event.dates && typeof event.dates === 'object'
      ? optionalString(((event.dates as Record<string, unknown>).status as Record<string, unknown> | undefined)?.code)
      : undefined;
    if (!providerId || !name || !url || !startsAt || latitude === undefined || longitude === undefined) return [];
    const priceRange = firstObject(event.priceRanges);
    const priceMin = finite(priceRange?.min);
    const priceMax = finite(priceRange?.max);
    const currency = optionalString(priceRange?.currency);
    const classification = collectClassification(event);
    const venueName = optionalString(venue?.name);
    const addressObject = venue?.address;
    const address = addressObject && typeof addressObject === 'object' ? optionalString((addressObject as Record<string, unknown>).line1) : undefined;
    const cityObject = venue?.city;
    const city = cityObject && typeof cityObject === 'object' ? optionalString((cityObject as Record<string, unknown>).name) : undefined;
    const imageUrl = selectTicketmasterImage(event.images);
    const candidate: EventCandidate = {
      kind: 'EVENT', id: `ticketmaster:${providerId}`, provider: 'ticketmaster', providerId,
      source: 'ticketmaster_discovery', name, sourceUrl: url, ticketUrl: url,
      sourceName: 'Ticketmaster', sourceType: 'ticketing',
      latitude, longitude, distanceKm: distanceInKm(request.latitude, request.longitude, latitude, longitude),
      category: classification.subGenre ?? classification.genre ?? classification.segment ?? 'Event',
      tags: [...new Set(['event', 'entertainment', ...classification.tags])],
      startsAt, timeZone, attendanceMode: 'FIXED_START', opportunityScarcity: endsAt && Date.parse(endsAt) - Date.parse(startsAt) > 12 * 60 * 60_000 ? 0.65 : 0.9,
      verificationConfidence: { placeExistence: 'high', scheduledTime: 'high' },
      ...(endsAt ? { endsAt } : {}), ...(status ? { eventStatus: status } : {}),
      ...(venueName ? { venueName } : {}), ...(address || city ? { address: [address, city].filter(Boolean).join(', ') } : {}),
      ...(classification.segment ? { eventSegment: classification.segment } : {}),
      ...(classification.genre ? { eventGenre: classification.genre } : {}),
      ...(classification.subGenre ? { eventSubGenre: classification.subGenre } : {}),
      ...(priceMin === undefined ? {} : { priceMin }), ...(priceMax === undefined ? {} : { priceMax }),
      ...(currency ? { currency } : {}), ...(imageUrl ? { imageUrl } : {}),
      ...(optionalString(event.info) ? { description: optionalString(event.info) } : {}),
    };
    return [candidate];
  });
};
