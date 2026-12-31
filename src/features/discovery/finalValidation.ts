import type {
  ActivityCandidate,
  FinalistEventTimingSnapshot,
  FinalistIdentitySnapshot,
  FinalistLocationSnapshot,
  FinalistSourceIdentitySnapshot,
} from './activityCandidate';
import type { DiscoveryContext } from './context';
import type { EnvironmentalContext } from './environmentalContext';
import { getPlaceOpeningStatusAt } from './placeAvailability';
import { evaluateEnvironmentalControl } from '../recommendations/resultControls/environmentalControl';
import { isEventCandidate } from '../../types/place';
import { isSafeSourceUrl } from '../../utils/safeSourceUrl.ts';

export type FinalistIdentityField =
  | 'finalistGuard'
  | 'kind'
  | 'canonicalActivityId'
  | 'activityId'
  | 'eventOccurrenceId'
  | 'sourceIdentity'
  | 'sourceRecordLocator'
  | 'venueId'
  | 'venueName'
  | 'startsAt'
  | 'endsAt'
  | 'timeZone'
  | 'title'
  | 'category'
  | 'location'
  | 'address'
  | 'tags';

export type FinalValidationReason =
  | 'CLOSED'
  | 'EXPIRED'
  | 'CANCELLED'
  | 'UNSAFE'
  | 'BLOCKED'
  | 'UNVERIFIED'
  | 'OUT_OF_WINDOW'
  | 'FINALIST_CHANGED'
  | 'INVALID_FINALIST_GUARD';

export interface FinalValidationResult {
  readonly valid: boolean;
  readonly reason?: FinalValidationReason;
  readonly field?: FinalistIdentityField;
  readonly refreshedCandidate?: ActivityCandidate;
}

export interface FinalRecommendationValidator {
  /** Stage 2 hook. Volatile providers may refresh only the selected finalist. */
  validate(candidate: ActivityCandidate, context: DiscoveryContext, now?: Date): Promise<FinalValidationResult>;
}

export type FinalistIdentityResult =
  | { readonly valid: true; readonly snapshot: FinalistIdentitySnapshot }
  | {
      readonly valid: false;
      readonly reason: 'INVALID_FINALIST_GUARD' | 'FINALIST_CHANGED';
      readonly field: FinalistIdentityField;
    };

const SNAPSHOT_KEYS = new Set([
  'version',
  'kind',
  'canonicalActivityId',
  'activityId',
  'eventOccurrenceId',
  'sourceRecords',
  'venueId',
  'venueName',
  'timing',
  'title',
  'category',
  'location',
  'address',
  'tags',
]);
const SOURCE_KEYS = new Set(['sourceId', 'externalId', 'url']);
const LOCATION_KEYS = new Set(['latitude', 'longitude']);
const TIMING_KEYS = new Set(['startsAt', 'endsAt', 'timeZone']);

const invalidGuard = (field: FinalistIdentityField): FinalistIdentityResult => ({
  valid: false,
  reason: 'INVALID_FINALIST_GUARD',
  field,
});

const isPlainRecord = (value: unknown): value is Record<string, unknown> => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
};

const hasOnlyKeys = (value: Record<string, unknown>, allowed: ReadonlySet<string>): boolean =>
  Object.keys(value).every((key) => allowed.has(key));

const hasOwn = (value: Record<string, unknown>, key: string): boolean =>
  Object.prototype.hasOwnProperty.call(value, key);

const hasUnicodeControl = (value: string): boolean => /[\p{Cc}\p{Cf}]/u.test(value);

const isWellFormedText = (value: string): boolean => {
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    if (code >= 0xD800 && code <= 0xDBFF) {
      const next = value.charCodeAt(index + 1);
      if (!(next >= 0xDC00 && next <= 0xDFFF)) return false;
      index += 1;
    } else if (code >= 0xDC00 && code <= 0xDFFF) {
      return false;
    }
  }
  return true;
};

const isRetainableText = (value: unknown, maximumLength = 2_048): value is string =>
  typeof value === 'string' &&
  value.length > 0 &&
  value.length <= maximumLength &&
  isWellFormedText(value) &&
  !hasUnicodeControl(value) &&
  value === value.trim() &&
  value === value.normalize('NFC');

const hasValidOptionalText = (value: Record<string, unknown>, key: string): boolean =>
  !hasOwn(value, key) || isRetainableText(value[key]);

const validCoordinate = (value: unknown, minimum: number, maximum: number): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= minimum && value <= maximum;

