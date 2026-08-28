export const BRAVE_WEB_SEARCH_ENDPOINT = 'https://api.search.brave.com/res/v1/web/search';
export const MAX_WEB_QUERY_CHARACTERS = 300;
export const MAX_WEB_QUERY_WORDS = 40;
export const DEFAULT_WEB_RESULT_COUNT = 8;
export const MAX_WEB_RESULT_COUNT = 10;
export const BRAVE_UPSTREAM_TIMEOUT_MS = 8_000;

export type BraveFreshnessRequirement = 'LIVE' | 'CURRENT_DAY' | 'RECENT' | 'STABLE';
export type BraveGeographyStrategy = 'PRIMARY' | 'WIDER_WITHIN_PRODUCT_CAP';
export type BraveFreshnessFilter = 'pd' | 'pw' | 'pm';

export interface BraveRequestTimeWindow {
  readonly startsAt: string;
  readonly endsAt: string;
  readonly timeZone: string;
  readonly dateKey: string;
  readonly label: string;
}

export interface BraveCoarseLocality {
  readonly localityLabel: string;
  readonly regionLabel?: string;
  readonly countryLabel?: string;
  readonly countryCode?: string;
}

export interface BraveWebSearchRequest {
  readonly query: string;
  readonly timeWindow: BraveRequestTimeWindow;
  readonly freshnessRequirement: BraveFreshnessRequirement;
  readonly geographyStrategy: BraveGeographyStrategy;
  readonly coarseLocality: BraveCoarseLocality;
  readonly countryCode?: string;
  readonly searchLanguage?: string;
  readonly maxResults: number;
}

export type BraveRequestValidationResult =
  | { readonly ok: true; readonly value: BraveWebSearchRequest; readonly queryWasTrimmed: boolean }
  | { readonly ok: false; readonly code: 'INVALID_REQUEST' | 'LOCALITY_UNAVAILABLE'; readonly message: string };

export interface NormalizedBraveLead {
  readonly kind: 'DISCOVERY_LEAD';
  readonly title: string;
  readonly url: string;
  readonly snippet: string;
  readonly publishedAt?: string;
  readonly sourceDomain: string;
  readonly retrievedAt: string;
}

export type BraveProviderErrorCode =
  | 'PROVIDER_RATE_LIMITED'
  | 'PROVIDER_TIMEOUT'
  | 'PROVIDER_ERROR';

export type BraveExecutionResult =
  | {
      readonly ok: true;
      readonly leads: readonly NormalizedBraveLead[];
      readonly diagnostics: {
        readonly rawResultCount: number;
        readonly acceptedResultCount: number;
        readonly rejectedUnsafeUrlCount: number;
        readonly freshnessFilter?: BraveFreshnessFilter;
        readonly countryCodePresent: boolean;
        readonly marketCountryUnavailable: boolean;
      };
    }
  | {
      readonly ok: false;
      readonly code: BraveProviderErrorCode;
      readonly message: string;
      readonly status: 429 | 502 | 504;
    };

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const hasOnlyKeys = (value: Record<string, unknown>, allowed: readonly string[]): boolean =>
  Object.keys(value).every((key) => allowed.includes(key));

const boundedText = (value: unknown, maximum: number): string | undefined => {
  if (typeof value !== 'string') return undefined;
  const normalized = value.replace(/\s+/g, ' ').trim();
  return normalized && normalized.length <= maximum ? normalized : undefined;
};

export const capWebSearchQuery = (value: string): string => {
  const words = value.replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  return words.slice(0, MAX_WEB_QUERY_WORDS).join(' ').slice(0, MAX_WEB_QUERY_CHARACTERS).trim();
};

export const mapFreshnessRequirementToBrave = (
  freshness: BraveFreshnessRequirement,
): BraveFreshnessFilter | undefined => {
  if (freshness === 'LIVE' || freshness === 'CURRENT_DAY') return 'pd';
  if (freshness === 'RECENT') return 'pw';
  if (freshness === 'STABLE') return 'pm';
  return undefined;
};

const validatedTimeWindow = (value: unknown): BraveRequestTimeWindow | undefined => {
  if (!isRecord(value) || !hasOnlyKeys(value, ['startsAt', 'endsAt', 'timeZone', 'dateKey', 'label'])) return undefined;
  const startsAt = boundedText(value.startsAt, 40);
  const endsAt = boundedText(value.endsAt, 40);
  const timeZone = boundedText(value.timeZone, 80);
  const dateKey = boundedText(value.dateKey, 16);
  const label = boundedText(value.label, 120);
  if (!startsAt || !endsAt || !timeZone || !dateKey || !label) return undefined;
  if (!Number.isFinite(Date.parse(startsAt)) || !Number.isFinite(Date.parse(endsAt)) || Date.parse(startsAt) > Date.parse(endsAt)) {
    return undefined;
  }
  try {
    new Intl.DateTimeFormat('en', { timeZone }).format();
  } catch {
    return undefined;
  }
  return { startsAt, endsAt, timeZone, dateKey, label };
};

