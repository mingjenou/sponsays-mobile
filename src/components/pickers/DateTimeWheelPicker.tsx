import { useEffect, useRef } from 'react';
import {
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type { DiscoveryDateOption, DiscoveryTimeOption } from '@/src/features/discovery/when';
import { colors, radius, spacing, typography } from '@/src/theme';

export const DATE_TIME_WHEEL_ROW_HEIGHT = 44;
const WHEEL_VISIBLE_ROWS = 5;
const WHEEL_HEIGHT = DATE_TIME_WHEEL_ROW_HEIGHT * WHEEL_VISIBLE_ROWS;
const WHEEL_VERTICAL_PADDING = DATE_TIME_WHEEL_ROW_HEIGHT * 2;

interface WheelOption {
  key: string;
  label: string;
  accessibilityLabel: string;
}

export interface DateTimeWheelPickerProps {
  dateOptions: DiscoveryDateOption[];
  disabledDateKeys: Set<string>;
  disabledTimeKeys: Set<string>;
  onDateChange: (dateKey: string) => void;
  onTimeChange: (timeKey: string) => void;
  selectedDateKey: string;
  selectedTimeKey: string;
  timeOptions: DiscoveryTimeOption[];
}

export function DateTimeWheelPicker({
  dateOptions,
  disabledDateKeys,
  disabledTimeKeys,
  onDateChange,
  onTimeChange,
  selectedDateKey,
  selectedTimeKey,
  timeOptions,
}: DateTimeWheelPickerProps) {
  const dates: WheelOption[] = dateOptions.map((option) => ({
    key: option.dateKey,
    label: option.label,
    accessibilityLabel: option.accessibilityLabel,
  }));
  const times: WheelOption[] = timeOptions.map((option) => ({
    key: option.timeKey,
    label: option.label,
    accessibilityLabel: option.label,
  }));

  return (
    <View style={styles.picker}>
      <View style={styles.headers}>
        <Text style={styles.header}>DATE</Text>
        <Text style={styles.header}>TIME</Text>
      </View>
      <View style={styles.viewport}>
        <View pointerEvents="none" style={styles.selectionRegion} />
        <WheelColumn accessibilityLabel="Date" disabledKeys={disabledDateKeys} onChange={onDateChange} options={dates} selectedKey={selectedDateKey} />
        <View pointerEvents="none" style={styles.divider} />
        <WheelColumn accessibilityLabel="Time" disabledKeys={disabledTimeKeys} onChange={onTimeChange} options={times} selectedKey={selectedTimeKey} />
      </View>
    </View>
  );
}

function WheelColumn({
  accessibilityLabel,
  disabledKeys,
  onChange,
  options,
  selectedKey,
}: {
  accessibilityLabel: 'Date' | 'Time';
  disabledKeys: Set<string>;
  onChange: (key: string) => void;
  options: WheelOption[];
  selectedKey: string;
}) {
  const scrollRef = useRef<ScrollView>(null);
  const selectedIndex = Math.max(0, options.findIndex((option) => option.key === selectedKey));
  const selected = options[selectedIndex] ?? options[0]!;

  const scrollToIndex = (index: number, animated: boolean) => {
    scrollRef.current?.scrollTo({ y: index * DATE_TIME_WHEEL_ROW_HEIGHT, animated });
  };
  const selectIndex = (index: number) => {
    const boundedIndex = Math.max(0, Math.min(options.length - 1, index));
    const option = options[boundedIndex];
    if (!option || disabledKeys.has(option.key)) {
      scrollToIndex(selectedIndex, true);
      return;
    }
    onChange(option.key);
    scrollToIndex(boundedIndex, true);
  };
  const move = (direction: -1 | 1) => {
    let nextIndex = selectedIndex + direction;
    while (nextIndex >= 0 && nextIndex < options.length) {
      const option = options[nextIndex];
      if (option && !disabledKeys.has(option.key)) {
        selectIndex(nextIndex);
        return;
      }
      nextIndex += direction;
    }
  };

  useEffect(() => { scrollToIndex(selectedIndex, false); }, [selectedIndex]);
  const settleSelection = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    selectIndex(Math.round(event.nativeEvent.contentOffset.y / DATE_TIME_WHEEL_ROW_HEIGHT));
  };

  return (
    <View
      accessible
      accessibilityActions={[{ name: 'decrement' }, { name: 'increment' }]}
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="adjustable"
      accessibilityValue={{ text: selected.accessibilityLabel }}
      onAccessibilityAction={(event) => move(event.nativeEvent.actionName === 'decrement' ? -1 : 1)}
      style={styles.column}
    >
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
        snapToInterval={DATE_TIME_WHEEL_ROW_HEIGHT}
      >
        {options.map((option, index) => {
          const distance = Math.abs(index - selectedIndex);
          const disabled = disabledKeys.has(option.key);
          const opacity = disabled ? 0.1 : distance === 0 ? 1 : distance === 1 ? 0.55 : distance === 2 ? 0.22 : 0.08;
          return (
            <Pressable
              key={option.key}
              accessible={false}
              disabled={disabled}
              onPress={() => selectIndex(index)}
              style={({ pressed }) => [styles.row, { opacity }, pressed && styles.rowPressed]}
            >
              <Text style={[styles.text, distance === 0 && styles.textSelected]}>{option.label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  picker: { width: '100%', overflow: 'hidden', borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg, backgroundColor: colors.cream },
  headers: { flexDirection: 'row', paddingTop: spacing.sm, paddingHorizontal: spacing.md },
  header: { ...typography.caption, flex: 1, color: colors.charcoalMuted, fontSize: 11, lineHeight: 14, textAlign: 'center' },
  viewport: { height: WHEEL_HEIGHT, flexDirection: 'row', position: 'relative' },
  selectionRegion: { position: 'absolute', top: WHEEL_VERTICAL_PADDING, left: spacing.xs, right: spacing.xs, height: DATE_TIME_WHEEL_ROW_HEIGHT, borderWidth: 1, borderColor: colors.blue, borderRadius: radius.md, backgroundColor: colors.blueSoft },
  column: { flex: 1, height: WHEEL_HEIGHT },
  content: { paddingVertical: WHEEL_VERTICAL_PADDING },
  divider: { width: 1, height: DATE_TIME_WHEEL_ROW_HEIGHT - spacing.xs, position: 'absolute', zIndex: 1, top: WHEEL_VERTICAL_PADDING + spacing.xxs, left: '50%', backgroundColor: colors.blue, opacity: 0.35 },
  row: { height: DATE_TIME_WHEEL_ROW_HEIGHT, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.xs },
  rowPressed: { opacity: 0.65 },
  text: { ...typography.caption, color: colors.charcoal, textAlign: 'center' },
  textSelected: { color: colors.blueDark, fontFamily: typography.heading2.fontFamily, fontWeight: '700' },
});
