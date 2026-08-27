import type { DiscoveryContext } from '@/src/features/discovery/context';
import { isValidIanaTimeZone } from '@/src/features/discovery/zonedWhen';
import {
  getProviderSearchLanguages,
  GLOBAL_MVP_USER_LANGUAGE,
  type ProviderSearchLanguagePolicy,
  GLOBAL_MVP_PROVIDER_LANGUAGE_POLICY,
} from './languagePolicy';
import {
  GLOBAL_MVP_PRESENTATION_POLICY,
  normalizeCurrencyCode,
  type PlatformUnitSystem,
} from './presentation';
import {
  createWeekConvention,
  GLOBAL_MVP_WEEK_CONVENTION,
  type WeekConvention,
} from './temporalPolicy';

export interface PlatformMarketContext {
  readonly countryCode?: string;
  readonly countryLabel?: string;
  readonly regionLabel?: string;
  readonly localityLabel?: string;
  readonly timeZone: string;
  readonly displayLocale: string;
  readonly userLanguage: string;
  readonly providerSearchLanguages: readonly string[];
  readonly destinationLanguages?: readonly string[];
  readonly unitSystem: PlatformUnitSystem;
  readonly currencyCode?: string;
  readonly weekConvention: WeekConvention;
}

export interface PlatformMarketContextOptions {
  readonly displayLocale?: string;
  readonly userLanguage?: string;
  readonly providerLanguagePolicy?: ProviderSearchLanguagePolicy;
  readonly destinationLanguages?: readonly string[];
  readonly unitSystem?: PlatformUnitSystem;
  readonly currencyCode?: string;
  readonly weekConvention?: WeekConvention;
}

/** Presentation/capability context derived from verified DiscoveryContext metadata; it owns no coordinates. */
export const derivePlatformMarketContext = (
  discoveryContext: DiscoveryContext,
  options: PlatformMarketContextOptions = {},
): PlatformMarketContext | undefined => {
  if (!isValidIanaTimeZone(discoveryContext.timeZone)) return undefined;
  const locality = discoveryContext.coarseLocality;
  const currencyCode = normalizeCurrencyCode(options.currencyCode);
  const weekConvention = options.weekConvention
    ? createWeekConvention(options.weekConvention.id, options.weekConvention.weekendDays)
    : GLOBAL_MVP_WEEK_CONVENTION;
  return {
    ...(locality?.countryCode ? { countryCode: locality.countryCode } : {}),
    ...(locality?.countryLabel ? { countryLabel: locality.countryLabel } : {}),
    ...(locality?.regionLabel ? { regionLabel: locality.regionLabel } : {}),
    ...(locality?.localityLabel ? { localityLabel: locality.localityLabel } : {}),
    timeZone: discoveryContext.timeZone,
    displayLocale: options.displayLocale ?? GLOBAL_MVP_PRESENTATION_POLICY.displayLocale,
    userLanguage: options.userLanguage ?? GLOBAL_MVP_USER_LANGUAGE,
    providerSearchLanguages: getProviderSearchLanguages(options.providerLanguagePolicy ?? GLOBAL_MVP_PROVIDER_LANGUAGE_POLICY),
    ...(options.destinationLanguages?.length ? { destinationLanguages: [...options.destinationLanguages] } : {}),
    unitSystem: options.unitSystem ?? GLOBAL_MVP_PRESENTATION_POLICY.unitSystem,
    ...(currencyCode ? { currencyCode } : {}),
    weekConvention,
  };
};