const parseLocation = (value: unknown): FinalistLocationSnapshot | undefined => {
  if (!isPlainRecord(value) || !hasOnlyKeys(value, LOCATION_KEYS)) return undefined;
  const hasLatitude = hasOwn(value, 'latitude');
  const hasLongitude = hasOwn(value, 'longitude');
  if (!hasLatitude && !hasLongitude) return undefined;
  if (hasLatitude && !validCoordinate(value.latitude, -90, 90)) return undefined;
  if (hasLongitude && !validCoordinate(value.longitude, -180, 180)) return undefined;
  return Object.freeze({
    ...(hasLatitude ? { latitude: value.latitude as number } : {}),
    ...(hasLongitude ? { longitude: value.longitude as number } : {}),
  });
};

const ISO_TIMESTAMP = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,3}))?(Z|[+-](\d{2}):(\d{2}))$/;

const isLeapYear = (year: number): boolean => year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);

const daysInMonth = (year: number, month: number): number => {
  if (month === 2) return isLeapYear(year) ? 29 : 28;
  return [4, 6, 9, 11].includes(month) ? 30 : 31;
};

const isValidTimestamp = (value: unknown): value is string => {
  if (!isRetainableText(value)) return false;
  const match = ISO_TIMESTAMP.exec(value);
  if (!match) return false;
  const [
    , yearText, monthText, dayText, hourText, minuteText, secondText,
    , , offsetHourText, offsetMinuteText,
  ] = match;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const hour = Number(hourText);
  const minute = Number(minuteText);
  const second = Number(secondText);
  const offsetHour = offsetHourText === undefined ? 0 : Number(offsetHourText);
  const offsetMinute = offsetMinuteText === undefined ? 0 : Number(offsetMinuteText);
  return month >= 1 && month <= 12 &&
    day >= 1 && day <= daysInMonth(year, month) &&
    hour <= 23 && minute <= 59 && second <= 59 &&
    offsetHour <= 23 && offsetMinute <= 59 &&
    Number.isFinite(Date.parse(value));
};

const isIanaTimeZone = (value: unknown): value is string => {
  if (!isRetainableText(value, 100)) return false;
  try {
    new Intl.DateTimeFormat('en-AU', { timeZone: value }).format(0);
    return true;
  } catch {
    return false;
  }
};

type TimingParseResult =
  | { readonly valid: true; readonly timing: FinalistEventTimingSnapshot }
  | { readonly valid: false; readonly field: 'startsAt' | 'endsAt' | 'timeZone' };

const parseTiming = (value: unknown): TimingParseResult => {
  if (!isPlainRecord(value) || !hasOnlyKeys(value, TIMING_KEYS)) {
    return { valid: false, field: 'startsAt' };
  }
  const hasStart = hasOwn(value, 'startsAt');
  const hasEnd = hasOwn(value, 'endsAt');
  const hasTimeZone = hasOwn(value, 'timeZone');
  if (!hasStart && !hasEnd && !hasTimeZone) return { valid: false, field: 'startsAt' };
  if (hasStart && !isValidTimestamp(value.startsAt)) return { valid: false, field: 'startsAt' };
  if (hasEnd && !isValidTimestamp(value.endsAt)) return { valid: false, field: 'endsAt' };
  if (hasTimeZone && !isIanaTimeZone(value.timeZone)) return { valid: false, field: 'timeZone' };
  if (hasStart && hasEnd && Date.parse(value.startsAt as string) >= Date.parse(value.endsAt as string)) {
    return { valid: false, field: 'endsAt' };
  }
  return {
    valid: true,
    timing: Object.freeze({
      ...(hasStart ? { startsAt: value.startsAt as string } : {}),
      ...(hasEnd ? { endsAt: value.endsAt as string } : {}),
      ...(hasTimeZone ? { timeZone: value.timeZone as string } : {}),
    }),
  };
};

const sourceSortKey = (source: FinalistSourceIdentitySnapshot): string =>
  [source.sourceId, source.externalId ?? '', source.url ?? ''].join('\u0000');

type SourceRecordsParseResult =
  | { readonly valid: true; readonly sourceRecords: readonly FinalistSourceIdentitySnapshot[] }
  | { readonly valid: false; readonly field: 'sourceIdentity' | 'sourceRecordLocator' };

const isValidSourceUrl = (value: unknown): value is string => {
  if (!isRetainableText(value) || !isSafeSourceUrl(value)) return false;
  const url = new URL(value);
  return !url.username && !url.password;
};

