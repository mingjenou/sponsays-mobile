import { useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  RECOMMENDATION_REPORT_REASONS,
  type RecommendationReportReason,
} from './reportService';
import { colors, controlHeights, radius, spacing, typography } from '@/src/theme';

export interface ModerationActionResult {
  readonly success: boolean;
  readonly message?: string;
}

const REPORT_REASON_LABELS: Readonly<Record<RecommendationReportReason, string>> = {
  CLOSED_OR_GONE: 'Place is closed or gone',
  EVENT_CANCELLED_OR_OVER: 'Event is cancelled or already over',
  INCORRECT_INFORMATION: 'Information is incorrect',
  WRONG_LOCATION: 'Location is wrong',
  UNSAFE: 'Feels unsafe',
  INAPPROPRIATE: 'Inappropriate result',
  DUPLICATE_OR_WRONG_RESULT: 'Duplicate / wrong result',
  OTHER: 'Other',
};

export function RecommendationModerationActions({
  onBlock,
  onReport,
}: {
  onBlock: () => Promise<ModerationActionResult>;
  onReport: (reason: RecommendationReportReason, notes: string) => Promise<ModerationActionResult>;
}) {
  const [menuVisible, setMenuVisible] = useState(false);
  const [reportVisible, setReportVisible] = useState(false);
  const [reason, setReason] = useState<RecommendationReportReason>('INCORRECT_INFORMATION');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string>();

  const submitBlock = async () => {
    setSubmitting(true);
    setErrorMessage(undefined);
    const result = await onBlock();
    setSubmitting(false);
    if (result.success) setMenuVisible(false);
    else setErrorMessage(result.message ?? "We couldn't save that block right now. Try again.");
  };

  const submitReport = async () => {
    setSubmitting(true);
    setErrorMessage(undefined);
    const result = await onReport(reason, notes);
    setSubmitting(false);
    if (result.success) {
      setReportVisible(false);
      setMenuVisible(false);
    } else {
      setErrorMessage(result.message ?? "We couldn't submit that report right now. Try again.");
    }
  };

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Recommendation options"
        hitSlop={8}
        onPress={() => {
          setErrorMessage(undefined);
          setMenuVisible(true);
        }}
        style={({ pressed }) => [styles.overflowButton, pressed && styles.pressed]}
      >
        <Ionicons name="ellipsis-horizontal" size={20} color={colors.charcoalMuted} />
      </Pressable>

      <Modal
        animationType="fade"
        onRequestClose={() => setMenuVisible(false)}
        transparent
        visible={menuVisible}
      >
        <View style={styles.backdrop}>
          <View accessibilityViewIsModal style={styles.sheet}>
            <Text style={styles.sheetTitle}>Recommendation options</Text>
            <Pressable
              accessibilityRole="button"
              disabled={submitting}
              onPress={() => {
                setErrorMessage(undefined);
                setReportVisible(true);
              }}
              style={({ pressed }) => [styles.menuAction, pressed && styles.pressed]}
            >
              <Ionicons name="flag-outline" size={20} color={colors.charcoal} />
              <Text style={styles.menuActionText}>Report an issue</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              disabled={submitting}
              onPress={() => void submitBlock()}
              style={({ pressed }) => [styles.menuAction, pressed && styles.pressed]}
            >
              {submitting ? (
                <ActivityIndicator size="small" color={colors.coralText} />
              ) : (
                <Ionicons name="eye-off-outline" size={20} color={colors.coralText} />
              )}
              <Text style={[styles.menuActionText, styles.blockText]}>Don&apos;t show me this again</Text>
            </Pressable>
            {errorMessage ? <Text accessibilityLiveRegion="polite" style={styles.error}>{errorMessage}</Text> : null}
            <Pressable
              accessibilityRole="button"
              disabled={submitting}
              onPress={() => setMenuVisible(false)}
              style={({ pressed }) => [styles.cancelAction, pressed && styles.pressed]}
            >
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      <Modal
        animationType="slide"
        onRequestClose={() => setReportVisible(false)}
        transparent
        visible={reportVisible}
      >
        <View style={styles.backdrop}>
          <View accessibilityViewIsModal style={[styles.sheet, styles.reportSheet]}>
            <View style={styles.reportHeader}>
              <Text style={styles.sheetTitle}>Report an issue</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close report"
                disabled={submitting}
                onPress={() => setReportVisible(false)}
                style={({ pressed }) => [styles.closeButton, pressed && styles.pressed]}
              >
                <Ionicons name="close" size={22} color={colors.charcoal} />
              </Pressable>
            </View>
            <ScrollView contentContainerStyle={styles.reasonList}>
              {RECOMMENDATION_REPORT_REASONS.map((option) => {
                const selected = option === reason;
                return (
                  <Pressable
                    accessibilityRole="radio"
                    accessibilityState={{ checked: selected }}
                    key={option}
                    onPress={() => setReason(option)}
                    style={({ pressed }) => [
                      styles.reasonOption,
                      selected && styles.reasonSelected,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Ionicons
                      name={selected ? 'radio-button-on' : 'radio-button-off'}
                      size={19}
                      color={selected ? colors.blueDark : colors.charcoalMuted}
                    />
                    <Text style={styles.reasonText}>{REPORT_REASON_LABELS[option]}</Text>
                  </Pressable>
                );
              })}
              <TextInput
                accessibilityLabel="Optional report notes"
                maxLength={500}
                multiline
                onChangeText={setNotes}
                placeholder="Optional notes"
                placeholderTextColor={colors.charcoalMuted}
                style={styles.notesInput}
                textAlignVertical="top"
                value={notes}
              />
              <Text style={styles.notesCount}>{notes.length}/500</Text>
              {errorMessage ? <Text accessibilityLiveRegion="polite" style={styles.error}>{errorMessage}</Text> : null}
              <Pressable
                accessibilityRole="button"
                disabled={submitting}
                onPress={() => void submitReport()}
                style={({ pressed }) => [styles.reportButton, pressed && styles.pressed]}
              >
                {submitting ? <ActivityIndicator size="small" color={colors.brandForeground} /> : <Text style={styles.reportButtonText}>Report</Text>}
              </Pressable>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  overflowButton: {
    alignSelf: 'flex-end',
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
  },
  pressed: { opacity: 0.65 },
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    padding: spacing.md,
    backgroundColor: 'rgba(31, 31, 35, 0.35)',
  },
  sheet: {
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.xl,
    backgroundColor: colors.surface,
  },
  reportSheet: { maxHeight: '88%' },
  sheetTitle: { ...typography.heading2, color: colors.charcoal },
  menuAction: {
    minHeight: controlHeights.secondary,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.cream,
  },
  menuActionText: { ...typography.bodyStrong, flex: 1, color: colors.charcoal },
  blockText: { color: colors.coralText },
  cancelAction: { minHeight: controlHeights.secondary, alignItems: 'center', justifyContent: 'center' },
  cancelText: { ...typography.bodyStrong, color: colors.charcoalSoft },
  error: { ...typography.caption, color: colors.coralText, textAlign: 'center' },
  reportHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  closeButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  reasonList: { gap: spacing.xs, paddingBottom: spacing.xs },
  reasonOption: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
  },
  reasonSelected: { borderColor: colors.blue, backgroundColor: colors.blueSoft },
  reasonText: { ...typography.body, flex: 1, color: colors.charcoal },
  notesInput: {
    minHeight: 92,
    marginTop: spacing.xs,
    padding: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    ...typography.body,
    color: colors.charcoal,
  },
  notesCount: { ...typography.caption, color: colors.charcoalMuted, textAlign: 'right' },
  reportButton: {
    minHeight: controlHeights.primary,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
    backgroundColor: colors.coral,
  },
  reportButtonText: { ...typography.button, color: colors.brandForeground },
});
