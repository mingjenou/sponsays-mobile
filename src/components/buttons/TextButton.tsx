import { Pressable, StyleSheet, Text } from 'react-native';
import { colors, controlHeights, radius, spacing, typography } from '@/src/theme';

interface TextButtonProps {
  label: string;
  onPress: () => void;
  disabled?: boolean;
}

export function TextButton({ label, onPress, disabled = false }: TextButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.button, pressed && styles.pressed, disabled && styles.disabled]}
    >
      <Text maxFontSizeMultiplier={1.5} style={styles.label}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { minHeight: controlHeights.secondary, paddingHorizontal: spacing.md, justifyContent: 'center', borderRadius: radius.md },
  pressed: { backgroundColor: colors.overlay },
  disabled: { opacity: 0.4 },
  label: { ...typography.bodyStrong, color: colors.charcoalSoft, textAlign: 'center' },
});
