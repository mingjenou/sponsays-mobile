import type { BraveCoarseLocality, NormalizedBraveLead } from './braveWebSearch.ts';

export interface ApprovedWebSource {
  readonly id: string;
  readonly domain: string;
  readonly countryCode: string;
  readonly regionLabel?: string;
  readonly localityLabel?: string;
}

/** Server-owned mirror of the client registry. Tests require exact id/domain parity. */
export const APPROVED_STRUCTURED_WEB_SOURCES: readonly ApprovedWebSource[] = [
  {
    id: 'city-of-adelaide-events',
    domain: 'cityofadelaide.com.au',
    countryCode: 'AU',
    localityLabel: 'Adelaide',
  },
  {
    id: 'south-australia-tourism',
    domain: 'southaustralia.com',
    countryCode: 'AU',
    regionLabel: 'South Australia',
  },
  {
    id: 'adelaide-festival-centre-events',
    domain: 'adelaidefestivalcentre.com.au',
    countryCode: 'AU',
    localityLabel: 'Adelaide',
  },
];

const same = (left: string | undefined, right: string | undefined): boolean =>
  Boolean(left && right && left.trim().toLocaleLowerCase() === right.trim().toLocaleLowerCase());

export const approvedWebSourcesForLocality = (
  locality: BraveCoarseLocality,
): readonly ApprovedWebSource[] => APPROVED_STRUCTURED_WEB_SOURCES.filter((source) =>
  same(source.countryCode, locality.countryCode) &&
  (!source.regionLabel || same(source.regionLabel, locality.regionLabel)) &&
  (!source.localityLabel || same(source.localityLabel, locality.localityLabel)));

const normalizedDomain = (value: string): string =>
  value.trim().toLocaleLowerCase().replace(/^www\./, '').replace(/\.+$/, '');

export const filterApprovedWebLeads = (
  leads: readonly NormalizedBraveLead[],
  sources: readonly ApprovedWebSource[],
): readonly NormalizedBraveLead[] => {
  const domains = sources.map(({ domain }) => normalizedDomain(domain));
  return leads.filter((lead) => {
    const actual = normalizedDomain(lead.sourceDomain);
    return domains.some((domain) => actual === domain || actual.endsWith(`.${domain}`));
  });
};

export const appendApprovedSourceScope = (
  query: string,
  sources: readonly ApprovedWebSource[],
): string => {
  if (sources.length === 0) return query;
  const scope = sources.slice(0, 3).map(({ domain }) => `site:${domain}`).join(' OR ');
  return `(${scope}) ${query}`;
};
