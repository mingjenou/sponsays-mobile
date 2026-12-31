import type { NormalizedBraveLead } from './braveWebSearch.ts';

export const WEB_SOURCE_INSPECTION_MODE = 'STRUCTURED_EVENT_EVIDENCE';
export const MAX_WEB_SOURCE_INSPECTIONS_PER_SEARCH = 3;
export const WEB_SOURCE_TIMEOUT_MS = 6_000;
export const MAX_WEB_SOURCE_RESPONSE_BYTES = 512 * 1024;
export const MAX_WEB_SOURCE_REDIRECTS = 3;
export const MAX_JSON_LD_BLOCKS = 12;
export const MAX_JSON_LD_BLOCK_BYTES = 128 * 1024;
export const MAX_JSON_LD_TOTAL_BYTES = 256 * 1024;
export const MAX_STRUCTURED_EVENTS_PER_SOURCE = 12;

export type WebSourceInspectionStatus =
  | 'INSPECTED'
  | 'NO_STRUCTURED_EVENT'
  | 'INSPECTION_UNAVAILABLE'
  | 'UNSAFE_TARGET'
  | 'TOO_MANY_REDIRECTS'
  | 'TIMEOUT'
  | 'NON_HTML'
  | 'RESPONSE_TOO_LARGE';

export interface SanitizedStructuredEvent {
  readonly '@context'?: 'https://schema.org';
  readonly '@type': 'Event';
  readonly '@id'?: string;
  readonly name?: string;
  /** Editorial copy only; never an opening, timing, availability or safety fact. */
  readonly description?: string;
  readonly startDate?: string;
  readonly endDate?: string;
  readonly eventStatus?: string;
  readonly datePublished?: string;
  readonly dateModified?: string;
  readonly location?: {
    readonly '@type'?: 'Place';
    readonly name?: string;
    readonly address?: string | {
      readonly streetAddress?: string;
      readonly addressLocality?: string;
      readonly addressCountry?: string;
    };
    readonly geo?: {
      readonly latitude?: number;
      readonly longitude?: number;
    };
  };
  readonly offers?: {
    readonly price?: number;
    readonly priceCurrency?: string;
    readonly availability?: string;
    readonly url?: string;
  };
}

export interface WebSourceInspection {
  readonly sourceDomain: string;
  readonly sourceUrl: string;
  readonly status: WebSourceInspectionStatus;
  readonly retrievedAt: string;
  readonly latencyMs: number;
  readonly structuredEvents: readonly SanitizedStructuredEvent[];
  readonly diagnostics: {
    readonly jsonLdBlockCount: number;
    readonly parseFailureCount: number;
    readonly redirectCount: number;
    readonly bytesRead: number;
  };
}

export interface WebSourceInspectionBatch {
  readonly inspections: readonly WebSourceInspection[];
  readonly diagnostics: {
    readonly attemptedCount: number;
    readonly successCount: number;
    readonly structuredEventCount: number;
    readonly parseFailureCount: number;
    readonly latencyMs: number;
  };
}

export type InspectionDnsResolver = (hostname: string) => Promise<readonly string[] | undefined>;

interface InspectionDependencies {
  readonly fetcher?: typeof fetch;
  readonly resolveDns?: InspectionDnsResolver;
  readonly now?: () => Date;
  readonly timeoutMs?: number;
  readonly allowUrl?: (url: URL) => boolean;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const boundedText = (value: unknown, maximum: number): string | undefined => {
  if (typeof value !== 'string') return undefined;
  const normalized = value.replace(/\s+/g, ' ').trim();
  return normalized ? normalized.slice(0, maximum) : undefined;
};

const finiteNumber = (value: unknown): number | undefined => {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() && Number.isFinite(Number(value))) return Number(value);
  return undefined;
};

