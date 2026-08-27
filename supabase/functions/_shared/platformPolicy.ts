declare const providerSearchLanguageBrand: unique symbol;

export type ProviderSearchLanguage = string & {
  readonly [providerSearchLanguageBrand]: 'ProviderSearchLanguage';
};

const PROVIDER_SEARCH_LANGUAGE_PATTERN = /^[a-z]{2}$/;

/** Server-side bounded language seam. It is not populated from autocomplete request input. */
export const toProviderSearchLanguage = (value: string): ProviderSearchLanguage | undefined => {
  const normalized = value.trim().toLowerCase();
  return PROVIDER_SEARCH_LANGUAGE_PATTERN.test(normalized)
    ? normalized as ProviderSearchLanguage
    : undefined;
};

/** Explicit global MVP provider language. No multilingual fan-out. */
export const GLOBAL_MVP_PROVIDER_SEARCH_LANGUAGE = toProviderSearchLanguage('en')!;
