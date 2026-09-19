import { useEffect, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import * as Linking from 'expo-linking';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { PrimaryButton } from '@/src/components/buttons/PrimaryButton';
import { CandidateHeroImage } from '@/src/components/cards/CandidateHeroImage';
import { CandidateSourceSummary } from '@/src/components/cards/CandidateSourceSummary';
import { EmptyState } from '@/src/components/layout/EmptyState';
import { ScreenContainer } from '@/src/components/layout/ScreenContainer';
import { useAuth } from '@/src/features/auth/useAuth';
import {
  getFavourite,
  removeFavourite,
  saveFavourite,
} from '@/src/features/favourites/favouriteService';
import { getCachedRecommendation } from '@/src/features/recommendations/recommendationCache';
import { colors, controlHeights, radius, shadows, spacing, typography } from '@/src/theme';
import { formatDuration } from '@/src/utils/formatDuration';
import { isEventCandidate } from '@/src/types/place';
import { GLOBAL_MVP_DISPLAY_LOCALE } from '@/src/features/platform/presentation';

export default function RecommendationActionScreen() {
  const { user } = useAuth();
  const { id, planId } = useLocalSearchParams<{
    id: string;
    planId?: string;
  }>();
  const cachedRecommendation = getCachedRecommendation(id);
  const place = cachedRecommendation?.place;
  const [saved, setSaved] = useState(false);
  const [savingFavourite, setSavingFavourite] = useState(false);
  const [persistenceMessage, setPersistenceMessage] = useState<string>();

  useEffect(() => {
    if (!user || !place) return;

    let mounted = true;
    void getFavourite(place.providerId ?? place.id).then((result) => {
      if (mounted && !result.error) setSaved(Boolean(result.data));
    });

    return () => {
      mounted = false;
    };
  }, [place, user]);

  if (!user) return <Redirect href="/(auth)/welcome" />;

  if (!place) {
    return (
      <ScreenContainer contentStyle={styles.missing} safeAreaEdges={['top', 'left', 'right', 'bottom']}>
        <EmptyState
          icon={planId ? 'calendar-outline' : 'alert-circle-outline'}
          title={planId ? 'Your plan is still available.' : 'That SponSay wandered off.'}
          message={planId ? 'Open Planned to continue with the accepted experience.' : 'Return to Explore and ask for another call.'}
        />
        <PrimaryButton
          label={planId ? 'VIEW PLAN' : 'BACK TO EXPLORE'}
          onPress={() => planId
            ? router.replace({ pathname: '/planned/[id]', params: { id: planId } })
            : router.replace('/(tabs)/around-me')}
        />
      </ScreenContainer>
    );
  }

  const openDirections = async () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
    const coordinates = `${place.latitude},${place.longitude}`;
    const encodedDestination = encodeURIComponent(coordinates);
    const url = Platform.OS === 'ios'
      ? `http://maps.apple.com/?daddr=${encodedDestination}`
      : place.googleMapsUri ?? `https://www.google.com/maps/dir/?api=1&destination=${encodedDestination}`;
    if (await Linking.canOpenURL(url)) await Linking.openURL(url);
  };

  const toggleSaved = async () => {
    if (!place || savingFavourite) return;

    const nextSaved = !saved;
    setSaved(nextSaved);
    setPersistenceMessage(undefined);
    setSavingFavourite(true);
    const result = nextSaved
      ? await saveFavourite(place.providerId ?? place.id, place.name)
      : await removeFavourite(place.providerId ?? place.id);
    setSavingFavourite(false);

    if (result.error) {
      setSaved(!nextSaved);
      setPersistenceMessage(result.error.message);
    }
  };


  const time = isEventCandidate(place)
    ? new Intl.DateTimeFormat(GLOBAL_MVP_DISPLAY_LOCALE, { timeZone: place.timeZone, weekday: 'long', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }).format(new Date(place.startsAt))
    : place.estimatedDurationMinutes === undefined ? 'Not provided' : formatDuration(place.estimatedDurationMinutes);

  return (
    <ScreenContainer contentStyle={styles.page} safeAreaEdges={['top', 'left', 'right', 'bottom']}>
      <View style={styles.hero}>
        <CandidateHeroImage candidate={place} showProviderAttribution={false} />
        <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={() => router.back()} style={[styles.floatingButton, styles.backButton]}>
          <Ionicons name="chevron-back" size={23} color={colors.charcoal} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={saved ? 'Remove from saved' : 'Save for later'}
          accessibilityState={{ selected: saved }}
          disabled={savingFavourite}
          onPress={() => void toggleSaved()}
          style={[styles.floatingButton, styles.saveButton]}
        >
          <Ionicons name={saved ? 'heart' : 'heart-outline'} size={23} color={saved ? colors.coral : colors.charcoal} />
        </Pressable>
      </View>

      <View style={styles.sheet}>
        <Text style={styles.commitment}>YOU’RE GOING.</Text>
        <Text style={styles.title}>{place.name}</Text>
        <Text style={styles.subtitle}>{place.address ?? 'Address not provided'}</Text>
        <CandidateSourceSummary candidate={place} presentationContext={cachedRecommendation?.presentationContext} />
        <View style={styles.tags}>
          <View style={styles.tag}><Text style={styles.tagText}>{isEventCandidate(place) ? 'Scheduled event' : place.category ?? 'Place'}</Text></View>
        </View>

        <View style={styles.detailsCard}>
          <DetailRow icon="time-outline" label="Time" value={time} />
          <DetailRow icon="navigate-outline" label="Distance" value={place.distanceKm === undefined ? 'Not provided' : `${place.distanceKm} km`} border />
          <DetailRow icon="pricetag-outline" label="Category" value={place.category ?? 'Not provided'} border />
        </View>

        <PrimaryButton
          label="GET DIRECTIONS"
          onPress={() => void openDirections()}
          icon={<Ionicons name="navigate" size={18} color={colors.brandForeground} />}
          accessibilityHint="Open directions in your maps app"
        />
        {planId ? (
          <PrimaryButton
            tone="charcoal"
            label="VIEW PLAN"
            onPress={() => router.push({ pathname: '/planned/[id]', params: { id: planId } })}
            icon={<Ionicons name="calendar-outline" size={18} color={colors.surface} />}
            accessibilityHint="Open this experience in Planned"
          />
        ) : null}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={saved ? 'Remove from saved' : 'Save for later'}
          accessibilityState={{ selected: saved }}
          disabled={savingFavourite}
          onPress={() => void toggleSaved()}
          style={styles.saveTextButton}
        >
          <Text style={styles.saveText}>{saved ? 'Saved for later ✓' : 'Save for Later'}</Text>
        </Pressable>

        {persistenceMessage ? (
          <Text accessibilityLiveRegion="polite" style={styles.persistenceMessage}>{persistenceMessage}</Text>
        ) : null}
      </View>
    </ScreenContainer>
  );
}