const isUnsafeIpv4 = (hostname: string): boolean => {
  const parts = hostname.split('.');
  if (parts.length !== 4 || parts.some((part) => !/^\d{1,3}$/.test(part) || Number(part) > 255)) return false;
  const [first = 0, second = 0] = parts.map(Number);
  return first === 0 || first === 10 || first === 127 ||
    (first === 100 && second >= 64 && second <= 127) ||
    (first === 169 && second === 254) ||
    (first === 172 && second >= 16 && second <= 31) ||
    (first === 192 && second === 0) ||
    (first === 192 && second === 168) ||
    (first === 198 && (second === 18 || second === 19)) ||
    (first === 198 && second === 51 && Number(parts[2]) === 100) ||
    (first === 203 && second === 0 && Number(parts[2]) === 113) ||
    first >= 224;
};

const isUnsafeIpv6 = (hostname: string): boolean => {
  const normalized = hostname.toLocaleLowerCase().replace(/^\[|\]$/g, '');
  if (!normalized.includes(':')) return false;
  return normalized === '::' || normalized === '::1' || normalized.startsWith('::ffff:') ||
    /^(fc|fd)/.test(normalized) || /^fe[89ab]/.test(normalized) || /^ff/.test(normalized) ||
    normalized.startsWith('2001:db8:');
};

export const isUnsafeInspectionHostname = (hostname: string): boolean => {
  const normalized = hostname.toLocaleLowerCase().replace(/^\[|\]$/g, '').replace(/\.+$/, '');
  if (!normalized || normalized === 'localhost' || normalized.endsWith('.localhost') ||
    normalized.endsWith('.local') || normalized.endsWith('.internal') ||
    normalized.endsWith('.lan') || normalized === 'metadata.google.internal' ||
    isUnsafeIpv4(normalized) || isUnsafeIpv6(normalized)) return true;
  return !normalized.includes('.') && !normalized.includes(':');
};

export const parseInspectableSourceUrl = (value: unknown): URL | undefined => {
  if (typeof value !== 'string') return undefined;
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password ||
      (url.port && url.port !== '443') || isUnsafeInspectionHostname(url.hostname)) return undefined;
    return url;
  } catch {
    return undefined;
  }
};

const defaultDnsResolver: InspectionDnsResolver = async (hostname) => {
  const runtime = globalThis as typeof globalThis & {
    readonly Deno?: {
      resolveDns(hostname: string, recordType: 'A' | 'AAAA'): Promise<string[]>;
    };
  };
  if (typeof runtime.Deno?.resolveDns !== 'function') return undefined;
  const addresses: string[] = [];
  for (const type of ['A', 'AAAA'] as const) {
    try {
      addresses.push(...await runtime.Deno.resolveDns(hostname, type));
    } catch {
      // A public host may legitimately have only one address family.
    }
  }
  return addresses;
};

const targetIsPublic = async (url: URL, resolver: InspectionDnsResolver): Promise<boolean> => {
  if (isUnsafeInspectionHostname(url.hostname)) return false;
  const addresses = await resolver(url.hostname);
  if (addresses === undefined) return true;
  return addresses.length > 0 && addresses.every((address) =>
    !isUnsafeIpv4(address) && !isUnsafeIpv6(address));
};

const safeFactUrl = (value: unknown): string | undefined => {
  const parsed = parseInspectableSourceUrl(value);
  return parsed?.toString().slice(0, 2_048);
};

const sanitizedAddress = (
  value: unknown,
): NonNullable<SanitizedStructuredEvent['location']>['address'] | undefined => {
  const direct = boundedText(value, 400);
  if (direct) return direct;
  if (!isRecord(value)) return undefined;
  const streetAddress = boundedText(value.streetAddress, 200);
  const addressLocality = boundedText(value.addressLocality, 120);
  const addressCountry = boundedText(value.addressCountry, 80);
  if (!streetAddress && !addressLocality && !addressCountry) return undefined;
  return {
    ...(streetAddress ? { streetAddress } : {}),
    ...(addressLocality ? { addressLocality } : {}),
    ...(addressCountry ? { addressCountry } : {}),
  };
};

