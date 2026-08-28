export interface ResolvedDestinationResponseInput {
  label: string;
  latitude: number;
  longitude: number;
  placeId: string;
  timeZone: string;
  localityLabel?: string;
  regionLabel?: string;
  countryLabel?: string;
  countryCode?: string;
}

export interface GoogleAddressComponent {
  readonly longText?: unknown;
  readonly shortText?: unknown;
  readonly types?: unknown;
  readonly languageCode?: unknown;
}

export interface GoogleDestinationPlaceDetails {
  readonly displayName?: { readonly text?: unknown };
  readonly addressComponents?: unknown;
}

export interface DestinationCoarseMetadata {
  readonly localityLabel?: string;
  readonly regionLabel?: string;
  readonly countryLabel?: string;
  readonly countryCode?: string;
}

const normalizedComponentText = (value: unknown): string | undefined => {
  if (typeof value !== 'string') return undefined;
  const normalized = value.replace(/\s+/g, ' ').trim();
  return normalized && normalized.length <= 120 ? normalized : undefined;
};

const componentWithType = (
  components: readonly GoogleAddressComponent[],
  type: string,
): GoogleAddressComponent | undefined => components.find((component) =>
  Array.isArray(component.types) && component.types.includes(type));

/** Extracts only verified, structured Google locality metadata; missing components remain optional. */
export const extractDestinationCoarseMetadata = (
  place: GoogleDestinationPlaceDetails,
): DestinationCoarseMetadata => {
  const components = Array.isArray(place.addressComponents)
    ? place.addressComponents.filter((component): component is GoogleAddressComponent =>
        typeof component === 'object' && component !== null)
    : [];
  const locality = componentWithType(components, 'locality') ?? componentWithType(components, 'postal_town');
  const region = componentWithType(components, 'administrative_area_level_1');
  const country = componentWithType(components, 'country');
  const localityLabel = normalizedComponentText(locality?.longText) ?? normalizedComponentText(place.displayName?.text);
  const regionLabel = normalizedComponentText(region?.longText);
  const countryLabel = normalizedComponentText(country?.longText);
  const rawCountryCode = normalizedComponentText(country?.shortText)?.toUpperCase();
  const countryCode = rawCountryCode && /^[A-Z]{2}$/.test(rawCountryCode) ? rawCountryCode : undefined;
  return {
    ...(localityLabel ? { localityLabel } : {}),
    ...(regionLabel ? { regionLabel } : {}),
    ...(countryLabel ? { countryLabel } : {}),
    ...(countryCode ? { countryCode } : {}),
  };
};

export const createResolvedDestinationResponse = ({
  label,
  latitude,
  longitude,
  placeId,
  timeZone,
  localityLabel,
  regionLabel,
  countryLabel,
  countryCode,
}: ResolvedDestinationResponseInput) => ({
  destination: {
    mode: 'destination' as const,
    label,
    latitude,
    longitude,
    placeId,
    timeZone,
    ...(localityLabel ? { localityLabel } : {}),
    ...(regionLabel ? { regionLabel } : {}),
    ...(countryLabel ? { countryLabel } : {}),
    ...(countryCode ? { countryCode } : {}),
  },
});