const normalizedCountryCode = (value: unknown): string | undefined => {
  if (typeof value !== 'string') return undefined;
  const normalized = value.trim().toUpperCase();
  return /^[A-Z]{2}$/.test(normalized) ? normalized : undefined;
};

const validatedCoarseLocality = (value: unknown): BraveCoarseLocality | undefined => {
  if (!isRecord(value) || !hasOnlyKeys(value, ['localityLabel', 'regionLabel', 'countryLabel', 'countryCode'])) return undefined;
  const localityLabel = boundedText(value.localityLabel, 80);
  if (!localityLabel || /^current location$/i.test(localityLabel)) return undefined;
  const regionLabel = value.regionLabel === undefined ? undefined : boundedText(value.regionLabel, 80);
  const countryLabel = value.countryLabel === undefined ? undefined : boundedText(value.countryLabel, 80);
  const countryCode = value.countryCode === undefined ? undefined : normalizedCountryCode(value.countryCode);
  if ((value.regionLabel !== undefined && !regionLabel) ||
    (value.countryLabel !== undefined && !countryLabel) ||
    (value.countryCode !== undefined && !countryCode)) return undefined;
  return {
    localityLabel,
    ...(regionLabel ? { regionLabel } : {}),
    ...(countryLabel ? { countryLabel } : {}),
    ...(countryCode ? { countryCode } : {}),
  };
};

export const validateBraveWebSearchRequest = (input: unknown): BraveRequestValidationResult => {
  if (!isRecord(input) || !hasOnlyKeys(input, [
    'query',
    'timeWindow',
    'freshnessRequirement',
    'geographyStrategy',
    'coarseLocality',
    'countryCode',
    'searchLanguage',
    'maxResults',
  ])) return { ok: false, code: 'INVALID_REQUEST', message: 'The web search request is invalid.' };

  if (!isRecord(input.coarseLocality) || /^current location$/i.test(String(input.coarseLocality.localityLabel ?? '').trim())) {
    return { ok: false, code: 'LOCALITY_UNAVAILABLE', message: 'A verified coarse locality is required.' };
  }
  const coarseLocality = validatedCoarseLocality(input.coarseLocality);
  if (!coarseLocality) return { ok: false, code: 'INVALID_REQUEST', message: 'The coarse locality is invalid.' };
  const rawQuery = boundedText(input.query, 4_000);
  const timeWindow = validatedTimeWindow(input.timeWindow);
  const freshnessRequirement = input.freshnessRequirement;
  const geographyStrategy = input.geographyStrategy;
  const maxResults = input.maxResults === undefined ? DEFAULT_WEB_RESULT_COUNT : input.maxResults;
  const explicitCountry = input.countryCode === undefined ? undefined : normalizedCountryCode(input.countryCode);
  const searchLanguage = input.searchLanguage === undefined
    ? undefined
    : typeof input.searchLanguage === 'string' && /^[a-z]{2}$/.test(input.searchLanguage.trim().toLowerCase())
      ? input.searchLanguage.trim().toLowerCase()
      : undefined;
  if (!rawQuery || !timeWindow ||
    !(['LIVE', 'CURRENT_DAY', 'RECENT', 'STABLE'] as const).includes(freshnessRequirement as BraveFreshnessRequirement) ||
    !(['PRIMARY', 'WIDER_WITHIN_PRODUCT_CAP'] as const).includes(geographyStrategy as BraveGeographyStrategy) ||
    !Number.isInteger(maxResults) || Number(maxResults) < 1 || Number(maxResults) > MAX_WEB_RESULT_COUNT ||
    (input.countryCode !== undefined && !explicitCountry) ||
    (input.searchLanguage !== undefined && !searchLanguage) ||
    (explicitCountry && coarseLocality.countryCode && explicitCountry !== coarseLocality.countryCode)) {
    return { ok: false, code: 'INVALID_REQUEST', message: 'The web search request is invalid.' };
  }

  const query = capWebSearchQuery(rawQuery);
  if (!query) return { ok: false, code: 'INVALID_REQUEST', message: 'A search query is required.' };
  return {
    ok: true,
    value: {
      query,
      timeWindow,
      freshnessRequirement: freshnessRequirement as BraveFreshnessRequirement,
      geographyStrategy: geographyStrategy as BraveGeographyStrategy,
      coarseLocality,
      ...(explicitCountry || coarseLocality.countryCode
        ? { countryCode: explicitCountry ?? coarseLocality.countryCode }
        : {}),
      ...(searchLanguage ? { searchLanguage } : {}),
      maxResults: Number(maxResults),
    },
    queryWasTrimmed: query !== rawQuery,
  };
};

