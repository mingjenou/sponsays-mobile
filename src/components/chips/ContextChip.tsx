import { Pressable, StyleSheet, Text } from 'react-native';
import { colors, controlHeights, radius, spacing, typography } from '@/src/theme';

interface ContextChipProps {
  label: string;
  selected: boolean;
  onPress: () => void;
  accessibilityLabel?: string;
}

export function ContextChip({
  label,
  selected,
  onPress,
  accessibilityLabel = label,
}: ContextChipProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected }}
      hitSlop={2}
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        selected && styles.selectedBlue,
        pressed && styles.pressed,
      ]}
    >
      <Text maxFontSizeMultiplier={1.5} style={[styles.label, selected && styles.selectedLabel]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    minHeight: controlHeights.compact,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  selectedBlue: { borderColor: colors.blue, backgroundColor: colors.blueSoft },
  pressed: { transform: [{ scale: 0.97 }] },
  label: { ...typography.caption, color: colors.charcoalSoft },
  selectedLabel: { color: colors.charcoal },
});
