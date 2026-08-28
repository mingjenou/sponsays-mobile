export type PlatformUnitSystem = 'METRIC' | 'IMPERIAL';

export interface PlatformPresentationPolicy {
  readonly id: 'GLOBAL_MVP_PRESENTATION_DEFAULT';
  readonly displayLocale: string;
  readonly unitSystem: PlatformUnitSystem;
}

/** Explicit, replaceable MVP presentation default. It is not a destination-market inference. */
export const GLOBAL_MVP_PRESENTATION_POLICY: PlatformPresentationPolicy = {
  id: 'GLOBAL_MVP_PRESENTATION_DEFAULT',
  displayLocale: 'en-AU',
  unitSystem: 'METRIC',
};

export const GLOBAL_MVP_DISPLAY_LOCALE = GLOBAL_MVP_PRESENTATION_POLICY.displayLocale;

export const formatPlatformDistance = (
  distanceKm: number,
  unitSystem: PlatformUnitSystem = GLOBAL_MVP_PRESENTATION_POLICY.unitSystem,
  locale = GLOBAL_MVP_DISPLAY_LOCALE,
): string => {
  const value = unitSystem === 'IMPERIAL' ? distanceKm * 0.621371 : distanceKm;
  const maximumFractionDigits = value < 10 ? 1 : 0;
  return `${new Intl.NumberFormat(locale, { maximumFractionDigits }).format(value)} ${unitSystem === 'IMPERIAL' ? 'mi' : 'km'}`;
};

export const normalizeCurrencyCode = (currencyCode?: string): string | undefined => {
  const normalized = currencyCode?.trim().toUpperCase();
  return normalized && /^[A-Z]{3}$/.test(normalized) ? normalized : undefined;
};

/** Missing or malformed provider currency remains unknown; no market currency is inferred. */
export const formatPlatformCurrency = (
  amount: number,
  currencyCode?: string,
  locale = GLOBAL_MVP_DISPLAY_LOCALE,
): string | undefined => {
  const currency = normalizeCurrencyCode(currencyCode);
  if (!currency || !Number.isFinite(amount)) return undefined;
  try {
    return new Intl.NumberFormat(locale, { style: 'currency', currency }).format(amount);
  } catch {
    return undefined;
  }
};
