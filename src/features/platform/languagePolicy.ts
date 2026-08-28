declare const providerSearchLanguageBrand: unique symbol;

export type ProviderSearchLanguage = string & {
  readonly [providerSearchLanguageBrand]: 'ProviderSearchLanguage';
};

const PROVIDER_SEARCH_LANGUAGE_PATTERN = /^[a-z]{2}$/;

/** Accepts the deliberately bounded two-letter language tags supported by the current provider seam. */
export const toProviderSearchLanguage = (value: string): ProviderSearchLanguage | undefined => {
  const normalized = value.trim().toLowerCase();
  return PROVIDER_SEARCH_LANGUAGE_PATTERN.test(normalized)
    ? normalized as ProviderSearchLanguage
    : undefined;
};

export const GLOBAL_MVP_PROVIDER_SEARCH_LANGUAGE = toProviderSearchLanguage('en')!;
export const GLOBAL_MVP_USER_LANGUAGE = 'en' as const;

export interface ProviderSearchLanguagePolicy {
  readonly id: string;
  readonly primaryLanguage: ProviderSearchLanguage;
  readonly additionalLanguages: readonly ProviderSearchLanguage[];
  readonly multilingualFanOutEnabled: boolean;
}

export const GLOBAL_MVP_PROVIDER_LANGUAGE_POLICY: ProviderSearchLanguagePolicy = {
  id: 'GLOBAL_MVP_ENGLISH',
  primaryLanguage: GLOBAL_MVP_PROVIDER_SEARCH_LANGUAGE,
  additionalLanguages: [],
  multilingualFanOutEnabled: false,
};

export interface SearchClassifierLanguagePolicy {
  readonly id: string;
  readonly intentClassifierLanguage: string;
  readonly temporalExpressionLanguage: string;
  readonly queryExpansionLanguage: string;
}

export const GLOBAL_MVP_CLASSIFIER_LANGUAGE_POLICY: SearchClassifierLanguagePolicy = {
  id: 'DETERMINISTIC_ENGLISH_MVP',
  intentClassifierLanguage: GLOBAL_MVP_USER_LANGUAGE,
  temporalExpressionLanguage: GLOBAL_MVP_USER_LANGUAGE,
  queryExpansionLanguage: GLOBAL_MVP_USER_LANGUAGE,
};

export const getProviderSearchLanguages = (
  policy: ProviderSearchLanguagePolicy = GLOBAL_MVP_PROVIDER_LANGUAGE_POLICY,
): readonly ProviderSearchLanguage[] => policy.multilingualFanOutEnabled
  ? [policy.primaryLanguage, ...policy.additionalLanguages]
  : [policy.primaryLanguage];
