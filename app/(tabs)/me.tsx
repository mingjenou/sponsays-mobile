import { useCallback, useMemo, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { TextButton } from '@/src/components/buttons/TextButton';
import { ScreenContainer } from '@/src/components/layout/ScreenContainer';
import { BrandMark } from '@/src/components/typography/BrandMark';
import { useAuth } from '@/src/features/auth/useAuth';
import type { LiveWebSearchSmokeResult } from '@/src/features/discovery/searchIntelligence/liveWebSearchSmoke';
import type {
  GlobalAroundMeValidationResult,
  GlobalSearchValidationResult,
  GlobalValidationMode,
} from '@/src/features/discovery/globalLocationValidation';
import { getMyPreferences } from '@/src/features/profile/preferenceService';
import { getMyProfile } from '@/src/features/profile/profileService';
import type { Profile, UserPreferences } from '@/src/features/profile/types';
import { colors, controlHeights, radius, spacing, typography } from '@/src/theme';

const VIBE = [
  { icon: 'heart-outline' as const, label: 'Interests', value: 'Outdoors, Culture +2' },
  { icon: 'wallet-outline' as const, label: 'Typical budget', value: '$$' },
  { icon: 'navigate-outline' as const, label: 'Travel distance', value: 'Nearby' },
];

const PREFERENCES = [
  { icon: 'restaurant-outline' as const, label: 'Dietary preferences', value: 'Not set' },
  { icon: 'notifications-outline' as const, label: 'Notifications', value: 'Off' },
];

export default function MeScreen() {
  const { user } = useAuth();

  return <MeContent key={user?.id ?? 'signed-out'} />;
}

function MeContent() {
  const { user, signOut } = useAuth();
  const [profile, setProfile] = useState<Profile>();
  const [preferences, setPreferences] = useState<UserPreferences>();
  const [loading, setLoading] = useState(false);
  const [accountMessage, setAccountMessage] = useState<string>();
  const [signingOut, setSigningOut] = useState(false);
  const [smokeRunning, setSmokeRunning] = useState(false);
  const [smokeResults, setSmokeResults] = useState<readonly LiveWebSearchSmokeResult[]>([]);
  const [smokeError, setSmokeError] = useState<string>();
  const [globalRunning, setGlobalRunning] = useState<'search' | 'around' | undefined>();
  const [globalSearchResults, setGlobalSearchResults] = useState<readonly GlobalSearchValidationResult[]>([]);
  const [globalAroundResults, setGlobalAroundResults] = useState<readonly GlobalAroundMeValidationResult[]>([]);
  const [globalError, setGlobalError] = useState<string>();

  useFocusEffect(
    useCallback(() => {
      if (!user) {
        setProfile(undefined);
        setPreferences(undefined);
        setLoading(false);
        setAccountMessage(undefined);
        return;
      }

      let active = true;
      setLoading(true);
      setAccountMessage(undefined);
      void Promise.all([getMyProfile(), getMyPreferences()]).then(([profileResult, preferenceResult]) => {
        if (!active) return;
        setLoading(false);
        if (profileResult.data) setProfile(profileResult.data);
        if (preferenceResult.data) setPreferences(preferenceResult.data);
        if (profileResult.error || preferenceResult.error) {
          setAccountMessage("We couldn't refresh all of your profile right now.");
        }
      });

      return () => {
        active = false;
      };
    }, [user]),
  );

  const authenticatedVibe = useMemo(
    () => [
      {
        icon: 'heart-outline' as const,
        label: 'Interests',
        value: formatList(preferences?.interests),
      },
      {
        icon: 'wallet-outline' as const,
        label: 'Typical budget',
        value: preferences?.default_budget ?? 'Not set',
      },
      {
        icon: 'navigate-outline' as const,
        label: 'Travel distance',
        value: preferences?.default_distance_km === null || preferences?.default_distance_km === undefined
          ? 'Not set'
          : `${preferences.default_distance_km} km`,
      },
    ],
    [preferences],
  );

  const authenticatedPreferences = useMemo(
    () => [
      {
        icon: 'restaurant-outline' as const,
        label: 'Dietary preferences',
        value: formatList(preferences?.dietary_preferences),
      },
      {
        icon: 'people-outline' as const,
        label: 'Usually with',
        value: preferences?.default_social_context ?? 'Not set',
      },
    ],
    [preferences],
  );

  const displayName = user
    ? profile?.display_name?.trim() || user.email?.split('@')[0] || 'Your account'
    : 'Your profile';
  const homeCity = user ? profile?.home_city?.trim() || 'Home city not set' : 'Adelaide';
  const vibe = user ? authenticatedVibe : VIBE;
  const preferenceItems = user ? authenticatedPreferences : PREFERENCES;

  const handleSignOut = async () => {
    setSigningOut(true);
    setAccountMessage(undefined);
    const result = await signOut();
    setSigningOut(false);
    if (result.error) {
      setAccountMessage(result.error.message);
      return;
    }
    router.replace('/(auth)/welcome');
  };

  const handleWebSearchSmoke = async () => {
    if (!__DEV__ || !user || smokeRunning) return;
    setSmokeRunning(true);
    setSmokeResults([]);
    setSmokeError(undefined);
    try {
      const { runLiveWebSearchSmoke } = await import(
        '@/src/features/discovery/searchIntelligence/liveWebSearchSmoke'
      );
      setSmokeResults(await runLiveWebSearchSmoke());
    } catch {
      setSmokeError('PROVIDER_ERROR');
    } finally {
      setSmokeRunning(false);
    }
  };

  const handleGlobalSearchValidation = async (mode: GlobalValidationMode) => {
    if (!__DEV__ || !user || globalRunning) return;
    setGlobalRunning('search');
    setGlobalSearchResults([]);
    setGlobalError(undefined);
    try {
      const { runGlobalSearchValidation } = await import(
        '@/src/features/discovery/globalLocationValidation'
      );
      setGlobalSearchResults(await runGlobalSearchValidation(mode));
    } catch {
      setGlobalError('GLOBAL_SEARCH_VALIDATION_FAILED');
    } finally {
      setGlobalRunning(undefined);
    }
  };

  const handleGlobalAroundMeValidation = async () => {
    if (!__DEV__ || !user || globalRunning) return;
    setGlobalRunning('around');
    setGlobalAroundResults([]);
    setGlobalError(undefined);
    try {
      const { runGlobalAroundMeValidation } = await import(
        '@/src/features/discovery/globalLocationValidation'
      );
      setGlobalAroundResults(await runGlobalAroundMeValidation());
    } catch {
      setGlobalError('GLOBAL_AROUND_ME_VALIDATION_FAILED');
    } finally {
      setGlobalRunning(undefined);
    }
  };

  return (
    <ScreenContainer>
      <BrandMark compact />
      <View style={styles.profile}>
        <View style={styles.avatar}><Text style={styles.avatarText}>{displayName.slice(0, 1).toUpperCase()}</Text></View>
        <View style={styles.profileCopy}>
          <Text style={styles.name}>{displayName}</Text>
          <Text style={styles.location}>{homeCity}</Text>
        </View>
        <View style={styles.statusPill}>
          {loading ? (
            <ActivityIndicator color={colors.blueDark} size="small" />
          ) : (
            <Text style={styles.statusText}>{user ? 'SIGNED IN' : 'DEMO'}</Text>
          )}
        </View>
      </View>

      <PreferenceSection title="YOUR VIBE" items={vibe} />
      <PreferenceSection title="PREFERENCES" items={preferenceItems} />

      <Pressable accessibilityRole="button" accessibilityLabel="View Planned experiences" onPress={() => router.push('/planned')} style={styles.plannedCard}>
        <View style={styles.iconCircle}><Ionicons name="calendar-outline" size={20} color={colors.blueDark} /></View>
        <View style={styles.preferenceCopy}><Text style={styles.preferenceLabel}>Planned</Text><Text style={styles.preferenceValue}>Upcoming SponSays</Text></View>
        <Ionicons name="chevron-forward" size={19} color={colors.charcoalMuted} />
      </Pressable>

      <Text style={styles.sectionLabel}>ACCOUNT</Text>
      <View style={styles.accountNote}>
        <View style={styles.accountIcon}>
          <Ionicons name="person-outline" size={20} color={colors.blueDark} />
        </View>
        <View style={styles.accountCopyWrap}>
          <Text style={styles.accountTitle}>{user ? 'Signed in securely' : 'Ready for live discovery?'}</Text>
          <Text style={styles.accountCopy}>
            {user
              ? 'Your profile and accepted SponSays stay private to this account.'
              : 'Sign in to load live places and events. Demo choices stay on this device.'}
          </Text>
          {user ? (
            <TextButton
              disabled={signingOut}
              label={signingOut ? 'Signing out…' : 'Sign Out'}
              onPress={() => void handleSignOut()}
            />
          ) : (
            <TextButton
              label="Sign in for live places"
              onPress={() => router.push('/(auth)/sign-in')}
            />
          )}
        </View>
      </View>
      {accountMessage ? (
        <Text accessibilityLiveRegion="polite" style={styles.accountMessage}>{accountMessage}</Text>
      ) : null}

      {__DEV__ && user ? (
        <View style={styles.developerSection}>
          <Text style={styles.sectionLabel}>DEVELOPER</Text>
          <View style={styles.developerCard}>
            <Text style={styles.developerTitle}>Live provider diagnostics</Text>
            <Text style={styles.developerCopy}>
              Runs six transient searches and up to nine bounded source inspections across Adelaide, Melbourne and London.
            </Text>
            <TextButton
              disabled={smokeRunning}
              label={smokeRunning ? 'Running Web Search Smoke Test…' : 'Run Web Search Smoke Test'}
              onPress={() => void handleWebSearchSmoke()}
            />
            {smokeRunning ? <ActivityIndicator color={colors.blueDark} size="small" /> : null}
            {smokeError ? (
              <Text accessibilityLiveRegion="polite" style={styles.smokeError}>{smokeError}</Text>
            ) : null}
          </View>
          {smokeResults.map((result, index) => (
            <SmokeResultCard
              key={`${result.city}-${result.freshnessRequirement}-${index}`}
              result={result}
            />
          ))}
          <View style={styles.developerCard}>
            <Text style={styles.developerTitle}>Global location validation</Text>
            <Text style={styles.developerCopy}>
              Manual, transient checks only. Full Search uses one bounded live web call per city; Around Me simulates a device location through the production acquisition path.
            </Text>
            <TextButton
              disabled={Boolean(globalRunning)}
              label={globalRunning === 'search' ? 'Running Global Search…' : 'Quick Global Check'}
              onPress={() => void handleGlobalSearchValidation('QUICK')}
            />
            <TextButton disabled={Boolean(globalRunning)} label="Run Full Global Validation" onPress={() => void handleGlobalSearchValidation('GLOBAL')} />
            <TextButton disabled={Boolean(globalRunning)} label="Run Multilingual Comparison" onPress={() => void handleGlobalSearchValidation('LANGUAGE_COMPARISON')} />
            <TextButton
              disabled={Boolean(globalRunning)}
              label={globalRunning === 'around' ? 'Running Around Me Global Check…' : 'Around Me Global Check'}
              onPress={() => void handleGlobalAroundMeValidation()}
            />
            {globalRunning ? <ActivityIndicator color={colors.blueDark} size="small" /> : null}
            {globalError ? <Text accessibilityLiveRegion="polite" style={styles.smokeError}>{globalError}</Text> : null}
          </View>
          {globalSearchResults.length ? <GlobalSearchSummary results={globalSearchResults} /> : null}
          {globalAroundResults.length ? <GlobalAroundMeSummary results={globalAroundResults} /> : null}
        </View>
      ) : null}
    </ScreenContainer>
  );
}

function GlobalSearchSummary({ results }: { results: readonly GlobalSearchValidationResult[] }) {
  const cityCount = new Set(results.map(({ cityId }) => cityId)).size;
  const correctlyResolved = new Set(results.filter((result) => result.countryCorrect && result.countryLabelCorrect &&
    result.timeZoneCorrect && result.localityCorrect && result.regionCorrect && result.coordinatesValid &&
    result.placeIdentityValid).map(({ cityId }) => cityId)).size;
  const healthy = results.filter(({ status }) => status === 'HEALTHY').length;
  const lowCoverage = results.filter(({ status }) => status === 'LOW_COVERAGE').length;
  const marketMismatch = results.filter(({ status }) => status === 'MARKET_MISMATCH').length;
  const localLanguage = results.reduce((sum, result) => sum + result.localLanguageTitleCount, 0);
  const touristBias = results.reduce((sum, result) => sum + result.touristBiasDomainCount, 0);
  const latencies = results.map(({ latencyMs }) => latencyMs).sort((left, right) => left - right);
  return (
    <View style={styles.smokeCard}>
      <View style={styles.smokeHeadingRow}>
        <Text style={styles.smokeTitle}>Global Search summary</Text>
        <Text style={[styles.smokeStatus, correctlyResolved === cityCount && styles.smokeHealthy]}>
          {correctlyResolved === cityCount ? 'PASS' : 'REVIEW'}
        </Text>
      </View>
      <Text style={styles.smokeMeta}>Resolved {correctlyResolved}/{cityCount} · Healthy {healthy} · Low coverage {lowCoverage} · Mismatch {marketMismatch}</Text>
      <Text style={styles.smokeMeta}>Median {latencies[Math.floor(latencies.length / 2)] ?? 0} ms · Worst {Math.max(0, ...latencies)} ms</Text>
      <Text style={styles.smokeMeta}>Local-language titles {localLanguage} · Tourist-source signals {touristBias}</Text>
      <Text style={styles.scorecard}>Location identity: {correctlyResolved === cityCount ? 'PASS' : 'FAIL'}</Text>
      <Text style={styles.scorecard}>Non-Latin rendering: {localLanguage ? 'PASS' : 'REVIEW'}</Text>
      <Text style={styles.scorecard}>Language coverage / tourist bias: REVIEW</Text>
      {results.map((result) => (
        <Text key={`${result.cityId}-${result.freshnessFilter}`} numberOfLines={2} style={styles.smokeLeadMeta}>
          {result.city} · {result.countryCode ?? '—'} · {result.timeZone ?? '—'} · {result.freshnessFilter} · {result.resultCount} · {result.status}
        </Text>
      ))}
    </View>
  );
}

function GlobalAroundMeSummary({ results }: { results: readonly GlobalAroundMeValidationResult[] }) {
  const healthy = results.filter(({ status }) => status === 'HEALTHY').length;
  const zero = results.filter(({ status }) => status === 'ZERO_RESULT').length;
  const failures = results.filter(({ status }) => status === 'PROVIDER_FAILED').length;
  const stable = results.filter(({ candidateArrayStable, selectedCandidateVisible }) => candidateArrayStable && selectedCandidateVisible).length;
  const bounded = results.every(({ candidateCount }) => candidateCount <= 40);
  const latencies = results.map(({ latencyMs }) => latencyMs).sort((left, right) => left - right);
  return (
    <View style={styles.smokeCard}>
      <View style={styles.smokeHeadingRow}>
        <Text style={styles.smokeTitle}>Around Me global summary</Text>
        <Text style={[styles.smokeStatus, stable === results.length && styles.smokeHealthy]}>
          {stable === results.length ? 'PASS' : 'REVIEW'}
        </Text>
      </View>
      <Text style={styles.smokeMeta}>Healthy {healthy} · Zero {zero} · Provider failure {failures} · Stable {stable}/{results.length}</Text>
      <Text style={styles.smokeMeta}>Median {latencies[Math.floor(latencies.length / 2)] ?? 0} ms · Worst {Math.max(0, ...latencies)} ms</Text>
      <Text style={styles.scorecard}>Map pin density: {bounded ? 'PASS' : 'FAIL'}</Text>
      <Text style={styles.scorecard}>Bottom-card / empty / loading / error clarity: REVIEW</Text>
      <Text style={styles.scorecard}>Touch targets and accessibility: REVIEW</Text>
      {results.map((result) => (
        <Text key={result.cityId} numberOfLines={2} style={styles.smokeLeadMeta}>
          {result.city} · {result.countryCode ?? '—'} · {result.candidateCount} pins · {result.openNowEligibleCount} eligible · {result.status}
        </Text>
      ))}
    </View>
  );
}

const formatList = (values?: string[] | null): string => {
  if (!values || values.length === 0) return 'Not set';
  if (values.length <= 2) return values.join(', ');
  return `${values.slice(0, 2).join(', ')} +${values.length - 2}`;
};

function PreferenceSection({
  title,
  items,
}: {
  title: string;
  items: { icon: keyof typeof Ionicons.glyphMap; label: string; value: string }[];
}) {
  return (
    <>
      <Text style={styles.sectionLabel}>{title}</Text>
      <View style={styles.preferenceCard}>
        {items.map((item, index) => (
          <Pressable
            key={item.label}
            accessibilityRole="button"
            accessibilityLabel={`${item.label}: ${item.value}`}
            onPress={() => router.push('/settings')}
            style={[styles.preferenceRow, index > 0 && styles.withBorder]}
          >
            <View style={styles.iconCircle}>
              <Ionicons name={item.icon} size={20} color={colors.blueDark} />
            </View>
            <View style={styles.preferenceCopy}>
              <Text style={styles.preferenceLabel}>{item.label}</Text>
              <Text style={styles.preferenceValue} numberOfLines={1}>{item.value}</Text>
            </View>
            <Ionicons name="chevron-forward" size={19} color={colors.charcoalMuted} />
          </Pressable>
        ))}
      </View>
    </>
  );
}

function SmokeResultCard({ result }: { result: LiveWebSearchSmokeResult }) {
  const country = result.countryCode ?? '—';
  const countryMismatch = Boolean(result.countryCode && result.countryCode !== result.expectedCountryCode);
  return (
    <View style={styles.smokeCard}>
      <View style={styles.smokeHeadingRow}>
        <Text style={styles.smokeTitle}>{result.city} · {result.freshnessRequirement}</Text>
        <Text style={[styles.smokeStatus, result.providerStatus === 'HEALTHY' && styles.smokeHealthy]}>
          {result.providerStatus}
        </Text>
      </View>
      <Text style={styles.smokeMeta}>
        {[result.localityLabel, result.regionLabel, result.countryLabel].filter(Boolean).join(' · ') || 'Locality unavailable'}
      </Text>
      <Text style={styles.smokeMeta}>
        Country {country}{countryMismatch ? ` (expected ${result.expectedCountryCode})` : ''}
        {' · '}{result.timeZone ?? 'Timezone unavailable'}
      </Text>
      <Text style={styles.smokeMeta}>
        Filter {result.braveFreshnessFilter} · {result.resultCount} results · {result.latencyMs} ms
      </Text>
      <Text style={styles.smokeMeta}>
        marketCountryUnavailable: {result.marketCountryUnavailable ? 'true' : 'false'}
      </Text>
      {result.inspectionAttemptedCount !== undefined ? (
        <Text style={styles.smokeMeta}>
          Inspected {result.inspectionSuccessCount ?? 0}/{result.inspectionAttemptedCount} · {' '}
          {result.structuredEventCount ?? 0} Event nodes · {result.inspectionParseFailureCount ?? 0} parse failures · {' '}
          {result.inspectionLatencyMs ?? 0} ms
        </Text>
      ) : null}
      {result.errorCode ? <Text style={styles.smokeError}>{result.errorCode}</Text> : null}
      {result.leads.map((lead, index) => (
        <View key={`${lead.sourceDomain}-${lead.title}-${index}`} style={styles.smokeLead}>
          <Text numberOfLines={2} style={styles.smokeLeadTitle}>{index + 1}. {lead.title}</Text>
          <Text numberOfLines={1} style={styles.smokeLeadMeta}>
            {lead.sourceDomain}{lead.publishedAt ? ` · ${formatSmokeDate(lead.publishedAt)}` : ''}
          </Text>
        </View>
      ))}
      {result.webEvidence.map((evidence, index) => (
        <View key={`${evidence.sourceDomain}-${evidence.eventTitle ?? 'page'}-${index}`} style={styles.smokeEvidence}>
          <Text numberOfLines={2} style={styles.smokeLeadTitle}>
            {evidence.eventTitle ?? evidence.sourceDomain}
          </Text>
          <Text style={styles.smokeLeadMeta}>
            {evidence.sourceDomain} · {evidence.inspectionStatus} · {evidence.structuredEventCount} Event nodes
          </Text>
          {evidence.startsAt || evidence.venueName ? (
            <Text style={styles.smokeLeadMeta}>
              {[evidence.startsAt ? formatSmokeTimestamp(evidence.startsAt) : undefined, evidence.endsAt ? `to ${formatSmokeTimestamp(evidence.endsAt)}` : undefined, evidence.venueName]
                .filter(Boolean).join(' · ')}
            </Text>
          ) : null}
          <Text style={styles.smokeLeadMeta}>
            Source: {evidence.sourceAuthority} · {evidence.legalUsageStatus} · {evidence.sourceVerificationStatus}
          </Text>
          {evidence.canonicalVerificationStatus || evidence.temporalConsistencyStatus ? (
            <Text style={styles.smokeLeadMeta}>
              {[evidence.canonicalVerificationStatus ? `Canonical: ${evidence.canonicalVerificationStatus}` : undefined,
                evidence.temporalConsistencyStatus ? `Temporal: ${evidence.temporalConsistencyStatus}` : undefined]
                .filter(Boolean).join(' · ')}
            </Text>
          ) : null}
        </View>
      ))}
    </View>
  );
}

const formatSmokeDate = (value: string): string => {
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) ? new Date(timestamp).toISOString().slice(0, 10) : 'Date unavailable';
};