const sanitizeEventNode = (node: Record<string, unknown>): SanitizedStructuredEvent => {
  const location = isRecord(node.location) ? node.location : undefined;
  const geo = location && isRecord(location.geo) ? location.geo : undefined;
  const offersValue = Array.isArray(node.offers) ? node.offers[0] : node.offers;
  const offers = isRecord(offersValue) ? offersValue : undefined;
  const latitude = finiteNumber(geo?.latitude);
  const longitude = finiteNumber(geo?.longitude);
  const price = finiteNumber(offers?.price);
  const address = sanitizedAddress(location?.address);
  const locationName = boundedText(location?.name, 200);
  const bookingUrl = safeFactUrl(offers?.url);
  const availability = !Array.isArray(node.offers) || node.offers.length === 1
    ? boundedText(offers?.availability, 120) : undefined;
  return {
    '@context': 'https://schema.org',
    '@type': 'Event',
    ...(boundedText(node['@id'], 500) ? { '@id': boundedText(node['@id'], 500) } : {}),
    ...(boundedText(node.name, 200) ? { name: boundedText(node.name, 200) } : {}),
    ...(boundedText(node.description, 500) ? { description: boundedText(node.description, 500) } : {}),
    ...(boundedText(node.startDate, 80) ? { startDate: boundedText(node.startDate, 80) } : {}),
    ...(boundedText(node.endDate, 80) ? { endDate: boundedText(node.endDate, 80) } : {}),
    ...(boundedText(node.eventStatus, 200) ? { eventStatus: boundedText(node.eventStatus, 200) } : {}),
    ...(boundedText(node.datePublished, 80) ? { datePublished: boundedText(node.datePublished, 80) } : {}),
    ...(boundedText(node.dateModified, 80) ? { dateModified: boundedText(node.dateModified, 80) } : {}),
    ...(location && (locationName || address || latitude !== undefined || longitude !== undefined) ? {
      location: {
        '@type': 'Place',
        ...(locationName ? { name: locationName } : {}),
        ...(address ? { address } : {}),
        ...(latitude !== undefined || longitude !== undefined ? {
          geo: {
            ...(latitude !== undefined ? { latitude } : {}),
            ...(longitude !== undefined ? { longitude } : {}),
          },
        } : {}),
      },
    } : {}),
    ...(offers && (price !== undefined || boundedText(offers.priceCurrency, 12) || bookingUrl || availability) ? {
      offers: {
        ...(price !== undefined ? { price } : {}),
        ...(boundedText(offers.priceCurrency, 12) ? { priceCurrency: boundedText(offers.priceCurrency, 12) } : {}),
        ...(bookingUrl ? { url: bookingUrl } : {}),
      ...(availability ? { availability } : {}),
      },
    } : {}),
  };
};

const isEventNode = (value: Record<string, unknown>): boolean => {
  const type = value['@type'];
  return (Array.isArray(type) ? type : [type]).some((entry) => entry === 'Event' || entry === 'https://schema.org/Event');
};

const collectEventNodes = (value: unknown, depth = 0): Record<string, unknown>[] => {
  if (depth > 4) return [];
  if (Array.isArray(value)) return value.flatMap((entry) => collectEventNodes(entry, depth + 1));
  if (!isRecord(value)) return [];
  const events = isEventNode(value) ? [value] : [];
  return Array.isArray(value['@graph'])
    ? [...events, ...collectEventNodes(value['@graph'], depth + 1)]
    : events;
};