const parseSourceRecords = (value: unknown): SourceRecordsParseResult => {
  if (!Array.isArray(value)) return { valid: false, field: 'sourceIdentity' };
  const sources: FinalistSourceIdentitySnapshot[] = [];
  for (const entry of value) {
    if (
      !isPlainRecord(entry) ||
      !hasOnlyKeys(entry, SOURCE_KEYS) ||
      !isRetainableText(entry.sourceId)
    ) {
      return { valid: false, field: 'sourceIdentity' };
    }
    if (!hasValidOptionalText(entry, 'externalId')) {
      return { valid: false, field: 'sourceRecordLocator' };
    }
    if (hasOwn(entry, 'url') && !isValidSourceUrl(entry.url)) {
      return { valid: false, field: 'sourceRecordLocator' };
    }
    sources.push(Object.freeze({
      sourceId: entry.sourceId,
      ...(hasOwn(entry, 'externalId') ? { externalId: entry.externalId as string } : {}),
      ...(hasOwn(entry, 'url') ? { url: entry.url as string } : {}),
    }));
  }
  sources.sort((left, right) => sourceSortKey(left).localeCompare(sourceSortKey(right)));
  return { valid: true, sourceRecords: Object.freeze(sources) };
};

const parseTags = (value: unknown): readonly string[] | undefined => {
  if (!Array.isArray(value) || !value.every((tag) => isRetainableText(tag, 500))) return undefined;
  return Object.freeze([...value].sort());
};

/** Runtime-validates, clones and freezes a persisted or caller-supplied guard. */
export const validateFinalistIdentitySnapshot = (value: unknown): FinalistIdentityResult => {
  if (!isPlainRecord(value) || !hasOnlyKeys(value, SNAPSHOT_KEYS)) return invalidGuard('finalistGuard');
  if (value.version !== 1) return invalidGuard('finalistGuard');
  if (!['PLACE', 'EVENT', 'ACTIVITY'].includes(value.kind as string)) return invalidGuard('kind');
  if (!isRetainableText(value.title, 1_000)) return invalidGuard('title');
  if (!hasValidOptionalText(value, 'canonicalActivityId')) return invalidGuard('canonicalActivityId');
  if (!hasValidOptionalText(value, 'activityId')) return invalidGuard('activityId');
  if (!hasValidOptionalText(value, 'eventOccurrenceId')) return invalidGuard('eventOccurrenceId');
  if (!hasValidOptionalText(value, 'venueId')) return invalidGuard('venueId');
  if (!hasValidOptionalText(value, 'venueName')) return invalidGuard('venueName');
  if (!hasValidOptionalText(value, 'category')) return invalidGuard('category');
  if (!hasValidOptionalText(value, 'address')) return invalidGuard('address');

  const parsedSourceRecords = parseSourceRecords(value.sourceRecords);
  if (!parsedSourceRecords.valid) return invalidGuard(parsedSourceRecords.field);
  const tags = parseTags(value.tags);
  if (!tags) return invalidGuard('tags');
  const location = hasOwn(value, 'location') ? parseLocation(value.location) : undefined;
  if (hasOwn(value, 'location') && !location) return invalidGuard('location');
  const parsedTiming = hasOwn(value, 'timing') ? parseTiming(value.timing) : undefined;
  if (parsedTiming && !parsedTiming.valid) return invalidGuard(parsedTiming.field);
  const timing = parsedTiming?.valid ? parsedTiming.timing : undefined;
  if (value.kind !== 'EVENT' && (hasOwn(value, 'eventOccurrenceId') || timing)) {
    return invalidGuard('kind');
  }

  const snapshot: FinalistIdentitySnapshot = {
    version: 1,
    kind: value.kind as FinalistIdentitySnapshot['kind'],
    ...(hasOwn(value, 'canonicalActivityId') ? { canonicalActivityId: value.canonicalActivityId as string } : {}),
    ...(hasOwn(value, 'activityId') ? { activityId: value.activityId as string } : {}),
    ...(hasOwn(value, 'eventOccurrenceId') ? { eventOccurrenceId: value.eventOccurrenceId as string } : {}),
    sourceRecords: parsedSourceRecords.sourceRecords,
    ...(hasOwn(value, 'venueId') ? { venueId: value.venueId as string } : {}),
    ...(hasOwn(value, 'venueName') ? { venueName: value.venueName as string } : {}),
    ...(timing ? { timing } : {}),
    title: value.title,
    ...(hasOwn(value, 'category') ? { category: value.category as string } : {}),
    ...(location ? { location } : {}),
    ...(hasOwn(value, 'address') ? { address: value.address as string } : {}),
    tags,
  };
  return { valid: true, snapshot: Object.freeze(snapshot) };
};

