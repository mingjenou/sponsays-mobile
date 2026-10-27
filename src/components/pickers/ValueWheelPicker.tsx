import { useEffect, useRef } from 'react';
import {
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewInstance,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { colors, radius, spacing, typography } from '@/src/theme';
import { shouldNotifyValueWheelChange } from './valueWheelSelection';

export const VALUE_WHEEL_ROW_HEIGHT = 44;
const VISIBLE_ROWS = 3;
const WHEEL_HEIGHT = VALUE_WHEEL_ROW_HEIGHT * VISIBLE_ROWS;

export interface ValueWheelOption {
  value: number;
  label: string;
  accessibilityLabel?: string;
}

interface ValueWheelPickerProps {
  accessibilityLabel: string;
  onChange: (value: number) => void;
  options: readonly ValueWheelOption[];
  selectedValue: number;
}

export function ValueWheelPicker({
  accessibilityLabel,
  onChange,
  options,
  selectedValue,
}: ValueWheelPickerProps) {
  const scrollRef = useRef<ScrollViewInstance>(null);
  const lastNotifiedValue = useRef(selectedValue);
  const selectedIndex = Math.max(0, options.findIndex(({ value }) => value === selectedValue));
  const selected = options[selectedIndex] ?? options[0];

  const scrollToIndex = (index: number, animated: boolean) => {
    scrollRef.current?.scrollTo({ y: index * VALUE_WHEEL_ROW_HEIGHT, animated });
  };
  const selectIndex = (index: number) => {
    const boundedIndex = Math.max(0, Math.min(options.length - 1, index));
    const option = options[boundedIndex];
    if (!option) return;
    if (!shouldNotifyValueWheelChange(lastNotifiedValue.current, option.value)) return;
    lastNotifiedValue.current = option.value;
    onChange(option.value);
    scrollToIndex(boundedIndex, true);
  };
  const move = (direction: -1 | 1) => selectIndex(selectedIndex + direction);

  useEffect(() => {
    lastNotifiedValue.current = selectedValue;
    scrollToIndex(selectedIndex, false);
  }, [selectedIndex, selectedValue]);

  const settleSelection = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    selectIndex(Math.round(event.nativeEvent.contentOffset.y / VALUE_WHEEL_ROW_HEIGHT));
  };

  return (
    <View
      accessible
      accessibilityActions={[{ name: 'decrement' }, { name: 'increment' }]}
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="adjustable"
      accessibilityValue={{ text: selected?.accessibilityLabel ?? selected?.label ?? '' }}
      onAccessibilityAction={(event) => move(event.nativeEvent.actionName === 'decrement' ? -1 : 1)}
      style={styles.picker}
    >
      <View pointerEvents="none" style={styles.selectionRegion} />
      <ScrollView
        ref={scrollRef}
        accessibilityElementsHidden
        contentContainerStyle={styles.content}
        decelerationRate="fast"
        importantForAccessibility="no-hide-descendants"
        nestedScrollEnabled
        onContentSizeChange={() => scrollToIndex(selectedIndex, false)}
        onMomentumScrollEnd={settleSelection}
        showsVerticalScrollIndicator={false}
        snapToInterval={VALUE_WHEEL_ROW_HEIGHT}
      >
        {options.map((option, index) => {
          const distance = Math.abs(index - selectedIndex);
          const opacity = distance === 0 ? 1 : distance === 1 ? 0.55 : distance === 2 ? 0.22 : 0.08;
          return (
            <Pressable
              key={option.value}
              accessible={false}
              onPress={() => selectIndex(index)}
              style={({ pressed }) => [styles.row, { opacity }, pressed && styles.pressed]}
            >
              <Text style={[styles.label, distance === 0 && styles.selectedLabel]}>{option.label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  picker: {
    width: '100%',
    height: WHEEL_HEIGHT,
    position: 'relative',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    backgroundColor: colors.cream,
  },
  selectionRegion: {
    position: 'absolute',
    top: VALUE_WHEEL_ROW_HEIGHT,
    left: spacing.xs,
    right: spacing.xs,
    height: VALUE_WHEEL_ROW_HEIGHT,
    borderWidth: 1,
    borderColor: colors.blue,
    borderRadius: radius.md,
    backgroundColor: colors.blueSoft,
  },
  content: { paddingVertical: VALUE_WHEEL_ROW_HEIGHT },
  row: { height: VALUE_WHEEL_ROW_HEIGHT, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.md },
  pressed: { opacity: 0.65 },
  label: { ...typography.bodySmall, color: colors.charcoal, textAlign: 'center' },
  selectedLabel: { ...typography.bodyStrong, color: colors.blueDark },
});
