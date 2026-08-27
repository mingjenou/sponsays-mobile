export const GLOBAL_MVP_PROVIDER_SEARCH_LANGUAGE = 'en' as const;
export const GLOBAL_MVP_USER_LANGUAGE = 'en' as const;

export interface ProviderSearchLanguagePolicy {
  readonly id: 'GLOBAL_MVP_ENGLISH';
  readonly primaryLanguage: string;
  readonly additionalLanguages: readonly string[];
  readonly multilingualFanOutEnabled: boolean;
}

export const GLOBAL_MVP_PROVIDER_LANGUAGE_POLICY: ProviderSearchLanguagePolicy = {
  id: 'GLOBAL_MVP_ENGLISH',
  primaryLanguage: GLOBAL_MVP_PROVIDER_SEARCH_LANGUAGE,
  additionalLanguages: [],
  multilingualFanOutEnabled: false,
};

export interface SearchClassifierLanguagePolicy {
  readonly id: 'DETERMINISTIC_ENGLISH_MVP';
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
): readonly string[] => policy.multilingualFanOutEnabled
  ? [policy.primaryLanguage, ...policy.additionalLanguages]
  : [policy.primaryLanguage];