/** Captures only established finalist facts; absent values remain absent. */
export const captureFinalistIdentitySnapshot = (
  candidate: ActivityCandidate,
): FinalistIdentityResult => {
  const runtimeCandidate = candidate as unknown as Record<string, unknown>;
  const provenance = runtimeCandidate.provenance;
  const sourceRecords = Array.isArray(provenance)
    ? provenance.map((entry) => {
        if (!isPlainRecord(entry)) return entry;
        return {
          sourceId: entry.sourceId,
          ...(hasOwn(entry, 'externalId') ? { externalId: entry.externalId } : {}),
          ...(hasOwn(entry, 'url') ? { url: entry.url } : {}),
        };
      })
    : provenance;
  const hasLocation = runtimeCandidate.latitude !== undefined || runtimeCandidate.longitude !== undefined;
  const hasTiming = runtimeCandidate.startsAt !== undefined ||
    runtimeCandidate.endsAt !== undefined || runtimeCandidate.timeZone !== undefined;
  return validateFinalistIdentitySnapshot({
    version: 1,
    kind: runtimeCandidate.kind,
    ...(runtimeCandidate.canonicalActivityId !== undefined
      ? { canonicalActivityId: runtimeCandidate.canonicalActivityId }
      : {}),
    ...(runtimeCandidate.activityId !== undefined ? { activityId: runtimeCandidate.activityId } : {}),
    ...(runtimeCandidate.eventOccurrenceId !== undefined
      ? { eventOccurrenceId: runtimeCandidate.eventOccurrenceId }
      : {}),
    sourceRecords,
    ...(runtimeCandidate.venueId !== undefined ? { venueId: runtimeCandidate.venueId } : {}),
    ...(runtimeCandidate.venueName !== undefined ? { venueName: runtimeCandidate.venueName } : {}),
    ...(hasTiming ? {
      timing: {
        ...(runtimeCandidate.startsAt !== undefined ? { startsAt: runtimeCandidate.startsAt } : {}),
        ...(runtimeCandidate.endsAt !== undefined ? { endsAt: runtimeCandidate.endsAt } : {}),
        ...(runtimeCandidate.timeZone !== undefined ? { timeZone: runtimeCandidate.timeZone } : {}),
      },
    } : {}),
    title: runtimeCandidate.title,
    ...(runtimeCandidate.category !== undefined ? { category: runtimeCandidate.category } : {}),
    ...(hasLocation ? {
      location: {
        ...(runtimeCandidate.latitude !== undefined ? { latitude: runtimeCandidate.latitude } : {}),
        ...(runtimeCandidate.longitude !== undefined ? { longitude: runtimeCandidate.longitude } : {}),
      },
    } : {}),
    ...(runtimeCandidate.address !== undefined ? { address: runtimeCandidate.address } : {}),
    tags: runtimeCandidate.tags,
  });
};

const sameStrings = (left: readonly string[], right: readonly string[]): boolean =>
  left.length === right.length && left.every((entry, index) => entry === right[index]);

const sameLocation = (
  left: FinalistLocationSnapshot | undefined,
  right: FinalistLocationSnapshot | undefined,
): boolean => left?.latitude === right?.latitude && left?.longitude === right?.longitude;

const sameSourceIdentities = (
  left: readonly FinalistSourceIdentitySnapshot[],
  right: readonly FinalistSourceIdentitySnapshot[],
): boolean => sameStrings(left.map(({ sourceId }) => sourceId), right.map(({ sourceId }) => sourceId));

const sameSourceLocators = (
  left: readonly FinalistSourceIdentitySnapshot[],
  right: readonly FinalistSourceIdentitySnapshot[],
): boolean => left.length === right.length && left.every((entry, index) => {
  const other = right[index];
  return entry.externalId === other?.externalId && entry.url === other?.url;
});