const replaceLiteralCurrentLocation = (query: string, locality: string): string =>
  query.replace(/\bcurrent location\b/gi, locality);

export const buildBraveProviderQuery = (request: BraveWebSearchRequest): string => {
  const primaryLocality = request.coarseLocality.localityLabel;
  const selectedLocality = request.geographyStrategy === 'WIDER_WITHIN_PRODUCT_CAP'
    ? request.coarseLocality.regionLabel ?? primaryLocality
    : primaryLocality;
  const grounding = [selectedLocality, request.coarseLocality.countryLabel]
    .filter((part, index, parts): part is string => Boolean(part) && parts.indexOf(part) === index)
    .join(', ');
  let query = replaceLiteralCurrentLocation(request.query, grounding);
  if (request.geographyStrategy === 'WIDER_WITHIN_PRODUCT_CAP' && request.coarseLocality.regionLabel) {
    query = query.replace(new RegExp(primaryLocality.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), selectedLocality);
  }
  if (!query.toLocaleLowerCase().includes(selectedLocality.toLocaleLowerCase())) {
    query = `${grounding} ${query}`;
  } else if (request.coarseLocality.countryLabel &&
    !query.toLocaleLowerCase().includes(request.coarseLocality.countryLabel.toLocaleLowerCase())) {
    query = `${query} ${request.coarseLocality.countryLabel}`;
  }
  return capWebSearchQuery(query);
};

export const buildBraveSearchUrl = (request: BraveWebSearchRequest): string => {
  const parameters = new URLSearchParams({
    q: buildBraveProviderQuery(request),
    count: String(Math.min(request.maxResults, MAX_WEB_RESULT_COUNT)),
    result_filter: 'web',
    safesearch: 'strict',
    spellcheck: 'true',
  });
  const freshness = mapFreshnessRequirementToBrave(request.freshnessRequirement);
  if (freshness) parameters.set('freshness', freshness);
  if (request.countryCode) parameters.set('country', request.countryCode);
  if (request.searchLanguage) parameters.set('search_lang', request.searchLanguage);
  return `${BRAVE_WEB_SEARCH_ENDPOINT}?${parameters.toString()}`;
};

const isPrivateIpv4 = (hostname: string): boolean => {
  const parts = hostname.split('.');
  if (parts.length !== 4 || parts.some((part) => !/^\d{1,3}$/.test(part) || Number(part) > 255)) return false;
  const [first = 0, second = 0] = parts.map(Number);
  return first === 0 || first === 10 || first === 127 ||
    (first === 100 && second >= 64 && second <= 127) ||
    (first === 169 && second === 254) ||
    (first === 172 && second >= 16 && second <= 31) ||
    (first === 192 && second === 168) || first >= 224;
};

const isPrivateHostname = (hostname: string): boolean => {
  const normalized = hostname.toLocaleLowerCase().replace(/^\[|\]$/g, '').replace(/\.+$/, '');
  if (!normalized || normalized === 'localhost' || normalized.endsWith('.localhost') ||
    normalized.endsWith('.local') || normalized.endsWith('.internal') || isPrivateIpv4(normalized)) return true;
  if (normalized.includes(':')) {
    return normalized === '::' || normalized === '::1' || normalized.startsWith('::ffff:') || normalized.startsWith('fc') ||
      normalized.startsWith('fd') || normalized.startsWith('fe8') || normalized.startsWith('fe9') ||
      normalized.startsWith('fea') || normalized.startsWith('feb');
  }
  return !normalized.includes('.');
};

export const parseSafeWebResultUrl = (value: unknown): URL | undefined => {
  if (typeof value !== 'string') return undefined;
  try {
    const parsed = new URL(value);
    if ((parsed.protocol !== 'https:' && parsed.protocol !== 'http:') || parsed.username || parsed.password ||
      isPrivateHostname(parsed.hostname)) return undefined;
    return parsed;
  } catch {
    return undefined;
  }
};

