import type { ActivityCandidate } from '@/src/features/discovery/activityCandidate';
import { classifyDaylightSuitability } from '@/src/features/discovery/daylightSuitability';
import type { EnvironmentalContext } from '@/src/features/discovery/environmentalContext';
import { isEventCandidate, type DiscoveryCandidate } from '@/src/types/place';
import { classifyOutdoorNatureEvidence } from '../outdoorNature';
import { strongestResultControlDisposition } from './policy';
import type {
  EnvironmentalControlDecision,
  ResultControlDisposition,
  ResultControlReason,
} from './types';

const OFFICIAL_FACILITY_AUTHORITIES = new Set([
  'OFFICIAL_ORGANIZER',
  'OFFICIAL_VENUE',
  'TOURISM',
]);

const hasAuthoritativeFacilityEvidence = (
  activity: ActivityCandidate | undefined,
  facility: 'lighting' | 'shelter',
): boolean => {
  if (!activity || activity.legalUsageStatus !== 'APPROVED') return false;
  const facilities = activity.attributes?.environmentalFacilities;
  if (!facilities || typeof facilities !== 'object' || Array.isArray(facilities)) return false;
  const evidence = (facilities as Record<string, unknown>)[facility];
  if (!evidence || typeof evidence !== 'object' || Array.isArray(evidence)) return false;
  const record = evidence as Record<string, unknown>;
  if (record.status !== 'CONFIRMED' || !Array.isArray(record.sourceIds) || record.sourceIds.length === 0 ||
    !record.sourceIds.every((sourceId) => typeof sourceId === 'string')) return false;
  const sourceIds = new Set(record.sourceIds as string[]);
  return activity.provenance.some((source) =>
    sourceIds.has(source.sourceId) && OFFICIAL_FACILITY_AUTHORITIES.has(source.authority));
};

const strongest = (dispositions: readonly ResultControlDisposition[]): ResultControlDisposition =>
  strongestResultControlDisposition(dispositions);

export const evaluateEnvironmentalControl = (
  candidate: DiscoveryCandidate,
  requestedDateTime: string,
  environment: EnvironmentalContext | undefined,
  activity: ActivityCandidate | undefined,
): EnvironmentalControlDecision => {
  // Pilot pages establish scheduled admission, but provide no approved shelter evidence.
  const pilot = activity?.attributes?.aiWebPilot === true;
  const exposed = pilot || classifyOutdoorNatureEvidence(candidate).isOutdoorNature;
  const assessmentTime = pilot && isEventCandidate(candidate) ? candidate.startsAt : requestedDateTime;
  const daylight = classifyDaylightSuitability(
    candidate.latitude,
    candidate.longitude,
    new Date(assessmentTime),
  );
  const lightingException = hasAuthoritativeFacilityEvidence(activity, 'lighting');
  const shelterException = hasAuthoritativeFacilityEvidence(activity, 'shelter');
  if (!exposed) {
    return {
      disposition: 'ALLOW',
      reasons: [],
      exposure: 'NOT_EXPOSED',
      daylight,
      lightingException,
      shelterException,
    };
  }

  const reasons: ResultControlReason[] = [];
  const dispositions: ResultControlDisposition[] = ['ALLOW'];
  if (daylight === 'DARK' && !lightingException) {
    reasons.push('UNSAFE_DARKNESS');
    dispositions.push('HARD_EXCLUDE');
  } else if ((daylight === 'TWILIGHT' || daylight === 'UNKNOWN') && !lightingException) {
    reasons.push('LOW_LIGHT_UNVERIFIED');
    dispositions.push('REQUIRE_VERIFICATION');
  }

  const matchingWeatherHour = !pilot || (environment &&
    Number.isFinite(Date.parse(environment.observedAt)) &&
    Math.abs(Date.parse(environment.observedAt) - Date.parse(assessmentTime)) < 60 * 60_000);
  if (!environment || environment.legalUsageStatus !== 'APPROVED' || !matchingWeatherHour) {
    reasons.push('WEATHER_EVIDENCE_UNKNOWN');
    dispositions.push('REQUIRE_VERIFICATION');
  } else {
    if (environment.severeWeather === true) {
      reasons.push('SEVERE_WEATHER');
      dispositions.push('HARD_EXCLUDE');
    }
    if ((environment.precipitation === 'rain' || environment.precipitation === 'snow' ||
      (environment.precipitationMillimetres ?? 0) > 0) && !shelterException) {
      reasons.push('RAIN_EXPOSED_OUTDOOR');
      dispositions.push('HARD_EXCLUDE');
    }
  }

  return {
    disposition: strongest(dispositions),
    reasons,
    exposure: 'EXPOSED_OUTDOOR',
    daylight,
    lightingException,
    shelterException,
  };
};