/** Compares a refreshed finalist with the immutable snapshot captured at selection. */
export const compareFinalistIdentity = (
  refreshedCandidate: ActivityCandidate,
  expectedSnapshot: unknown,
): FinalistIdentityResult => {
  const expected = validateFinalistIdentitySnapshot(expectedSnapshot);
  if (!expected.valid) return expected;
  const changed = (field: FinalistIdentityField): FinalistIdentityResult => ({
    valid: false,
    reason: 'FINALIST_CHANGED',
    field,
  });
  if (expected.snapshot.kind !== refreshedCandidate.kind) return changed('kind');
  const actual = captureFinalistIdentitySnapshot(refreshedCandidate);
  if (!actual.valid) return actual;
  const left = expected.snapshot;
  const right = actual.snapshot;

  if (left.canonicalActivityId !== right.canonicalActivityId) return changed('canonicalActivityId');
  if (left.activityId !== right.activityId) return changed('activityId');
  if (left.eventOccurrenceId !== right.eventOccurrenceId) return changed('eventOccurrenceId');
  if (!sameSourceIdentities(left.sourceRecords, right.sourceRecords)) return changed('sourceIdentity');
  if (!sameSourceLocators(left.sourceRecords, right.sourceRecords)) return changed('sourceRecordLocator');
  if (left.venueId !== right.venueId) return changed('venueId');
  if (left.venueName !== right.venueName) return changed('venueName');
  if (left.timing?.startsAt !== right.timing?.startsAt) return changed('startsAt');
  if (left.timing?.endsAt !== right.timing?.endsAt) return changed('endsAt');
  if (left.timing?.timeZone !== right.timing?.timeZone) return changed('timeZone');
  if (left.title !== right.title) return changed('title');
  if (left.category !== right.category) return changed('category');
  if (!sameLocation(left.location, right.location)) return changed('location');
  if (left.address !== right.address) return changed('address');
  if (!sameStrings(left.tags, right.tags)) return changed('tags');
  return expected;
};

export const localFinalRecommendationValidator: FinalRecommendationValidator = {
  async validate(candidate, context, now = new Date()) {
    if (candidate.eligibilityStatus !== 'RECOMMENDATION_ELIGIBLE' || candidate.verificationStatus !== 'VERIFIED') {
      return { valid: false, reason: 'UNVERIFIED' };
    }
    if (candidate.legalUsageStatus !== 'APPROVED') return { valid: false, reason: 'BLOCKED' };
    if (candidate.attributes?.blocked === true) return { valid: false, reason: 'BLOCKED' };
    if (candidate.attributes?.unsafe === true) return { valid: false, reason: 'UNSAFE' };
    if (candidate.attributes?.aiWebPilot === true &&
      (!candidate.availabilityStatus?.match(/^(?:https?:\/\/schema\.org\/)?InStock$/) ||
        candidate.fieldConfidence.availability?.value !== candidate.availabilityStatus)) {
      return { valid: false, reason: 'UNVERIFIED' };
    }
    if ((candidate.eventStatus && /cancelled|canceled/i.test(candidate.eventStatus)) ||
      (candidate.attributes?.eventStatus && /cancelled|canceled/i.test(String(candidate.attributes.eventStatus)))) {
      return { valid: false, reason: 'CANCELLED' };
    }
    if (candidate.endsAt && Date.parse(candidate.endsAt) < now.getTime()) return { valid: false, reason: 'EXPIRED' };
    if (candidate.kind !== 'EVENT' && context.temporalMode === 'FUTURE') {
      const place = candidate.recommendationCandidate;
      if (!place || isEventCandidate(place)) return { valid: false, reason: 'UNVERIFIED' };
      const opening = getPlaceOpeningStatusAt(place, context.requestedDateTime, context.timeZone);
      if (opening !== 'OPEN') return { valid: false, reason: opening === 'CLOSED' ? 'CLOSED' : 'UNVERIFIED' };
    } else if (candidate.openNow === false) {
      return { valid: false, reason: 'CLOSED' };
    }
    return { valid: true };
  },
};

/** Re-applies environmental hard gates to the selected finalist only. */
export const createEnvironmentalFinalRecommendationValidator = (
  environment: EnvironmentalContext | undefined,
  base: FinalRecommendationValidator = localFinalRecommendationValidator,
): FinalRecommendationValidator => ({
  async validate(candidate, context, now = new Date()) {
    const intrinsic = await base.validate(candidate, context, now);
    if (!intrinsic.valid) return intrinsic;
    if (!candidate.recommendationCandidate) return { valid: false, reason: 'UNVERIFIED' };
    const environmental = evaluateEnvironmentalControl(
      candidate.recommendationCandidate,
      context.requestedDateTime,
      environment,
      candidate,
    );
    return environmental.disposition === 'ALLOW' || environmental.disposition === 'SOFT_CONTROL'
      ? intrinsic
      : { valid: false, reason: 'UNSAFE' };
  },
});
