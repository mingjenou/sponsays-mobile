import {
  type ActivityCandidate,
  type ActivitySourceEvidence,
  type FieldConfidence,
} from './activityCandidate';
import type { EventCandidate } from '@/src/types/place';
import { classifyWebSource, type SourceDefinition } from './sourceRegistry';
import { isSafeSourceUrl } from '@/src/utils/safeSourceUrl';

export interface StructuredEventParseContext {
  readonly source: SourceDefinition;
  readonly sourceUrl: string;
  readonly retrievedAt: string;
}

export interface StructuredEventParser {
  readonly schema: 'https://schema.org/Event';
  parse(payload: unknown, context: StructuredEventParseContext): readonly ActivityCandidate[];
}

const text = (value: unknown, maximum = 500): string | undefined =>
  typeof value === 'string' && value.trim()
    ? value.replace(/\s+/g, ' ').trim().slice(0, maximum)
    : undefined;

const number = (value: unknown): number | undefined =>
  typeof value === 'number' && Number.isFinite(value) ? value : undefined;

const object = (value: unknown): Record<string, unknown> | undefined =>
  value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : undefined;

const eventNodes = (payload: unknown, depth = 0): readonly Record<string, unknown>[] => {
  if (depth > 4) return [];
  if (Array.isArray(payload)) return payload.flatMap((item) => eventNodes(item, depth + 1));
  const root = object(payload);
  if (!root) return [];
  const type = root['@type'];
  const types = Array.isArray(type) ? type : [type];
  const current = types.some((entry) => entry === 'Event' || entry === 'https://schema.org/Event')
    ? [root]
    : [];
  return Array.isArray(root['@graph'])
    ? [...current, ...eventNodes(root['@graph'], depth + 1)]
    : current;
};

const validDate = (value: unknown): string | undefined => {
  const candidate = text(value);
  return candidate && Number.isFinite(Date.parse(candidate)) ? new Date(candidate).toISOString() : undefined;
};

const isCancelled = (status: string | undefined): boolean =>
  Boolean(status && /cancelled|canceled/i.test(status));

const confidence = <T>(value: T, sourceId: string, verifiedAt: string, score: number): FieldConfidence<T> => ({
  value,
  confidence: score,
  sourceId,
  verifiedAt,
});

