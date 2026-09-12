import { useCallback, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { PrimaryButton } from '@/src/components/buttons/PrimaryButton';
import { EmptyState } from '@/src/components/layout/EmptyState';
import { ScreenContainer } from '@/src/components/layout/ScreenContainer';
import { BrandMark } from '@/src/components/typography/BrandMark';
import { useAuth } from '@/src/features/auth/useAuth';
import { getDemoPlannedExperiences } from '@/src/features/planned/plannedCache';
import { getMyPlannedExperiences } from '@/src/features/planned/plannedService';
import type { PlannedExperience } from '@/src/features/planned/types';
import { getPlannedExperienceAction, getUpcomingPlannedExperiences } from '@/src/features/planned/plannedLifecycle';
import { colors, controlHeights, radius, spacing, typography } from '@/src/theme';
import { GLOBAL_MVP_DISPLAY_LOCALE } from '@/src/features/platform/presentation';

export default function PlannedScreen() {
  const { user } = useAuth();
  const [plans, setPlans] = useState<PlannedExperience[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<string>();

  useFocusEffect(useCallback(() => {
    let active = true;
    setLoading(true); setMessage(undefined);
    void (user ? getMyPlannedExperiences() : getDemoPlannedExperiences()).then((result) => {
      if (!active) return;
      setLoading(false);
      if (Array.isArray(result)) setPlans(getUpcomingPlannedExperiences(result));
      else if (result.data) setPlans(getUpcomingPlannedExperiences(result.data));
      else if (result.error) setMessage(result.error.message);
    });
    return () => { active = false; };
  }, [user]));

  return (
    <ScreenContainer>
      <View style={styles.header}>
        <BrandMark compact />
        <Pressable accessibilityRole="button" accessibilityLabel="Close Planned" onPress={() => router.back()} style={styles.close}>
          <Ionicons name="close" size={22} color={colors.charcoal} />
        </Pressable>
      </View>
      <Text style={styles.eyebrow}>UPCOMING</Text>
      <Text style={styles.title}>Planned</Text>
      <Text style={styles.copy}>The good calls you’ve committed to, before they become memories.</Text>
      {loading ? <ActivityIndicator color={colors.blueDark} style={styles.loader} /> : plans.length === 0 ? (
        <View style={styles.empty}>
          <EmptyState icon="calendar-outline" title="Nothing planned yet." message="Choose I’M IN on a SponSay and it will land here." />
          <PrimaryButton label="BACK TO DO" onPress={() => router.replace('/(tabs)/do')} />
        </View>
      ) : (
        <View style={styles.list}>
          {plans.map((plan) => (
            <Pressable key={plan.id} accessibilityRole="button" accessibilityLabel={`Open plan for ${plan.placeName}`} onPress={() => router.push(`/planned/${plan.id}`)} style={styles.card}>
              <View style={styles.date}>
                <Text style={styles.day}>{formatPlanDatePart(plan.plannedFor, plan.timeZone, 'day')}</Text>
                <Text style={styles.month}>{formatPlanDatePart(plan.plannedFor, plan.timeZone, 'month').toUpperCase()}</Text>
              </View>
              <View style={styles.cardCopy}>
                <Text style={styles.name}>{plan.placeName}</Text>
                <Text style={styles.action}>{getPlannedExperienceAction(plan)}</Text>
                <Text style={styles.meta}>{formatPlanDate(plan.plannedFor, plan.timeZone)}</Text>
                <Text numberOfLines={1} style={styles.location}>{plan.address ?? plan.category ?? 'Location details unavailable'}</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={colors.charcoalMuted} />
            </Pressable>
          ))}
        </View>
      )}
      {message ? <Text style={styles.message}>{message}</Text> : null}
      <Pressable accessibilityRole="button" onPress={() => router.push('/(tabs)/memories')} style={styles.memories}><Text style={styles.memoriesText}>View Memories</Text></Pressable>
    </ScreenContainer>
  );
}

const formatPlanDate = (value: string, timeZone?: string) => new Intl.DateTimeFormat(GLOBAL_MVP_DISPLAY_LOCALE, { ...(timeZone ? { timeZone } : {}), weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }).format(new Date(value));
const formatPlanDatePart = (value: string, timeZone: string | undefined, part: 'day' | 'month') => new Intl.DateTimeFormat(GLOBAL_MVP_DISPLAY_LOCALE, { ...(timeZone ? { timeZone } : {}), [part]: part === 'day' ? 'numeric' : 'short' }).format(new Date(value));
const styles = StyleSheet.create({
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, close: { width: controlHeights.icon, height: controlHeights.icon, alignItems: 'center', justifyContent: 'center' },
  eyebrow: { ...typography.eyebrow, color: colors.coralText, marginTop: spacing.xl }, title: { ...typography.heading1, color: colors.charcoal, marginTop: spacing.xxs }, copy: { ...typography.body, color: colors.charcoalSoft, marginTop: spacing.xs },
  loader: { marginTop: spacing.xxl }, empty: { marginTop: spacing.xl, gap: spacing.lg }, list: { gap: spacing.sm, marginTop: spacing.xl },
  card: { minHeight: 104, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.sm, borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  date: { width: 48, height: 50, borderRadius: radius.md, backgroundColor: colors.blueSoft, alignItems: 'center', justifyContent: 'center' }, day: { ...typography.heading2, color: colors.blueDark }, month: { ...typography.eyebrow, fontSize: 9, lineHeight: 12, color: colors.blueDark },
  cardCopy: { flex: 1, gap: spacing.xxs }, name: { ...typography.bodyStrong, color: colors.charcoal }, action: { ...typography.caption, color: colors.charcoal }, meta: { ...typography.caption, color: colors.blueDark }, location: { ...typography.caption, color: colors.charcoalMuted },
  message: { ...typography.caption, color: colors.danger, marginTop: spacing.md }, memories: { minHeight: controlHeights.secondary, justifyContent: 'center', alignItems: 'center', marginTop: spacing.lg }, memoriesText: { ...typography.bodyStrong, color: colors.blueDark },
});
