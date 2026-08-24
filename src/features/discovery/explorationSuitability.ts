import { isEventCandidate, type DiscoveryCandidate, type PlaceCandidate } from '@/src/types/place';

export const TRANSPORT_INFRASTRUCTURE_PLACE_TYPES = new Set([
  'airport',
  'international_airport',
  'regional_airport',
  'airstrip',
  'bus_station',
  'train_station',
  'transit_station',
  'transit_depot',
  'subway_station',
  'light_rail_station',
  'taxi_stand',
  'ferry_terminal',
  'parking',
  'parking_garage',
  'parking_lot',
  'park_and_ride',
  'rest_stop',
]);

export const NON_EXPERIENTIAL_PLACE_TYPES = new Set([
  'supermarket',
  'grocery_store',
  'convenience_store',
  'pharmacy',
  'drugstore',
  'hardware_store',
  'gas_station',
  'car_repair',
  'car_wash',
  'car_dealer',
  'auto_parts_store',
  'parking',
  'bank',
  'atm',
  'post_office',
  'storage',
  'laundry',
  'dry_cleaning',
  'accounting',
  'insurance_agency',
  'lawyer',
  'real_estate_agency',
  'corporate_office',
  'government_office',
  'courier_service',
  'moving_company',
  'locksmith',
  'plumber',
  'electrician',
  'general_contractor',
  'doctor',
  'dentist',
  'dental_clinic',
  'medical_clinic',
  'medical_lab',
  'hospital',
  'veterinary_care',
  'funeral_home',
  ...TRANSPORT_INFRASTRUCTURE_PLACE_TYPES,
]);

const normalizeType = (value: string): string => value
  .trim()
  .toLocaleLowerCase()
  .replace(/[^a-z0-9]+/g, '_')
  .replace(/^_+|_+$/g, '');

export const getVerifiedProviderPlaceTypes = (
  candidate: Pick<PlaceCandidate, 'primaryType' | 'types'>,
): Set<string> => new Set([
  candidate.primaryType,
  ...(candidate.types ?? []),
].filter((value): value is string => Boolean(value?.trim())).map(normalizeType));

export const isNonExperientialPlace = (
  candidate: Pick<PlaceCandidate, 'primaryType' | 'types'>,
): boolean => [...getVerifiedProviderPlaceTypes(candidate)]
  .some((type) => NON_EXPERIENTIAL_PLACE_TYPES.has(type));

export const isTransportInfrastructure = (
  candidate: Pick<PlaceCandidate, 'primaryType' | 'types'>,
): boolean => [...getVerifiedProviderPlaceTypes(candidate)]
  .some((type) => TRANSPORT_INFRASTRUCTURE_PLACE_TYPES.has(type));

const EXPLICIT_UTILITY_INTENTS: readonly { patterns: RegExp; types: readonly string[] }[] = [
  { patterns: /\b(supermarket|grocery|groceries)\b/, types: ['supermarket', 'grocery_store'] },
  { patterns: /\b(convenience store)\b/, types: ['convenience_store'] },
  { patterns: /\b(petrol|gas station|fuel)\b/, types: ['gas_station'] },
  { patterns: /\b(pharmacy|chemist|drugstore)\b/, types: ['pharmacy', 'drugstore'] },
  { patterns: /\b(bank|atm)\b/, types: ['bank', 'atm'] },
  { patterns: /\b(post office)\b/, types: ['post_office'] },
  { patterns: /\b(airport|airstrip)\b/, types: ['airport', 'international_airport', 'regional_airport', 'airstrip'] },
  { patterns: /\b(train station|bus station|transit station|ferry terminal)\b/, types: ['train_station', 'bus_station', 'transit_station', 'ferry_terminal'] },
  { patterns: /\b(parking|car park)\b/, types: ['parking', 'parking_garage', 'parking_lot', 'park_and_ride'] },
  { patterns: /\b(hospital|medical clinic|doctor|dentist)\b/, types: ['hospital', 'medical_clinic', 'doctor', 'dentist', 'dental_clinic'] },
];

const hasExplicitUtilityIntent = (
  candidate: Pick<PlaceCandidate, 'primaryType' | 'types'>,
  query: string,
): boolean => {
  const types = getVerifiedProviderPlaceTypes(candidate);
  const normalizedQuery = query.trim().toLowerCase();
  return EXPLICIT_UTILITY_INTENTS.some(({ patterns, types: allowedTypes }) =>
    patterns.test(normalizedQuery) && allowedTypes.some((type) => types.has(type)));
};

export const isExplorationSuitable = (
  candidate: DiscoveryCandidate,
  query = '',
): boolean => isEventCandidate(candidate) || !isNonExperientialPlace(candidate) || hasExplicitUtilityIntent(candidate, query);
