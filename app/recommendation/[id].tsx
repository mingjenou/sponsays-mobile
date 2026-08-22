import { useEffect, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import * as Linking from 'expo-linking';
import { router, useLocalSearchParams } from 'expo-router';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { PrimaryButton } from '@/src/components/buttons/PrimaryButton';
import { ExperienceArtwork } from '@/src/components/cards/ExperienceArtwork';
import { EmptyState } from '@/src/components/layout/EmptyState';
import { ScreenContainer } from '@/src/components/layout/ScreenContainer';
import { useAuth } from '@/src/features/auth/useAuth';
import {
  getFavourite,
  removeFavourite,
  saveFavourite,
} from '@/src/features/favourites/favouriteService';
import { getCachedRecommendation } from '@/src/features/recommendations/recommendationCache';
import { findMockPlace } from '@/src/mocks/places';
import { colors, radius, shadows, spacing, typography } from '@/src/theme';
import { formatDuration } from '@/src/utils/formatDuration';
import { isEventCandidate } from '@/src/types/place';

export default function RecommendationActionScreen() {
  const { user } = useAuth();
  const { id, reason } = useLocalSearchParams<{
    id: string;
    reason?: string;
  }>();
  const cachedRecommendation = getCachedRecommendation(id);
  const place = cachedRecommendation?.place ?? findMockPlace(id);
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

  if (!place) {
    return (
      <ScreenContainer contentStyle={styles.missing}>
        <EmptyState icon="alert-circle-outline" title="That SponSay wandered off." message="Return to Do and ask for another call." />
        <PrimaryButton label="BACK TO DO" onPress={() => router.replace('/(tabs)/do')} />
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
    if (!user) return;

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


  const price = isEventCandidate(place)
    ? place.priceMin === undefined ? 'Not provided' : `${place.currency ?? ''} ${place.priceMin}${place.priceMax && place.priceMax !== place.priceMin ? `–${place.priceMax}` : ''}`.trim()
    : place.priceLevel === undefined ? 'Not provided' : place.priceLevel === 0 ? 'Free' : '$'.repeat(place.priceLevel);
  const time = isEventCandidate(place)
    ? new Intl.DateTimeFormat('en-AU', { timeZone: place.timeZone, weekday: 'long', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }).format(new Date(place.startsAt))
    : place.estimatedDurationMinutes === undefined ? 'Not provided' : formatDuration(place.estimatedDurationMinutes);
  const explanation =
    reason ?? 'Close enough to go now, within the moment, and different enough to feel worthwhile.';

  return (
    <ScreenContainer contentStyle={styles.page}>
      <View style={styles.hero}>
        <ExperienceArtwork style={styles.artwork} rounded={false} />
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
        <View style={styles.tags}>
          <View style={styles.tag}><Text style={styles.tagText}>{isEventCandidate(place) ? 'Scheduled event' : place.category ?? 'Place'}</Text></View>
        </View>

        <View style={styles.detailsCard}>
          <DetailRow icon="time-outline" label="Time" value={time} />
          <DetailRow icon="cash-outline" label="Cost" value={price} border />
          <DetailRow icon="navigate-outline" label="Distance" value={place.distanceKm === undefined ? 'Not provided' : `${place.distanceKm} km`} border />
          <DetailRow icon="pricetag-outline" label="Category" value={place.category ?? 'Not provided'} border />
        </View>

        <View style={styles.whyCard}>
          <View style={styles.whyIcon}><Text style={styles.whySpark}>✦</Text></View>
          <View style={styles.whyCopy}>
            <Text style={styles.whyTitle}>Why we picked this</Text>
            <Text style={styles.whyText}>{explanation}</Text>
          </View>
        </View>

        <PrimaryButton
          label="GET DIRECTIONS"
          onPress={() => void openDirections()}
          icon={<Ionicons name="navigate" size={18} color={colors.surface} />}
          accessibilityHint="Open directions in your maps app"
        />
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
  hero: { height: 285, backgroundColor: colors.charcoal },
  artwork: { height: '100%' },
  floatingButton: { position: 'absolute', top: spacing.md, width: 44, height: 44, borderRadius: radius.pill, backgroundColor: 'rgba(255,255,255,0.94)', alignItems: 'center', justifyContent: 'center', ...shadows.card },
  backButton: { left: spacing.md },
  saveButton: { right: spacing.md },
  sheet: { marginTop: -26, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, backgroundColor: colors.surface, padding: spacing.xl, gap: spacing.md },
  commitment: { ...typography.heading2, color: colors.coral, fontWeight: '800', letterSpacing: 0.6 },
  title: { ...typography.heading1, color: colors.charcoal },
  subtitle: { ...typography.body, color: colors.charcoalSoft, marginTop: -8 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  tag: { borderRadius: radius.pill, backgroundColor: colors.blueSoft, paddingHorizontal: spacing.sm, paddingVertical: 6 },
  tagText: { ...typography.caption, color: colors.blueDark, fontSize: 11 },
  detailsCard: { borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, overflow: 'hidden', marginTop: spacing.xs },
  detailRow: { minHeight: 58, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.md },
  detailBorder: { borderTopWidth: 1, borderTopColor: colors.border },
  detailLabel: { ...typography.caption, color: colors.charcoal, width: 65 },
  detailValue: { ...typography.caption, color: colors.charcoalSoft, textAlign: 'right', flex: 1 },
  whyCard: { flexDirection: 'row', gap: spacing.sm, padding: spacing.md, borderRadius: radius.lg, backgroundColor: colors.blueSoft },
  whyIcon: { width: 34, height: 34, borderRadius: radius.pill, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  whySpark: { color: colors.blueDark, fontSize: 18 },
  whyCopy: { flex: 1, gap: spacing.xxs },
  whyTitle: { ...typography.caption, color: colors.blueDark },
  whyText: { ...typography.caption, color: colors.charcoalSoft, fontWeight: '500' },
  saveTextButton: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  saveText: { ...typography.bodyStrong, color: colors.blueDark },
  persistenceMessage: { ...typography.caption, color: colors.danger, marginTop: spacing.sm },
});