function DetailRow({ icon, label, value, border = false }: { icon: keyof typeof Ionicons.glyphMap; label: string; value: string; border?: boolean }) {
  return (
    <View accessible accessibilityLabel={`${label}, ${value}`} style={[styles.detailRow, border && styles.detailBorder]}>
      <Ionicons name={icon} size={21} color={colors.charcoal} />
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  missing: { justifyContent: 'center' },
  page: { paddingHorizontal: 0, paddingTop: 0, paddingBottom: 0 },
  hero: { height: 240, backgroundColor: colors.charcoal },
  floatingButton: { position: 'absolute', top: spacing.md, width: controlHeights.icon, height: controlHeights.icon, borderRadius: radius.pill, backgroundColor: colors.mapOverlaySurface, alignItems: 'center', justifyContent: 'center', ...shadows.card },
  backButton: { left: spacing.md },
  saveButton: { right: spacing.md },
  sheet: { marginTop: -24, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, backgroundColor: colors.surface, padding: spacing.lg, gap: spacing.sm },
  commitment: { ...typography.eyebrow, color: colors.coralText },
  title: { ...typography.recommendationTitle, color: colors.charcoal },
  subtitle: { ...typography.body, color: colors.charcoalSoft, marginTop: -8 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  tag: { minHeight: controlHeights.metadata, justifyContent: 'center', borderRadius: radius.pill, backgroundColor: colors.blueSoft, paddingHorizontal: spacing.sm },
  tagText: { ...typography.caption, color: colors.blueDark },
  detailsCard: { borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, overflow: 'hidden', marginTop: spacing.xs },
  detailRow: { minHeight: 54, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.md },
  detailBorder: { borderTopWidth: 1, borderTopColor: colors.border },
  detailLabel: { ...typography.caption, color: colors.charcoal, width: 65 },
  detailValue: { ...typography.caption, color: colors.charcoalSoft, textAlign: 'right', flex: 1 },
  saveTextButton: { minHeight: controlHeights.secondary, alignItems: 'center', justifyContent: 'center' },
  saveText: { ...typography.bodyStrong, color: colors.blueDark },
  persistenceMessage: { ...typography.caption, color: colors.danger, marginTop: spacing.sm },
});