const plainText = (value: unknown, maximum: number): string => {
  if (typeof value !== 'string') return '';
  return value
    .replace(/<[^>]*>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maximum)
    .trim();
};

const genuinePublishedAt = (result: Record<string, unknown>): string | undefined => {
  if (typeof result.page_age !== 'string') return undefined;
  const timestamp = Date.parse(result.page_age);
  return Number.isFinite(timestamp) ? new Date(timestamp).toISOString() : undefined;
};

export const normalizeBraveWebResults = (
  payload: unknown,
  retrievedAt: string,
  maximumResults: number,
): { leads: NormalizedBraveLead[]; rawResultCount: number; rejectedUnsafeUrlCount: number } => {
  const results = isRecord(payload) && isRecord(payload.web) && Array.isArray(payload.web.results)
    ? payload.web.results
    : [];
  let rejectedUnsafeUrlCount = 0;
  const leads: (NormalizedBraveLead & { readonly secure: boolean; readonly providerOrder: number })[] = [];
  results.forEach((raw, providerOrder) => {
    if (!isRecord(raw)) return;
    const url = parseSafeWebResultUrl(raw.url);
    if (!url) {
      rejectedUnsafeUrlCount += 1;
      return;
    }
    const title = plainText(raw.title, 200);
    if (!title) return;
    const publishedAt = genuinePublishedAt(raw);
    leads.push({
      kind: 'DISCOVERY_LEAD',
      title,
      url: url.toString(),
      snippet: plainText(raw.description, 500),
      ...(publishedAt ? { publishedAt } : {}),
      sourceDomain: url.hostname.replace(/^www\./i, '').toLocaleLowerCase(),
      retrievedAt,
      secure: url.protocol === 'https:',
      providerOrder,
    });
  });
  leads.sort((left, right) => Number(right.secure) - Number(left.secure) || left.providerOrder - right.providerOrder);
  return {
    leads: leads.slice(0, Math.min(maximumResults, MAX_WEB_RESULT_COUNT)).map(({ secure: _secure, providerOrder: _order, ...lead }) => lead),
    rawResultCount: results.length,
    rejectedUnsafeUrlCount,
  };
};

const providerFailure = (
  code: BraveProviderErrorCode,
  message: string,
  status: 429 | 502 | 504,
): BraveExecutionResult => ({ ok: false, code, message, status });

export const executeBraveWebSearch = async (
  request: BraveWebSearchRequest,
  apiKey: string,
  dependencies: {
    readonly fetcher?: typeof fetch;
    readonly now?: () => Date;
    readonly timeoutMs?: number;
  } = {},
): Promise<BraveExecutionResult> => {
  const fetcher = dependencies.fetcher ?? fetch;
  const now = dependencies.now ?? (() => new Date());
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), Math.min(dependencies.timeoutMs ?? BRAVE_UPSTREAM_TIMEOUT_MS, BRAVE_UPSTREAM_TIMEOUT_MS));
  try {
    const response = await fetcher(buildBraveSearchUrl(request), {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        'X-Subscription-Token': apiKey,
      },
      signal: controller.signal,
    });
    if (response.status === 429) return providerFailure('PROVIDER_RATE_LIMITED', 'Web discovery is busy. Try again shortly.', 429);
    if (!response.ok) return providerFailure('PROVIDER_ERROR', 'Web discovery is unavailable.', 502);
    let payload: unknown;
    try {
      payload = await response.json();
    } catch {
      return providerFailure('PROVIDER_ERROR', 'Web discovery is unavailable.', 502);
    }
    const normalized = normalizeBraveWebResults(payload, now().toISOString(), request.maxResults);
    return {
      ok: true,
      leads: normalized.leads,
      diagnostics: {
        rawResultCount: normalized.rawResultCount,
        acceptedResultCount: normalized.leads.length,
        rejectedUnsafeUrlCount: normalized.rejectedUnsafeUrlCount,
        ...(mapFreshnessRequirementToBrave(request.freshnessRequirement)
          ? { freshnessFilter: mapFreshnessRequirementToBrave(request.freshnessRequirement) }
          : {}),
        countryCodePresent: Boolean(request.countryCode),
        marketCountryUnavailable: !request.countryCode,
      },
    };
  } catch (error) {
    if (isRecord(error) && error.name === 'AbortError') {
      return providerFailure('PROVIDER_TIMEOUT', 'Web discovery timed out.', 504);
    }
    return providerFailure('PROVIDER_ERROR', 'Web discovery is unavailable.', 502);
  } finally {
    clearTimeout(timeout);
  }
};
