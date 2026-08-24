import { isGoogleMapsUrl } from '@/src/utils/safeSourceUrl';

export interface PlaceLinkTarget {
  latitude: number;
  longitude: number;
  googleMapsUri?: string;
}

export interface LinkGateway {
  canOpenURL(url: string): Promise<boolean>;
  openURL(url: string): Promise<unknown>;
}

const hasCoordinates = (place: PlaceLinkTarget): boolean =>
  Number.isFinite(place.latitude) && Number.isFinite(place.longitude);

export const getCandidateMapUrl = (place: PlaceLinkTarget): string | undefined => {
  if (isGoogleMapsUrl(place.googleMapsUri)) return place.googleMapsUri;
  if (!hasCoordinates(place)) return undefined;
  const query = encodeURIComponent(`${place.latitude},${place.longitude}`);
  return `https://www.google.com/maps/search/?api=1&query=${query}`;
};

export const getGoogleMapsAppUrl = (place: PlaceLinkTarget): string | undefined => {
  if (!hasCoordinates(place)) return undefined;
  const query = encodeURIComponent(`${place.latitude},${place.longitude}`);
  return `comgooglemaps://?q=${query}`;
};

export const openCandidateLocationWithGateway = async (
  place: PlaceLinkTarget,
  platform: string,
  gateway: LinkGateway,
): Promise<boolean> => {
  const webUrl = getCandidateMapUrl(place);
  if (!webUrl) return false;

  if (platform === 'ios') {
    const appUrl = getGoogleMapsAppUrl(place);
    if (appUrl) {
      try {
        if (await gateway.canOpenURL(appUrl)) {
          await gateway.openURL(appUrl);
          return true;
        }
      } catch {
        // Continue to the universal web URL when the app handoff is unavailable.
      }
    }
  }

  try {
    await gateway.openURL(webUrl);
    return true;
  } catch {
    return false;
  }
};
