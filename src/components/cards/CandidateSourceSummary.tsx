import * as Linking from 'expo-linking';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  getCandidateDescription,
  getCandidateSourceName,
  getCandidateSourceUrl,
  isSafeSourceUrl,
  truncateCandidateDescription,
} from '@/src/features/recommendations/candidateDescription';
import { colors, spacing, typography } from '@/src/theme';
import type { DiscoveryCandidate } from '@/src/types/place';

interface ResultSourceSummaryProps {
  description: string;
  sourceName?: string;
  sourceUrl?: string;
  compact?: boolean;
}

export function ResultSourceSummary({
  compact = false,
  description,
  sourceName,
  sourceUrl,
}: ResultSourceSummaryProps) {
  const safeSourceUrl = isSafeSourceUrl(sourceUrl) ? sourceUrl : undefined;
  return (
    <View style={[styles.container, compact && styles.compact]}>
      <Text numberOfLines={compact ? 2 : undefined} style={[styles.description, compact && styles.compactDescription]}>
        {truncateCandidateDescription(description)}
      </Text>
      {safeSourceUrl || sourceName ? (
        <View style={styles.sourceRow}>
          {safeSourceUrl ? (
            <Pressable accessibilityRole="link" accessibilityLabel={sourceName ? `Read more on ${sourceName}` : 'Read more'} onPress={() => void Linking.openURL(safeSourceUrl)} style={styles.linkButton}>
              <Text style={styles.link}>Read more</Text>
            </Pressable>
          ) : null}
          {sourceName ? <Text numberOfLines={1} style={styles.source}>Source: {sourceName}</Text> : null}
        </View>
      ) : null}
    </View>
  );
}

export function CandidateSourceSummary({
  candidate,
  compact = false,
}: {
  candidate: DiscoveryCandidate;
  compact?: boolean;
}) {
  return (
    <ResultSourceSummary
      compact={compact}
      description={getCandidateDescription(candidate)}
      sourceName={getCandidateSourceName(candidate)}
      sourceUrl={getCandidateSourceUrl(candidate)}
    />
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.xs },
  compact: { gap: spacing.xxs },
  description: { ...typography.body, color: colors.charcoalSoft },
  compactDescription: { ...typography.bodySmall },
  sourceRow: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  linkButton: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center' },
  link: { ...typography.bodyStrong, color: colors.blueDark, textDecorationLine: 'underline' },
  source: { ...typography.eyebrow, flexShrink: 1, color: colors.charcoalMuted, fontSize: 10, lineHeight: 14, textAlign: 'right' },
});
