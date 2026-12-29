import { useCallback, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { PrimaryButton } from '@/src/components/buttons/PrimaryButton';
import { EmptyState } from '@/src/components/layout/EmptyState';
import { ScreenContainer } from '@/src/components/layout/ScreenContainer';
import { SectionHeader } from '@/src/components/layout/SectionHeader';
import { BrandMark } from '@/src/components/typography/BrandMark';
import { GuestAccount } from '@/src/features/auth/GuestAccount';
import { useAuth } from '@/src/features/auth/useAuth';
import { listCachedPlannedExperiences } from '@/src/features/planned/plannedCache';
import { getPlannedExperienceAction, getUpcomingPlannedExperiences } from '@/src/features/planned/plannedLifecycle';
import { getMyPlannedExperiences } from '@/src/features/planned/plannedService';
import type { PlannedExperience } from '@/src/features/planned/types';
import { GLOBAL_MVP_DISPLAY_LOCALE } from '@/src/features/platform/presentation';
import { colors, radius, spacing, typography } from '@/src/theme';

const mergePicks = (
  cached: readonly PlannedExperience[],
  persisted: readonly PlannedExperience[],
): PlannedExperience[] => {
  const byId = new Map(cached.map((plan) => [plan.id, plan]));
  persisted.forEach((plan) => byId.set(plan.id, plan));
  return getUpcomingPlannedExperiences([...byId.values()]);
};

export default function PicksScreen() {
  const { user } = useAuth();
  const [picks, setPicks] = useState<PlannedExperience[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<string>();
  const [reloadKey, setReloadKey] = useState(0);

  useFocusEffect(useCallback(() => {
    if (!user) return undefined;
    let active = true;
    const cached = listCachedPlannedExperiences(user.id);
    setPicks(mergePicks(cached, []));
    setLoading(true);
    setMessage(undefined);
    void getMyPlannedExperiences().then((result) => {
      if (!active) return;
      setLoading(false);
      if (result.data) setPicks(mergePicks(cached, result.data));
      if (result.error) setMessage(result.error.message);
    });
    return () => { active = false; };
  // reloadKey deliberately retries the authenticated list while this tab is focused.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reloadKey, user]));

  if (!user) return <GuestAccount title="Your picks" />;

  return (
    <ScreenContainer>
      <BrandMark compact />
      <View style={styles.heading}>
        <SectionHeader
          eyebrow="CHOSEN BY YOU"
          title="Picks"
          description="Places and activities you’ve decided to do."
        />
      </View>

      {loading && picks.length === 0 ? (
        <ActivityIndicator accessibilityLabel="Loading Picks" color={colors.blueDark} style={styles.loader} />
      ) : message && picks.length === 0 ? (
        <View accessibilityLiveRegion="polite" style={styles.empty}>
          <EmptyState icon="cloud-offline-outline" title="Picks couldn’t refresh." message={message} />
          <PrimaryButton label="TRY AGAIN" onPress={() => setReloadKey((value) => value + 1)} />
        </View>
      ) : picks.length === 0 ? (
        <View style={styles.empty}>
          <EmptyState
            icon="sparkles-outline"
            title="Nothing picked yet."
          />
          <PrimaryButton label="EXPLORE" onPress={() => router.push('/(tabs)/do')} />
        </View>
      ) : (
        <View accessibilityLabel="Your Picks" style={styles.list}>
          {picks.map((pick) => (
            <View key={pick.id} accessible accessibilityLabel={`${pick.placeName}, ${formatPickDate(pick.plannedFor, pick.timeZone)}`} style={styles.card}>
              <View style={styles.icon}>
                <Ionicons name={pick.candidateKind === 'EVENT' ? 'ticket-outline' : 'location-outline'} size={21} color={colors.blueDark} />
              </View>
              <View style={styles.cardCopy}>
                <Text numberOfLines={1} style={styles.name}>{pick.placeName}</Text>
                <Text numberOfLines={1} style={styles.action}>{getPlannedExperienceAction(pick)}</Text>
                <Text style={styles.date}>{formatPickDate(pick.plannedFor, pick.timeZone)}</Text>
              </View>
            </View>
          ))}
        </View>
      )}

      {message && picks.length > 0 ? (
        <Text accessibilityLiveRegion="polite" style={styles.message}>{message}</Text>
      ) : null}
    </ScreenContainer>
  );
}

const formatPickDate = (value: string, timeZone?: string): string => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Time to be confirmed';
  return new Intl.DateTimeFormat(GLOBAL_MVP_DISPLAY_LOCALE, {
    ...(timeZone ? { timeZone } : {}),
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
};

const styles = StyleSheet.create({
  heading: { marginTop: spacing.xl },
  loader: { marginTop: spacing.xxl },
  empty: { gap: spacing.lg, marginTop: spacing.xl },
  list: { gap: spacing.sm, marginTop: spacing.xl },
  card: { minHeight: 88, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.md, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  icon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, backgroundColor: colors.blueSoft },
  cardCopy: { flex: 1, gap: spacing.xxs },
  name: { ...typography.bodyStrong, color: colors.charcoal },
  action: { ...typography.caption, color: colors.charcoalSoft },
  date: { ...typography.caption, color: colors.blueDark },
  message: { ...typography.caption, color: colors.danger, marginTop: spacing.md },
});
