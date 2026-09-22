import type { BraveCoarseLocality, NormalizedBraveLead } from './braveWebSearch.ts';
import type { WebSourceInspection } from './webSourceInspection.ts';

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

export const isApprovedWebSourceDomain = (
  sourceDomain: string,
  sources: readonly ApprovedWebSource[],
): boolean => {
  const actual = normalizedDomain(sourceDomain);
  return sources.some(({ domain }) => {
    const approved = normalizedDomain(domain);
    return actual === approved || actual.endsWith(`.${approved}`);
  });
};

/** Unreviewed pages may supply leads, never editorial text returned to the client. */
export const retainApprovedEditorialDescriptions = (
  inspections: readonly WebSourceInspection[],
  sources: readonly ApprovedWebSource[],
): readonly WebSourceInspection[] => inspections.map((page) => ({
  ...page,
  structuredEvents: page.structuredEvents.map((event) => {
    if (isApprovedWebSourceDomain(page.sourceDomain, sources)) return event;
    const { description: _unapprovedEditorialCopy, ...facts } = event;
    return facts;
  }),
}));

export const filterApprovedWebLeads = (
  leads: readonly NormalizedBraveLead[],
  sources: readonly ApprovedWebSource[],
): readonly NormalizedBraveLead[] => leads.filter((lead) =>
  isApprovedWebSourceDomain(lead.sourceDomain, sources));

/** Search leads remain broad; only in-scope approved pages may be inspected. */
export const selectApprovedWebLeadsForInspection = (
  leads: readonly NormalizedBraveLead[],
  sources: readonly ApprovedWebSource[],
): readonly NormalizedBraveLead[] => {
  const firstBySource = new Map<string, NormalizedBraveLead>();
  const remainingApproved: NormalizedBraveLead[] = [];
  leads.forEach((lead) => {
    const source = sources.find((candidate) => isApprovedWebSourceDomain(lead.sourceDomain, [candidate]));
    if (!source) return;
    if (!firstBySource.has(source.id)) {
      firstBySource.set(source.id, lead);
    } else {
      remainingApproved.push(lead);
    }
  });
  return [...firstBySource.values(), ...remainingApproved];
};

export const appendApprovedSourceScope = (
  query: string,
  sources: readonly ApprovedWebSource[],
): string => {
  if (sources.length === 0) return query;
  const scope = sources.slice(0, 3).map(({ domain }) => `site:${domain}`).join(' OR ');
  return `(${scope}) ${query}`;
};
