import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, controlHeights, radius, spacing, typography } from '@/src/theme';

interface CustomFilterPillProps {
  label: string;
  onRemove: () => void;
  removeAccessibilityLabel: string;
}

export function CustomFilterPill({
  label,
  onRemove,
  removeAccessibilityLabel,
}: CustomFilterPillProps) {
  return (
    <View accessibilityLabel={`Custom filter ${label}`} style={styles.pill}>
      <Text ellipsizeMode="tail" maxFontSizeMultiplier={1.5} numberOfLines={1} style={styles.label}>
        {label}
      </Text>
      <Pressable
        accessibilityLabel={removeAccessibilityLabel}
        accessibilityRole="button"
        hitSlop={4}
        onPress={onRemove}
        style={({ pressed }) => [styles.remove, pressed && styles.pressed]}
      >
        <Ionicons name="close" size={18} color={colors.charcoalSoft} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    maxWidth: '100%',
    minHeight: controlHeights.icon,
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingLeft: spacing.md,
    borderWidth: 1,
    borderColor: colors.blue,
    borderRadius: radius.pill,
    backgroundColor: colors.blueSoft,
    overflow: 'hidden',
  },
  label: { ...typography.caption, flexShrink: 1, color: colors.charcoal },
  remove: {
    width: controlHeights.icon,
    height: controlHeights.icon,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
  },
  pressed: { backgroundColor: colors.overlay },
});
