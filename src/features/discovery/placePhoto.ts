import type { CandidatePhotoAttribution, CandidatePlacePhoto } from '../../types/place.ts';

const RESOURCE_SEGMENT = '[A-Za-z0-9._~-]+';
const GOOGLE_PLACE_PHOTO_PATTERN = new RegExp(
  `^places/${RESOURCE_SEGMENT}/photos/${RESOURCE_SEGMENT}$`,
);

export const isGooglePlacePhotoResourceName = (value: unknown): value is string =>
  typeof value === 'string' && value.length <= 2_048 && GOOGLE_PLACE_PHOTO_PATTERN.test(value);

export const isGooglePhotoMediaUrl = (value: unknown): value is string => {
  if (typeof value !== 'string') return false;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && (
      url.hostname === 'googleusercontent.com' ||
      url.hostname.endsWith('.googleusercontent.com') ||
      url.hostname === 'ggpht.com' ||
      url.hostname.endsWith('.ggpht.com')
    );
  } catch {
    return false;
  }
};

const cleanText = (value: unknown, maximum: number): string | undefined =>
  typeof value === 'string'
    ? value.replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, maximum) || undefined
    : undefined;

const safeGoogleAttributionUrl = (value: unknown): string | undefined => {
  const candidate = cleanText(value, 1_024);
  if (!candidate) return undefined;
  try {
    const url = new URL(candidate);
    const host = url.hostname.toLowerCase();
    return url.protocol === 'https:' && (host === 'google.com' || host.endsWith('.google.com'))
      ? url.toString()
      : undefined;
  } catch {
    return undefined;
  }
};

export const normalizeGooglePhotoAttributions = (value: unknown): CandidatePhotoAttribution[] => {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!item || typeof item !== 'object') return [];
    const record = item as Record<string, unknown>;
    const displayName = cleanText(record.displayName, 120);
    if (!displayName) return [];
    const uri = safeGoogleAttributionUrl(record.uri);
    const photoUri = isGooglePhotoMediaUrl(record.photoUri) ? record.photoUri : undefined;
    return [{ displayName, ...(uri ? { uri } : {}), ...(photoUri ? { photoUri } : {}) }];
  });
};

export const normalizeGooglePlacePhoto = (value: unknown): CandidatePlacePhoto | undefined => {
  if (!value || typeof value !== 'object') return undefined;
  const record = value as Record<string, unknown>;
  if (!isGooglePlacePhotoResourceName(record.name)) return undefined;
  const widthPx = typeof record.widthPx === 'number' && Number.isFinite(record.widthPx) && record.widthPx > 0
    ? Math.round(record.widthPx)
    : undefined;
  const heightPx = typeof record.heightPx === 'number' && Number.isFinite(record.heightPx) && record.heightPx > 0
    ? Math.round(record.heightPx)
    : undefined;
  return {
    resourceName: record.name,
    ...(widthPx ? { widthPx } : {}),
    ...(heightPx ? { heightPx } : {}),
    authorAttributions: normalizeGooglePhotoAttributions(record.authorAttributions),
  };
};

export const selectGooglePlacePhoto = (value: unknown): CandidatePlacePhoto | undefined =>
  Array.isArray(value)
    ? value.map(normalizeGooglePlacePhoto).find((photo): photo is CandidatePlacePhoto => Boolean(photo))
    : undefined;