const parseEvent = (
  node: Record<string, unknown>,
  context: StructuredEventParseContext,
): ActivityCandidate | undefined => {
  const title = text(node.name, 200);
  if (!title) return undefined;
  const location = object(node.location);
  const addressValue = location?.address;
  const addressObject = object(addressValue);
  const composedAddress = [
    text(addressObject?.streetAddress),
    text(addressObject?.addressLocality),
    text(addressObject?.addressCountry),
  ].filter(Boolean).join(', ');
  const address = text(addressValue) ?? (composedAddress || undefined);
  const geo = object(location?.geo);
  const venueName = text(location?.name, 200);
  const latitude = number(geo?.latitude);
  const longitude = number(geo?.longitude);
  const startsAt = validDate(node.startDate);
  const endsAt = validDate(node.endDate);
  const status = text(node.eventStatus);
  const offers = Array.isArray(node.offers) ? object(node.offers[0]) : object(node.offers);
  const pilotKind = node.pilotKind === 'ACTIVITY' || node.pilotKind === 'EVENT' ? node.pilotKind : undefined;
  const availability = pilotKind ? text(offers?.availability) : undefined;
  const price = number(offers?.price);
  const currency = text(offers?.priceCurrency);
  const bookingUrl = text(offers?.url, 2_048);
  const cancelled = isCancelled(status);
  const official = ['OFFICIAL_ORGANIZER', 'OFFICIAL_VENUE'].includes(context.source.authority) ||
    (context.source.authority === 'TOURISM' && (context.source.reliability ?? 0) >= 0.9);
  const safelySourced = context.source.legalUsageStatus === 'APPROVED' && isSafeSourceUrl(context.sourceUrl);
  const essentialFieldsPresent = Boolean(startsAt && venueName && latitude !== undefined && longitude !== undefined);
  const sourceConfidence = official ? 0.95 : context.source.authority === 'TOURISM' ? 0.8 : 0.6;
  const webClassification = classifyWebSource(context.source);
  const permittedOfficialDescription = safelySourced && webClassification === 'AUTHORITATIVE' &&
    context.source.allowedUses?.includes('STRUCTURED_EVENT_FACTS');
  const fieldsSupported = [
    ...(venueName ? ['venue' as const] : []),
    ...(latitude !== undefined && longitude !== undefined ? ['location' as const] : []),
    ...(startsAt ? ['startTime' as const] : []),
    ...(endsAt ? ['endTime' as const] : []),
    ...(price !== undefined ? ['price' as const] : []),
    ...(availability ? ['availability' as const] : []),
  ];
  const evidence: ActivitySourceEvidence = {
    sourceId: context.source.id,
    sourceType: context.source.sourceType,
    sourceName: context.source.name,
    authority: context.source.authority,
    classification: webClassification,
    ...(text(node['@id'], 500) ? { externalId: text(node['@id'], 500) } : {}),
    url: context.sourceUrl,
    retrievedAt: context.retrievedAt,
    ...(validDate(node.datePublished) ? { publishedAt: validDate(node.datePublished) } : {}),
    confidence: sourceConfidence,
    fieldsSupported,
    ...(startsAt || endsAt ? {
      fieldValues: {
        ...(startsAt ? { startTime: startsAt } : {}),
        ...(endsAt ? { endTime: endsAt } : {}),
      },
    } : {}),
  };
  return {
    activityId: text(node['@id'], 500),
    kind: 'EVENT',
    title,
    ...(permittedOfficialDescription && text(node.description, 500)
      ? { description: text(node.description, 500) }
      : {}),
    category: pilotKind === 'ACTIVITY' ? 'Scheduled activity' : 'Event',
    subcategories: [],
    tags: ['event'],
    ...(venueName ? { venueName } : {}),
    ...(latitude !== undefined ? { latitude } : {}),
    ...(longitude !== undefined ? { longitude } : {}),
    ...(address ? { address } : {}),
    ...(text(addressObject?.addressLocality) ? { city: text(addressObject?.addressLocality) } : {}),
    ...(text(addressObject?.addressCountry) ? { country: text(addressObject?.addressCountry) } : {}),
    ...(startsAt ? { startsAt } : {}),
    ...(endsAt ? { endsAt } : {}),
    attendanceMode: 'FIXED_START',
    ...(price !== undefined ? { priceMin: price, priceMax: price, free: price === 0 } : {}),
    ...(currency ? { currency } : {}),
    ...(bookingUrl && isSafeSourceUrl(bookingUrl) && !new URL(bookingUrl).username && !new URL(bookingUrl).password
      ? { bookingUrl }
      : {}),
    ...(status ? { eventStatus: status } : {}),
    ...(status || pilotKind ? { attributes: { ...(status ? { eventStatus: status } : {}), ...(pilotKind ? { aiWebPilot: true } : {}) } } : {}),
    ...(availability ? { availabilityStatus: availability } : {}),
    provenance: [evidence],
    fieldConfidence: {
      ...(venueName ? { venue: confidence(venueName, context.source.id, context.retrievedAt, sourceConfidence) } : {}),
      ...(latitude !== undefined && longitude !== undefined
        ? { location: confidence({ latitude, longitude, address }, context.source.id, context.retrievedAt, sourceConfidence) }
        : {}),
      ...(startsAt ? { startTime: confidence(startsAt, context.source.id, context.retrievedAt, sourceConfidence) } : {}),
      ...(endsAt ? { endTime: confidence(endsAt, context.source.id, context.retrievedAt, sourceConfidence) } : {}),
      ...(availability ? { availability: confidence(availability, context.source.id, context.retrievedAt, sourceConfidence) } : {}),
      ...(price !== undefined ? { price: confidence({ min: price, max: price, currency }, context.source.id, context.retrievedAt, Math.min(sourceConfidence, 0.8)) } : {}),
    },
    sourceConfidence,
    freshness: {
      retrievedAt: context.retrievedAt,
      lastVerifiedAt: context.retrievedAt,
      sourceModifiedAt: validDate(node.dateModified),
    },
    scarcity: endsAt && startsAt && Date.parse(endsAt) - Date.parse(startsAt) <= 12 * 60 * 60_000 ? 'ONE_OFF' : 'TEMPORARY',
    verificationStatus: cancelled ? 'REJECTED' : official && essentialFieldsPresent ? 'VERIFIED' : safelySourced ? 'PARTIALLY_VERIFIED' : 'DISCOVERY_ONLY',
    eligibilityStatus: cancelled ? 'HARD_INVALID' : official && safelySourced && essentialFieldsPresent ? 'RECOMMENDATION_ELIGIBLE' : 'NEEDS_VERIFICATION',
    legalUsageStatus: context.source.legalUsageStatus,
    webClassification,
  };
};

