import { isValidGlobalCoordinates } from './destination';
import { parseResolvedDestination } from './destinationContract';
import type { DestinationSuggestion } from './types';

interface Point { latitude: number; longitude: number }
interface CityAddress {
  city: string | null;
  region: string | null;
  country: string | null;
  isoCountryCode: string | null;
  timezone: string | null;
}

interface CityGeocoder {
  geocodeAsync(query: string): Promise<Point[]>;
  reverseGeocodeAsync(point: Point): Promise<CityAddress[]>;
}

// One explicit iOS lookup. Never use the phone's timezone for a different city.
export async function findNativeCity(
  query: string,
  geocoder: CityGeocoder,
  isCurrent: () => boolean,
): Promise<DestinationSuggestion | undefined> {
  const text = query.trim();
  if (text.length < 2 || text.length > 80 || !isCurrent()) return;
  const [point] = await geocoder.geocodeAsync(text);
  if (!point || !isCurrent() || !isValidGlobalCoordinates(point.latitude, point.longitude)) return;
  const { latitude, longitude } = point;
  const [address] = await geocoder.reverseGeocodeAsync({ latitude, longitude });
  if (!isCurrent() || !address) return;
  const city = address.city?.trim();
  const country = address.country?.trim();
  const region = address.region?.trim();
  if (!city || !country || !address.timezone) return;
  const secondaryText = [region, country].filter(Boolean).join(', ');
  const label = `${city}, ${secondaryText}`;
  const placeId = `ios-city:${latitude.toFixed(5)},${longitude.toFixed(5)}`;
  const parsed = parseResolvedDestination({ destination: {
    mode: 'destination', label, placeId, latitude, longitude, timeZone: address.timezone,
    localityLabel: city, regionLabel: region, countryLabel: country, countryCode: address.isoCountryCode,
  } });
  if (!parsed.ok) return;
  return { mainText: city, secondaryText, label, placeId, nativeCity: parsed.value };
}
