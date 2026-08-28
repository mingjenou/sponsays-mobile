import { isGoogleMapsUrl } from '@/src/utils/safeSourceUrl';

export interface PlaceLinkTarget {
  latitude: number;
  longitude: number;
  provider?: string;
  providerId?: string;
  name?: string;
  venueName?: string;
  address?: string;
  googleMapsUri?: string;
}

export interface LinkGateway {
  openURL(url: string): Promise<unknown>;
}

const hasCoordinates = (place: PlaceLinkTarget): boolean =>
  Number.isFinite(place.latitude) && Number.isFinite(place.longitude);

const cleanQueryPart = (value: string | undefined): string | undefined => {
  const clean = value?.replace(/\s+/g, ' ').trim();
  return clean ? clean.slice(0, 300) : undefined;
};

const isGooglePlaceId = (value: string | undefined): value is string =>
  Boolean(value && /^[A-Za-z0-9_-]{3,300}$/.test(value));

const getIdentityQuery = (place: PlaceLinkTarget): string | undefined => {
  const name = cleanQueryPart(place.venueName ?? place.name);
  const address = cleanQueryPart(place.address);
  return [name, address].filter(Boolean).join(', ') || undefined;
};

const buildGoogleMapsSearchUrl = (query: string, placeId?: string): string => {
  const params = new URLSearchParams({ api: '1', query });
  if (placeId) params.set('query_place_id', placeId);
  return `https://www.google.com/maps/search/?${params.toString()}`;
};

export const getCandidateMapUrl = (place: PlaceLinkTarget): string | undefined => {
  if (isGoogleMapsUrl(place.googleMapsUri)) return place.googleMapsUri;
  const identityQuery = getIdentityQuery(place);
  if (place.provider === 'google_places' && isGooglePlaceId(place.providerId)) {
    const query = identityQuery ?? (hasCoordinates(place) ? `${place.latitude},${place.longitude}` : undefined);
    if (query) return buildGoogleMapsSearchUrl(query, place.providerId);
  }
  if (identityQuery) return buildGoogleMapsSearchUrl(identityQuery);
  return hasCoordinates(place)
    ? buildGoogleMapsSearchUrl(`${place.latitude},${place.longitude}`)
    : undefined;
};

export const openCandidateLocationWithGateway = async (
  place: PlaceLinkTarget,
  gateway: LinkGateway,
): Promise<boolean> => {
  const url = getCandidateMapUrl(place);
  if (!url) return false;
  try {
    await gateway.openURL(url);
    return true;
  } catch {
    return false;
  }
};
