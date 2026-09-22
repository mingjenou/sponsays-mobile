import { Ionicons } from '@expo/vector-icons';
import * as Linking from 'expo-linking';
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  getCandidateDescription,
  getCandidateReadMoreLabel,
  getCandidateReadMoreUrl,
  isSafeSourceUrl,
  truncateCandidateDescription,
} from '@/src/features/recommendations/candidateDescription';
import { openCandidateLocation } from '@/src/features/places/placeLinks';
import { getCandidateMapUrl } from '@/src/features/places/candidateLocation';
import { getCandidateAction } from '@/src/features/recommendations/candidateAction';
import type { CandidatePresentationContext } from '@/src/features/recommendations/candidatePresentation';
import { colors, spacing, typography } from '@/src/theme';
import { isEventCandidate, type DiscoveryCandidate } from '@/src/types/place';
import { CandidateHeroImage } from './CandidateHeroImage';

interface ResultSourceSummaryProps {
  action?: string;
  description: string;
  descriptionNumberOfLines?: number;
  readMoreLabel?: string;
  sourceUrl?: string;
  onShowLocation?: () => Promise<boolean>;
  showLocationAccessibilityLabel?: string;
  compact?: boolean;
  media?: ReactNode;
  providerAttribution?: 'Google Maps';
}

export function ResultSourceSummary({
  action,
  compact = false,
  description,
  descriptionNumberOfLines,
  media,
  providerAttribution,
  readMoreLabel = 'Read More',
  sourceUrl,
  onShowLocation,
  showLocationAccessibilityLabel = 'Show location in Google Maps',
}: ResultSourceSummaryProps) {
  const [locationError, setLocationError] = useState(false);
  const safeSourceUrl = isSafeSourceUrl(sourceUrl) ? sourceUrl : undefined;
  const handleShowLocation = async () => {
    setLocationError(false);
    if (!onShowLocation || !await onShowLocation()) setLocationError(true);
  };
  return (
    <View style={[styles.container, compact && styles.compact]}>
      {media}
      {action ? <Text style={[styles.action, compact && styles.compactAction]}>{action}</Text> : null}
      <Text
        numberOfLines={descriptionNumberOfLines ?? (compact ? 3 : undefined)}
        style={[styles.description, compact && styles.compactDescription]}
      >
        {truncateCandidateDescription(description)}
      </Text>
      {safeSourceUrl || onShowLocation ? (
        <View style={styles.actionRow}>
          {safeSourceUrl ? (
            <Pressable accessibilityRole="link" accessibilityLabel="Read more about this recommendation" onPress={() => void Linking.openURL(safeSourceUrl)} style={styles.linkButton}>
              <Text style={styles.link}>{readMoreLabel}</Text>
            </Pressable>
          ) : null}
          {onShowLocation ? (
            <Pressable accessibilityRole="link" accessibilityLabel={showLocationAccessibilityLabel} onPress={() => void handleShowLocation()} style={styles.locationButton}>
              <Ionicons name="location-outline" size={17} color={colors.blueDark} />
              <Text style={styles.locationText}>Show Location</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
      {locationError ? <Text accessibilityLiveRegion="polite" style={styles.error}>We couldn’t open Google Maps right now.</Text> : null}
      {providerAttribution ? (
        <Text accessibilityLabel="Provided by Google Maps" style={styles.googleMapsAttribution}>{providerAttribution}</Text>
      ) : null}
    </View>
  );
}

export function CandidateSourceSummary({
  candidate,
  compact = false,
  descriptionNumberOfLines,
  showAction = true,
  showLocation = false,
  showHeroImage = false,
  presentationContext,
}: {
  candidate: DiscoveryCandidate;
  compact?: boolean;
  descriptionNumberOfLines?: number;
  showAction?: boolean;
  showLocation?: boolean;
  showHeroImage?: boolean;
  presentationContext?: CandidatePresentationContext;
}) {
  const canShowLocation = showLocation && Boolean(getCandidateMapUrl(candidate));
  const locationName = isEventCandidate(candidate) ? candidate.venueName ?? candidate.name : candidate.name;
  return (
    <ResultSourceSummary
      action={showAction ? getCandidateAction(candidate) : undefined}
      compact={compact}
      description={getCandidateDescription(candidate, presentationContext)}
      descriptionNumberOfLines={descriptionNumberOfLines}
      media={showHeroImage ? <CandidateHeroImage candidate={candidate} /> : undefined}
      providerAttribution={!showHeroImage && candidate.provider === 'google_places' ? 'Google Maps' : undefined}
      readMoreLabel={getCandidateReadMoreLabel(candidate)}
      sourceUrl={getCandidateReadMoreUrl(candidate)}
      onShowLocation={canShowLocation ? () => openCandidateLocation(candidate) : undefined}
      showLocationAccessibilityLabel={`Show ${locationName} in Google Maps`}
    />
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.xs },
  compact: { gap: spacing.xxs },
  action: { ...typography.bodyStrong, color: colors.charcoal },
  compactAction: { fontSize: 15, lineHeight: 20 },
  description: { ...typography.body, color: colors.charcoalSoft },
  compactDescription: { ...typography.bodySmall },
  actionRow: { minHeight: 44, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  linkButton: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center' },
  link: { ...typography.bodyStrong, color: colors.blueDark, textDecorationLine: 'underline' },
  locationButton: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: spacing.xxs },
  locationText: { ...typography.bodyStrong, color: colors.blueDark },
  error: { ...typography.caption, color: colors.danger },
  googleMapsAttribution: {
    ...typography.providerAttribution,
    color: colors.charcoalMuted,
  },
});
