import {
  type ActivityCandidate,
  type ActivitySourceEvidence,
  type FieldConfidence,
} from './activityCandidate';
import type { SourceDefinition } from './sourceRegistry';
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

const text = (value: unknown): string | undefined =>
  typeof value === 'string' && value.trim() ? value.trim() : undefined;

const number = (value: unknown): number | undefined =>
  typeof value === 'number' && Number.isFinite(value) ? value : undefined;

const object = (value: unknown): Record<string, unknown> | undefined =>
  value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : undefined;

const eventNodes = (payload: unknown): readonly Record<string, unknown>[] => {
  const root = object(payload);
  if (!root) return [];
  const graph = Array.isArray(root['@graph']) ? root['@graph'] : [root];
  return graph.flatMap((node) => {
    const item = object(node);
    const type = item?.['@type'];
    const types = Array.isArray(type) ? type : [type];
    return item && types.includes('Event') ? [item] : [];
  });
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
  const title = text(node.name);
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
  const venueName = text(location?.name);
  const latitude = number(geo?.latitude);
  const longitude = number(geo?.longitude);
  const startsAt = validDate(node.startDate);
  const endsAt = validDate(node.endDate);
  const status = text(node.eventStatus);
  const offers = Array.isArray(node.offers) ? object(node.offers[0]) : object(node.offers);
  const price = number(offers?.price);
  const currency = text(offers?.priceCurrency);
  const bookingUrl = text(offers?.url);
  const cancelled = isCancelled(status);
  const official = ['OFFICIAL_ORGANIZER', 'OFFICIAL_VENUE'].includes(context.source.authority);
  const safelySourced = context.source.legalUsageStatus === 'APPROVED' && isSafeSourceUrl(context.sourceUrl);
  const essentialFieldsPresent = Boolean(startsAt && venueName && latitude !== undefined && longitude !== undefined);
  const sourceConfidence = official ? 0.95 : context.source.authority === 'TOURISM' ? 0.8 : 0.6;
  const fieldsSupported = [
    ...(venueName ? ['venue' as const] : []),
    ...(latitude !== undefined && longitude !== undefined ? ['location' as const] : []),
    ...(startsAt ? ['startTime' as const] : []),
    ...(endsAt ? ['endTime' as const] : []),
    ...(price !== undefined ? ['price' as const] : []),
  ];
  const evidence: ActivitySourceEvidence = {
    sourceId: context.source.id,
    sourceType: context.source.sourceType,
    sourceName: context.source.name,
    authority: context.source.authority,
    ...(text(node['@id']) ? { externalId: text(node['@id']) } : {}),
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
    activityId: text(node['@id']),
    kind: 'EVENT',
    title,
    ...(text(node.description) ? { description: text(node.description) } : {}),
    category: 'Event',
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
    ...(price !== undefined ? { priceMin: price, priceMax: price, free: price === 0 } : {}),
    ...(currency ? { currency } : {}),
    ...(bookingUrl && isSafeSourceUrl(bookingUrl) ? { bookingUrl } : {}),
    ...(status ? { attributes: { eventStatus: status } } : {}),
    provenance: [evidence],
    fieldConfidence: {
      ...(venueName ? { venue: confidence(venueName, context.source.id, context.retrievedAt, sourceConfidence) } : {}),
      ...(latitude !== undefined && longitude !== undefined
        ? { location: confidence({ latitude, longitude, address }, context.source.id, context.retrievedAt, sourceConfidence) }
        : {}),
      ...(startsAt ? { startTime: confidence(startsAt, context.source.id, context.retrievedAt, sourceConfidence) } : {}),
      ...(endsAt ? { endTime: confidence(endsAt, context.source.id, context.retrievedAt, sourceConfidence) } : {}),
      ...(price !== undefined ? { price: confidence({ min: price, max: price, currency }, context.source.id, context.retrievedAt, Math.min(sourceConfidence, 0.8)) } : {}),
    },
    sourceConfidence,
    freshness: { retrievedAt: context.retrievedAt, sourceModifiedAt: validDate(node.dateModified) },
    scarcity: endsAt && startsAt && Date.parse(endsAt) - Date.parse(startsAt) <= 12 * 60 * 60_000 ? 'ONE_OFF' : 'TEMPORARY',
    verificationStatus: cancelled ? 'REJECTED' : official && essentialFieldsPresent ? 'VERIFIED' : safelySourced ? 'PARTIALLY_VERIFIED' : 'DISCOVERY_ONLY',
    eligibilityStatus: cancelled ? 'HARD_INVALID' : official && safelySourced && essentialFieldsPresent ? 'RECOMMENDATION_ELIGIBLE' : 'NEEDS_VERIFICATION',
    legalUsageStatus: context.source.legalUsageStatus,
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