export const schemaOrgEventParser: StructuredEventParser = {
  schema: 'https://schema.org/Event',
  parse(payload, context) {
    return eventNodes(payload).flatMap((node) => {
      const candidate = parseEvent(node, context);
      return candidate ? [candidate] : [];
    });
  },
};

const stableWebIdentity = (candidate: ActivityCandidate): string => {
  const value = [
    candidate.activityId,
    candidate.provenance[0]?.url,
    candidate.title,
    candidate.startsAt,
    candidate.venueName,
  ].filter(Boolean).join('\u0000');
  let hash = 2_166_136_261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16_777_619);
  }
  return `web-${(hash >>> 0).toString(16).padStart(8, '0')}`;
};

/** Projection happens only after source, entity, temporal and freshness verification. */
export const projectVerifiedStructuredEvent = (
  candidate: ActivityCandidate,
  timeZone: string,
): EventCandidate | undefined => {
  if (candidate.kind !== 'EVENT' || candidate.verificationStatus !== 'VERIFIED' ||
    candidate.eligibilityStatus !== 'RECOMMENDATION_ELIGIBLE' ||
    candidate.legalUsageStatus !== 'APPROVED' || !candidate.startsAt || !candidate.venueName ||
    candidate.latitude === undefined || candidate.longitude === undefined) return undefined;
  const source = candidate.provenance[0];
  if (!source?.url) return undefined;
  const providerId = candidate.activityId ?? stableWebIdentity(candidate);
  return {
    id: `official_web:${providerId}`,
    providerId,
    kind: 'EVENT',
    provider: 'official_web',
    source: source.sourceId,
    name: candidate.title,
    category: candidate.category,
    description: candidate.description,
    sourceUrl: source.url,
    sourceName: source.sourceName,
    sourceType: candidate.webClassification === 'AUTHORITATIVE' ? 'official_site' : 'event_feed',
    address: candidate.address,
    latitude: candidate.latitude,
    longitude: candidate.longitude,
    tags: [...candidate.tags, ...candidate.subcategories],
    startsAt: candidate.startsAt,
    ...(candidate.endsAt ? { endsAt: candidate.endsAt } : {}),
    timeZone,
    ...(candidate.eventStatus ? { eventStatus: candidate.eventStatus } : {}),
    attendanceMode: candidate.attendanceMode ?? 'FIXED_START',
    venueName: candidate.venueName,
    ...(candidate.priceMin !== undefined ? { priceMin: candidate.priceMin } : {}),
    ...(candidate.priceMax !== undefined ? { priceMax: candidate.priceMax } : {}),
    ...(candidate.currency ? { currency: candidate.currency } : {}),
    ticketUrl: candidate.bookingUrl ?? source.url,
    opportunityScarcity: candidate.scarcity === 'ONE_OFF' || candidate.scarcity === 'TONIGHT_ONLY' ? 1 : 0.7,
    verificationConfidence: { placeExistence: 'high', scheduledTime: 'high' },
  };
};
