import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';
import type { RecommendationResult } from '@/src/features/recommendations/engine';
import { colors, radius, shadows, spacing, typography } from '@/src/theme';
import { isEventCandidate } from '@/src/types/place';
import { PrimaryButton } from '../buttons/PrimaryButton';
import { TextButton } from '../buttons/TextButton';
import { CandidateSourceSummary } from './CandidateSourceSummary';

interface SponsayCardProps {
  recommendation: RecommendationResult;
  onAccept: () => void;
  onReject: () => void;
  rejectionLabel?: string;
  rejectionDisabled?: boolean;
}

export function SponsayCard({
  recommendation,
  onAccept,
  onReject,
  rejectionLabel = 'Show me another',
  rejectionDisabled = false,
}: SponsayCardProps) {
  const { place } = recommendation;
  return (
    <View style={styles.card}>
      <View style={styles.content}>
        <View style={styles.categoryPill}>
          <Text style={styles.categoryPillText}>{place.category}</Text>
        </View>
        <View style={styles.confidenceRow}>
          <Text style={styles.confidence}>{recommendation.confidenceLabel}</Text>
          <View style={styles.openPill}>
            <View style={styles.openDot} />
            <Text style={styles.openText}>{isEventCandidate(place) ? 'Scheduled' : 'Available'}</Text>
          </View>
        </View>
        <Text style={styles.title}>{place.name}</Text>
        <CandidateSourceSummary
          candidate={place}
          compact
          descriptionNumberOfLines={4}
          presentationContext={recommendation.presentationContext}
          showHeroImage
        />

        <View style={styles.actions}>
          <PrimaryButton
            label="View Experience"
            onPress={onAccept}
            icon={<Ionicons name="arrow-forward" size={19} color={colors.surface} />}
            accessibilityHint="Open the action view for this recommendation"
          />
          <TextButton label={rejectionLabel} onPress={onReject} disabled={rejectionDisabled} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    overflow: 'hidden',
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.card,
  },
  categoryPill: {
    alignSelf: 'flex-start',
    backgroundColor: colors.surface,
    borderRadius: radius.pill,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
  },
  categoryPillText: { ...typography.caption, color: colors.charcoal },
  content: { padding: spacing.md, gap: spacing.sm },
  confidenceRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm },
  confidence: { ...typography.caption, color: colors.blueDark, textTransform: 'uppercase', letterSpacing: 0.7 },
  openPill: { flexDirection: 'row', alignItems: 'center', gap: spacing.xxs },
  openDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.positive },
  openText: { ...typography.caption, color: colors.charcoalMuted },
  title: { ...typography.recommendationTitle, color: colors.charcoal },
  actions: { gap: spacing.xs, paddingTop: spacing.xxs },
});