const jsonLdScriptPattern = /<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi;
const jsonLdTypePattern = /\btype\s*=\s*(?:["']application\/ld\+json["']|application\/ld\+json)(?:\s|>|$)/i;

export const extractStructuredEventsFromHtml = (html: string): {
  readonly structuredEvents: readonly SanitizedStructuredEvent[];
  readonly jsonLdBlockCount: number;
  readonly parseFailureCount: number;
} => {
  const encoder = new TextEncoder();
  const events: SanitizedStructuredEvent[] = [];
  let jsonLdBlockCount = 0;
  let parseFailureCount = 0;
  let totalBytes = 0;
  for (const match of html.matchAll(jsonLdScriptPattern)) {
    if (!jsonLdTypePattern.test(match[1] ?? '') || jsonLdBlockCount >= MAX_JSON_LD_BLOCKS) continue;
    jsonLdBlockCount += 1;
    const block = (match[2] ?? '').replace(/^\uFEFF/, '').trim();
    const bytes = encoder.encode(block).byteLength;
    if (!block || bytes > MAX_JSON_LD_BLOCK_BYTES || totalBytes + bytes > MAX_JSON_LD_TOTAL_BYTES) {
      parseFailureCount += 1;
      continue;
    }
    totalBytes += bytes;
    try {
      const parsed: unknown = JSON.parse(block);
      for (const node of collectEventNodes(parsed)) {
        if (events.length >= MAX_STRUCTURED_EVENTS_PER_SOURCE) break;
        events.push(sanitizeEventNode(node));
      }
    } catch {
      parseFailureCount += 1;
    }
  }
  return { structuredEvents: events, jsonLdBlockCount, parseFailureCount };
};

const readBoundedHtml = async (response: Response): Promise<
  | { readonly ok: true; readonly html: string; readonly bytesRead: number }
  | { readonly ok: false; readonly bytesRead: number }
> => {
  const declared = Number(response.headers.get('content-length'));
  if (Number.isFinite(declared) && declared > MAX_WEB_SOURCE_RESPONSE_BYTES) return { ok: false, bytesRead: 0 };
  if (!response.body) return { ok: true, html: '', bytesRead: 0 };
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let bytesRead = 0;
  let html = '';
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    bytesRead += value.byteLength;
    if (bytesRead > MAX_WEB_SOURCE_RESPONSE_BYTES) {
      await reader.cancel();
      return { ok: false, bytesRead };
    }
    html += decoder.decode(value, { stream: true });
  }
  html += decoder.decode();
  return { ok: true, html, bytesRead };
};

const emptyInspection = (
  sourceUrl: URL,
  status: WebSourceInspectionStatus,
  retrievedAt: string,
  latencyMs: number,
  diagnostics: Partial<WebSourceInspection['diagnostics']> = {},
): WebSourceInspection => ({
  sourceDomain: sourceUrl.hostname.replace(/^www\./i, '').toLocaleLowerCase(),
  sourceUrl: sourceUrl.toString(),
  status,
  retrievedAt,
  latencyMs,
  structuredEvents: [],
  diagnostics: {
    jsonLdBlockCount: diagnostics.jsonLdBlockCount ?? 0,
    parseFailureCount: diagnostics.parseFailureCount ?? 0,
    redirectCount: diagnostics.redirectCount ?? 0,
    bytesRead: diagnostics.bytesRead ?? 0,
  },
});

export const inspectWebSource = async (
  source: URL,
  dependencies: InspectionDependencies = {},
): Promise<WebSourceInspection> => {
  const fetcher = dependencies.fetcher ?? fetch;
  const resolveDns = dependencies.resolveDns ?? defaultDnsResolver;
  const now = dependencies.now ?? (() => new Date());
  const startedAt = now().getTime();
  const retrievedAt = now().toISOString();
  const controller = new AbortController();
  const timeoutMs = Math.min(Math.max(1, dependencies.timeoutMs ?? WEB_SOURCE_TIMEOUT_MS), WEB_SOURCE_TIMEOUT_MS);
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  let current = source;
  let redirectCount = 0;
  try {
    while (true) {
      if (dependencies.allowUrl?.(current) === false || !await targetIsPublic(current, resolveDns)) {
        return emptyInspection(current, 'UNSAFE_TARGET', retrievedAt, now().getTime() - startedAt, { redirectCount });
      }
      const response = await fetcher(current, {
        method: 'GET',
        redirect: 'manual',
        headers: { Accept: 'text/html, application/xhtml+xml' },
        signal: controller.signal,
      });
      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get('location');
        if (!location || redirectCount >= MAX_WEB_SOURCE_REDIRECTS) {
          return emptyInspection(current, 'TOO_MANY_REDIRECTS', retrievedAt, now().getTime() - startedAt, { redirectCount });
        }
        const redirected = parseInspectableSourceUrl(new URL(location, current).toString());
        if (!redirected) {
          return emptyInspection(current, 'UNSAFE_TARGET', retrievedAt, now().getTime() - startedAt, { redirectCount });
        }
        current = redirected;
        redirectCount += 1;
        continue;
      }
      if (!response.ok) {
        return emptyInspection(current, 'INSPECTION_UNAVAILABLE', retrievedAt, now().getTime() - startedAt, { redirectCount });
      }
      const contentType = response.headers.get('content-type')?.split(';')[0]?.trim().toLocaleLowerCase();
      if (contentType !== 'text/html' && contentType !== 'application/xhtml+xml') {
        return emptyInspection(current, 'NON_HTML', retrievedAt, now().getTime() - startedAt, { redirectCount });
      }
      const bounded = await readBoundedHtml(response);
      if (!bounded.ok) {
        return emptyInspection(current, 'RESPONSE_TOO_LARGE', retrievedAt, now().getTime() - startedAt, {
          redirectCount,
          bytesRead: bounded.bytesRead,
        });
      }
      const extracted = extractStructuredEventsFromHtml(bounded.html);
      return {
        sourceDomain: current.hostname.replace(/^www\./i, '').toLocaleLowerCase(),
        sourceUrl: current.toString(),
        status: extracted.structuredEvents.length ? 'INSPECTED' : 'NO_STRUCTURED_EVENT',
        retrievedAt,
        latencyMs: now().getTime() - startedAt,
        structuredEvents: extracted.structuredEvents,
        diagnostics: {
          jsonLdBlockCount: extracted.jsonLdBlockCount,
          parseFailureCount: extracted.parseFailureCount,
          redirectCount,
          bytesRead: bounded.bytesRead,
        },
      };
    }
  } catch (error) {
    const status = isRecord(error) && error.name === 'AbortError' ? 'TIMEOUT' : 'INSPECTION_UNAVAILABLE';
    return emptyInspection(current, status, retrievedAt, now().getTime() - startedAt, { redirectCount });
  } finally {
    clearTimeout(timeout);
  }
};

export const inspectBraveWebLeads = async (
  leads: readonly NormalizedBraveLead[],
  dependencies: InspectionDependencies = {},
): Promise<WebSourceInspectionBatch> => {
  const now = dependencies.now ?? (() => new Date());
  const startedAt = now().getTime();
  const sourceMap = new Map<string, URL>();
  leads.forEach((lead) => {
    const url = parseInspectableSourceUrl(lead.url);
    if (url) sourceMap.set(url.toString(), url);
  });
  const sources = [...sourceMap.values()].slice(0, MAX_WEB_SOURCE_INSPECTIONS_PER_SEARCH);
  const inspections = await Promise.all(sources.map((source) => inspectWebSource(source, dependencies)));
  return {
    inspections,
    diagnostics: {
      attemptedCount: inspections.length,
      successCount: inspections.filter(({ status }) => status === 'INSPECTED' || status === 'NO_STRUCTURED_EVENT').length,
      structuredEventCount: inspections.reduce((count, item) => count + item.structuredEvents.length, 0),
      parseFailureCount: inspections.reduce((count, item) => count + item.diagnostics.parseFailureCount, 0),
      latencyMs: now().getTime() - startedAt,
    },
  };
};