const formatSmokeTimestamp = (value: string): string => {
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) ? new Date(timestamp).toISOString() : 'Time unavailable';
};

const styles = StyleSheet.create({
  plannedCard: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.md, backgroundColor: colors.creamDeep, borderRadius: radius.lg, marginBottom: spacing.md },
  profile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.xl,
    marginBottom: spacing.lg,
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: radius.pill,
    backgroundColor: colors.blue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { ...typography.heading2, color: colors.brandForeground },
  profileCopy: { flex: 1, gap: spacing.xxs },
  name: { ...typography.heading2, color: colors.charcoal },
  location: { ...typography.caption, color: colors.charcoalMuted },
  statusPill: {
    backgroundColor: colors.blueSoft,
    borderRadius: radius.pill,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
  },
  statusText: { ...typography.eyebrow, color: colors.blueDark, fontSize: 9, lineHeight: 12 },
  sectionLabel: {
    ...typography.eyebrow,
    color: colors.charcoalMuted,
    marginBottom: spacing.sm,
    marginTop: spacing.sm,
  },
  preferenceCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.lg,
  },
  preferenceRow: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  withBorder: { borderTopWidth: 1, borderTopColor: colors.border },
  iconCircle: {
    width: controlHeights.metadata,
    height: controlHeights.metadata,
    borderRadius: radius.md,
    backgroundColor: colors.blueSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  preferenceCopy: { flex: 1 },
  preferenceLabel: { ...typography.bodyStrong, color: colors.charcoal },
  preferenceValue: { ...typography.caption, color: colors.charcoalMuted },
  accountNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    padding: spacing.md,
    backgroundColor: colors.blueSoft,
    borderRadius: radius.lg,
  },
  accountIcon: {
    width: 38,
    height: 38,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  accountCopyWrap: { flex: 1, gap: spacing.xxs },
  accountTitle: { ...typography.bodyStrong, color: colors.charcoal },
  accountCopy: { ...typography.caption, color: colors.charcoalSoft },
  accountMessage: { ...typography.caption, color: colors.danger, marginTop: spacing.sm },
  developerSection: { marginTop: spacing.lg, paddingBottom: spacing.xl },
  developerCard: {
    gap: spacing.xs,
    padding: spacing.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    marginBottom: spacing.sm,
  },
  developerTitle: { ...typography.bodyStrong, color: colors.charcoal },
  developerCopy: { ...typography.caption, color: colors.charcoalMuted },
  smokeCard: {
    gap: spacing.xs,
    padding: spacing.md,
    backgroundColor: colors.blueSoft,
    borderRadius: radius.lg,
    marginTop: spacing.sm,
  },
  smokeHeadingRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  smokeTitle: { ...typography.bodyStrong, color: colors.charcoal, flex: 1 },
  smokeStatus: { ...typography.eyebrow, color: colors.charcoalMuted, fontSize: 9, lineHeight: 12 },
  smokeHealthy: { color: colors.positive },
  smokeMeta: { ...typography.providerAttribution, color: colors.charcoalSoft },
  smokeError: { ...typography.caption, color: colors.danger },
  smokeLead: { gap: spacing.xxs, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.xs },
  smokeEvidence: {
    gap: spacing.xxs,
    borderTopWidth: 1,
    borderTopColor: colors.blue,
    paddingTop: spacing.xs,
  },
  smokeLeadTitle: { ...typography.caption, color: colors.charcoal },
  smokeLeadMeta: { ...typography.providerAttribution, color: colors.charcoalMuted },
  scorecard: { ...typography.caption, color: colors.charcoal, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.xs },
});
