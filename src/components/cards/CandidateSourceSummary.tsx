import * as Linking from 'expo-linking';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  getCandidateDescription,
  getCandidateReadMoreLabel,
  getCandidateSourceName,
  getCandidateSourceUrl,
  isSafeSourceUrl,
  truncateCandidateDescription,
} from '@/src/features/recommendations/candidateDescription';
import { getCandidateAction } from '@/src/features/recommendations/candidateAction';
import { colors, spacing, typography } from '@/src/theme';
import type { DiscoveryCandidate } from '@/src/types/place';

interface ResultSourceSummaryProps {
  action?: string;
  description: string;
  readMoreLabel?: string;
  sourceName?: string;
  sourceUrl?: string;
  compact?: boolean;
}

export function ResultSourceSummary({
  action,
  compact = false,
  description,
  readMoreLabel = 'Read more',
  sourceName,
  sourceUrl,
}: ResultSourceSummaryProps) {
  const safeSourceUrl = isSafeSourceUrl(sourceUrl) ? sourceUrl : undefined;
  return (
    <View style={[styles.container, compact && styles.compact]}>
      {action ? <Text style={[styles.action, compact && styles.compactAction]}>{action}</Text> : null}
      <Text numberOfLines={compact ? 2 : undefined} style={[styles.description, compact && styles.compactDescription]}>
        {truncateCandidateDescription(description)}
      </Text>
      {safeSourceUrl || sourceName ? (
        <View style={styles.sourceRow}>
          {safeSourceUrl ? (
            <Pressable accessibilityRole="link" accessibilityLabel={readMoreLabel === 'Website' ? 'Open business website' : sourceName ? `Read more on ${sourceName}` : 'Read more'} onPress={() => void Linking.openURL(safeSourceUrl)} style={styles.linkButton}>
              <Text style={styles.link}>{readMoreLabel}</Text>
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
      action={getCandidateAction(candidate)}
      compact={compact}
      description={getCandidateDescription(candidate)}
      readMoreLabel={getCandidateReadMoreLabel(candidate)}
      sourceName={getCandidateSourceName(candidate)}
      sourceUrl={getCandidateSourceUrl(candidate)}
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
  sourceRow: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  linkButton: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center' },
  link: { ...typography.bodyStrong, color: colors.blueDark, textDecorationLine: 'underline' },
  source: { ...typography.eyebrow, flexShrink: 1, color: colors.charcoalMuted, fontSize: 10, lineHeight: 14, textAlign: 'right' },
});
