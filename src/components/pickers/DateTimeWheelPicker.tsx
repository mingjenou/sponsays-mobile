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
import {
  getRollingTimeMiddleIndex,
  normalizeRollingTimeIndex,
  ROLLING_TIME_CYCLE_COUNT,
  type DiscoveryDateOption,
  type DiscoveryTimeOption,
} from '@/src/features/discovery/when';
import { colors, radius, spacing, typography } from '@/src/theme';

export const DATE_TIME_WHEEL_ROW_HEIGHT = 36;
export const DATE_TIME_WHEEL_VISIBLE_ROWS = 3;
const WHEEL_VISIBLE_ROWS = DATE_TIME_WHEEL_VISIBLE_ROWS;
const WHEEL_HEIGHT = DATE_TIME_WHEEL_ROW_HEIGHT * WHEEL_VISIBLE_ROWS;
const WHEEL_VERTICAL_PADDING = DATE_TIME_WHEEL_ROW_HEIGHT;

interface WheelOption {
  key: string;
  label: string;
  accessibilityLabel: string;
}

interface RenderedWheelOption extends WheelOption {
  renderKey: string;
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

  useEffect(() => {
    if (__DEV__) console.info(`[SponSays time wheel] ${JSON.stringify({ timeOptionCount: timeOptions.length })}`);
  }, [timeOptions.length]);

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
        <WheelColumn accessibilityLabel="Time" circular disabledKeys={disabledTimeKeys} onChange={onTimeChange} options={times} selectedKey={selectedTimeKey} />
      </View>
    </View>
  );
}

function WheelColumn({
  accessibilityLabel,
  circular = false,
  disabledKeys,
  onChange,
  options,
  selectedKey,
}: {
  accessibilityLabel: 'Date' | 'Time';
  circular?: boolean;
  disabledKeys: Set<string>;
  onChange: (key: string) => void;
  options: WheelOption[];
  selectedKey: string;
}) {
  const scrollRef = useRef<ScrollViewInstance>(null);
  const dragSettleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const canonicalSelectedIndex = Math.max(0, options.findIndex((option) => option.key === selectedKey));
  const selectedIndex = circular
    ? getRollingTimeMiddleIndex(canonicalSelectedIndex, options.length)
    : canonicalSelectedIndex;
  const selected = options[canonicalSelectedIndex] ?? options[0]!;
  const renderedOptions: RenderedWheelOption[] = circular
    ? Array.from({ length: ROLLING_TIME_CYCLE_COUNT }, (_unused, cycle) =>
        options.map((option) => ({ ...option, renderKey: `${cycle}:${option.key}` }))).flat()
    : options.map((option) => ({ ...option, renderKey: option.key }));

  const scrollToIndex = (index: number, animated: boolean) => {
    scrollRef.current?.scrollTo({ y: index * DATE_TIME_WHEEL_ROW_HEIGHT, animated });
  };
  const selectIndex = (index: number) => {
    if (dragSettleTimer.current) clearTimeout(dragSettleTimer.current);
    dragSettleTimer.current = null;
    const canonicalIndex = circular
      ? normalizeRollingTimeIndex(index, options.length)
      : Math.max(0, Math.min(options.length - 1, index));
    const option = options[canonicalIndex];
    if (!option || disabledKeys.has(option.key)) {
      scrollToIndex(selectedIndex, true);
      return;
    }
    onChange(option.key);
    scrollToIndex(circular ? getRollingTimeMiddleIndex(canonicalIndex, options.length) : canonicalIndex, !circular);
  };
  const move = (direction: -1 | 1) => {
    let nextIndex = canonicalSelectedIndex + direction;
    let visited = 0;
    while (visited < options.length) {
      const canonicalIndex = circular ? normalizeRollingTimeIndex(nextIndex, options.length) : nextIndex;
      if (canonicalIndex < 0 || canonicalIndex >= options.length) return;
      const option = options[canonicalIndex];
      if (option && !disabledKeys.has(option.key)) {
        selectIndex(circular ? getRollingTimeMiddleIndex(canonicalIndex, options.length) : canonicalIndex);
        return;
      }
      nextIndex += direction;
      visited += 1;
    }
  };

  useEffect(() => { scrollToIndex(selectedIndex, false); }, [selectedIndex]);
  useEffect(() => () => {
    if (dragSettleTimer.current) clearTimeout(dragSettleTimer.current);
  }, []);
  const clearDragSettle = () => {
    if (dragSettleTimer.current) clearTimeout(dragSettleTimer.current);
    dragSettleTimer.current = null;
  };
  const settleSelection = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    clearDragSettle();
    selectIndex(Math.round(event.nativeEvent.contentOffset.y / DATE_TIME_WHEEL_ROW_HEIGHT));
  };
  const settleAfterDrag = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    clearDragSettle();
    const index = Math.round(event.nativeEvent.contentOffset.y / DATE_TIME_WHEEL_ROW_HEIGHT);
    // A gentle drag may not produce a momentum-end event. Commit its snapped
    // row after a short delay, cancelled if momentum starts in the meantime.
    dragSettleTimer.current = setTimeout(() => {
      dragSettleTimer.current = null;
      selectIndex(index);
    }, 180);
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
        onScrollEndDrag={settleAfterDrag}
        onMomentumScrollBegin={clearDragSettle}
        onMomentumScrollEnd={settleSelection}
        showsVerticalScrollIndicator={false}
        snapToInterval={DATE_TIME_WHEEL_ROW_HEIGHT}
      >
        {renderedOptions.map((option, index) => {
          const distance = Math.abs(index - selectedIndex);
          const disabled = disabledKeys.has(option.key);
          const opacity = disabled ? 0.1 : distance === 0 ? 1 : distance === 1 ? 0.55 : distance === 2 ? 0.22 : 0.08;
          return (
            <Pressable
              key={option.renderKey}
              accessible={false}
              disabled={disabled}
              hitSlop={4}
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
  headers: { flexDirection: 'row', paddingTop: spacing.xxs, paddingHorizontal: spacing.md },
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
