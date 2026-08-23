import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Ionicons } from '@expo/vector-icons';
import {
  ActivityIndicator,
  Modal,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PrimaryButton } from '@/src/components/buttons/PrimaryButton';
import { TextButton } from '@/src/components/buttons/TextButton';
import { ContextChip } from '@/src/components/chips/ContextChip';
import { colors, controlHeights, radius, shadows, spacing, typography } from '@/src/theme';
import { AVAILABILITY_OPTIONS, BUDGET_OPTIONS, PARTY_SIZE_OPTIONS } from './options';
import { resolveDestination, searchDestinations } from './destinationService';
import type { DiscoveryFilters } from './types';
import {
  createTimeOptions,
  type DiscoveryDateOption,
  type DiscoveryTimeOption,
} from './when';
import {
  createZonedDateOptions,
  ensureZonedSelectionIsFuture,
  getDeviceTimeZone,
  getNearestFutureSelection,
  isZonedSelectionBeforeNextSlot,
  resolveZonedDateTime,
} from './zonedWhen';

const WHEEL_ROW_HEIGHT = 44;
const WHEEL_VISIBLE_ROWS = 5;
const WHEEL_HEIGHT = WHEEL_ROW_HEIGHT * WHEEL_VISIBLE_ROWS;
const WHEEL_VERTICAL_PADDING = WHEEL_ROW_HEIGHT * 2;

interface DiscoveryFilterModalProps {
  filters: DiscoveryFilters;
  onApply: (filters: DiscoveryFilters) => void;
  onClose: () => void;
  visible: boolean;
}

export function DiscoveryFilterModal({
  filters,
  onApply,
  onClose,
  visible,
}: DiscoveryFilterModalProps) {
  const [draft, setDraft] = useState(filters);
  const [optionAnchor, setOptionAnchor] = useState(() => new Date());
  const [destinationQuery, setDestinationQuery] = useState('');
  const [destinationOpen, setDestinationOpen] = useState(false);
  const [destinationBusy, setDestinationBusy] = useState(false);
  const [destinationMessage, setDestinationMessage] = useState<string>();
  const [suggestions, setSuggestions] = useState<Awaited<ReturnType<typeof searchDestinations>>>([]);
  const dateOptions = useMemo(
    () => createZonedDateOptions(draft.location.timeZone, optionAnchor),
    [draft.location.timeZone, optionAnchor],
  );
  const timeOptions = useMemo(() => createTimeOptions(), []);

  useEffect(() => {
    if (visible) {
      const now = new Date();
      const selection = ensureZonedSelectionIsFuture(filters.requestedLocalDate, filters.requestedLocalTime, filters.location.timeZone, now);
      setDraft({ ...filters, requestedLocalDate: selection.dateKey, requestedLocalTime: selection.timeKey, requestedDateTime: selection.requestedDateTime });
      setOptionAnchor(now);
      setDestinationOpen(false); setDestinationQuery(''); setSuggestions([]); setDestinationMessage(undefined);
    }
  }, [filters, visible]);

  useEffect(() => {
    if (!destinationOpen || destinationQuery.trim().length < 2) { setSuggestions([]); return; }
    let active = true;
    const timer = setTimeout(() => {
      setDestinationBusy(true); setDestinationMessage(undefined);
      void searchDestinations(destinationQuery).then((values) => {
        if (!active) return;
        setSuggestions(values); setDestinationBusy(false);
        if (!values.length) setDestinationMessage('No city suggestions yet. Sign in and try a broader city name.');
      });
    }, 300);
    return () => { active = false; clearTimeout(timer); };
  }, [destinationOpen, destinationQuery]);

  const selectedDateKey = draft.requestedLocalDate;
  const selectedTimeKey = draft.requestedLocalTime;
  const earliestDateKey = getNearestFutureSelection(draft.location.timeZone, optionAnchor).dateKey;
  const disabledDateKeys = useMemo(
    () => new Set(
      dateOptions
        .filter((option) => option.dateKey < earliestDateKey)
        .map((option) => option.dateKey),
    ),
    [dateOptions, earliestDateKey],
  );
  const disabledTimeKeys = useMemo(
    () => new Set(
      timeOptions
        .filter((option) =>
          isZonedSelectionBeforeNextSlot(selectedDateKey, option.timeKey, draft.location.timeZone, optionAnchor))
        .map((option) => option.timeKey),
    ),
    [draft.location.timeZone, optionAnchor, selectedDateKey, timeOptions],
  );

  const selectDate = (dateKey: string) => {
    try {
      const next = ensureZonedSelectionIsFuture(dateKey, draft.requestedLocalTime, draft.location.timeZone);
      setDraft((current) => ({ ...current, timeMode: 'FUTURE', requestedLocalDate: next.dateKey, requestedLocalTime: next.timeKey, requestedDateTime: next.requestedDateTime }));
      setDestinationMessage(undefined);
    } catch (error) { setDestinationMessage(error instanceof Error ? error.message : 'Choose another date.'); }
  };

  const selectTime = (timeKey: string) => {
    try {
      const next = ensureZonedSelectionIsFuture(draft.requestedLocalDate, timeKey, draft.location.timeZone);
      setDraft((current) => ({ ...current, timeMode: 'FUTURE', requestedLocalDate: next.dateKey, requestedLocalTime: next.timeKey, requestedDateTime: next.requestedDateTime }));
      setDestinationMessage(undefined);
    } catch (error) { setDestinationMessage(error instanceof Error ? error.message : 'Choose another time.'); }
  };

  const setLocation = (location: DiscoveryFilters['location']) => {
    try {
      const next = draft.timeMode === 'NOW'
        ? getNearestFutureSelection(location.timeZone)
        : (() => {
            const requestedDateTime = resolveZonedDateTime(draft.requestedLocalDate, draft.requestedLocalTime, location.timeZone);
            return Date.parse(requestedDateTime) < Date.now()
              ? getNearestFutureSelection(location.timeZone)
              : { dateKey: draft.requestedLocalDate, timeKey: draft.requestedLocalTime, requestedDateTime };
          })();
      setDraft((current) => ({ ...current, location, requestedLocalDate: next.dateKey, requestedLocalTime: next.timeKey, requestedDateTime: next.requestedDateTime }));
      setDestinationOpen(false); setDestinationQuery(''); setSuggestions([]); setDestinationMessage(undefined);
    } catch (error) { setDestinationMessage(error instanceof Error ? error.message : 'Choose another destination time.'); }
  };

  const chooseDestination = async (placeId: string) => {
    setDestinationBusy(true); setDestinationMessage(undefined);
    const destination = await resolveDestination(placeId);
    setDestinationBusy(false);
    if (!destination) { setDestinationMessage('I could not safely resolve that city and timezone. Try another destination.'); return; }
    setLocation(destination);
  };

  const applyDraft = () => {
    try {
      const next = ensureZonedSelectionIsFuture(draft.requestedLocalDate, draft.requestedLocalTime, draft.location.timeZone);
      onApply({ ...draft, requestedLocalDate: next.dateKey, requestedLocalTime: next.timeKey, requestedDateTime: next.requestedDateTime });
    } catch (error) { setDestinationMessage(error instanceof Error ? error.message : 'Choose a valid date and time.'); }
  };

  return (
    <Modal
      animationType="slide"
      onRequestClose={onClose}
      presentationStyle="pageSheet"
      visible={visible}
    >
      <SafeAreaView accessibilityViewIsModal style={styles.safeArea}>
        <View style={styles.header}>
          <View>
            <Text style={styles.eyebrow}>YOUR MOMENT</Text>
            <Text style={styles.title}>Filters</Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close filters"
            hitSlop={8}
            onPress={onClose}
            style={styles.closeButton}
          >
            <Ionicons name="close" size={22} color={colors.charcoal} />
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <FilterGroup label="WHEN">
            <ContextChip
              label="Now"
              selected={draft.timeMode === 'NOW'}
              onPress={() => {
                const next = getNearestFutureSelection(draft.location.timeZone);
                setDraft((current) => ({
                  ...current,
                  timeMode: 'NOW',
                  requestedLocalDate: next.dateKey,
                  requestedLocalTime: next.timeKey,
                  requestedDateTime: next.requestedDateTime,
                }));
              }}
            />
            <PairedWhenWheel
              dateOptions={dateOptions}
              disabledDateKeys={disabledDateKeys}
              disabledTimeKeys={disabledTimeKeys}
              onDateChange={selectDate}
              onTimeChange={selectTime}
              selectedDateKey={selectedDateKey}
              selectedTimeKey={selectedTimeKey}
              timeOptions={timeOptions}
            />
          </FilterGroup>

          <FilterGroup label="WHERE">
            <Pressable accessibilityRole="button" onPress={() => setLocation({ mode: 'current', label: 'Current location', timeZone: getDeviceTimeZone() })} style={[styles.whereOption, draft.location.mode === 'current' && styles.whereOptionSelected]}>
              <Ionicons name="navigate-outline" size={18} color={colors.blueDark} />
              <Text style={styles.whereText}>Current location</Text>
              {draft.location.mode === 'current' ? <Ionicons name="checkmark-circle" size={19} color={colors.blueDark} /> : null}
            </Pressable>
            {draft.location.mode === 'destination' ? (
              <Pressable accessibilityRole="button" onPress={() => setDestinationOpen(true)} style={[styles.whereOption, styles.whereOptionSelected]}>
                <Ionicons name="airplane-outline" size={18} color={colors.blueDark} />
                <View style={styles.whereCopy}><Text style={styles.whereText}>{draft.location.label}</Text><Text style={styles.whereMeta}>{draft.location.timeZone}</Text></View>
                <Ionicons name="checkmark-circle" size={19} color={colors.blueDark} />
              </Pressable>
            ) : null}
            <Pressable accessibilityRole="button" onPress={() => setDestinationOpen((current) => !current)} style={styles.destinationToggle}>
              <Text style={styles.destinationToggleText}>{draft.location.mode === 'destination' ? 'Change destination' : 'Choose another city'}</Text>
            </Pressable>
            {destinationOpen ? (
              <View style={styles.destinationSearch}>
                <TextInput accessibilityLabel="Where are you going?" autoCapitalize="words" onChangeText={setDestinationQuery} placeholder="Where are you going?" placeholderTextColor={colors.charcoalMuted} style={styles.destinationInput} value={destinationQuery} />
                {destinationBusy ? <ActivityIndicator color={colors.blueDark} /> : null}
                {suggestions.map((item) => (
                  <Pressable key={item.placeId} accessibilityRole="button" onPress={() => void chooseDestination(item.placeId)} style={styles.suggestion}>
                    <View style={styles.whereCopy}><Text style={styles.suggestionTitle}>{item.mainText}</Text>{item.secondaryText ? <Text style={styles.whereMeta}>{item.secondaryText}</Text> : null}</View>
                    <Ionicons name="chevron-forward" size={18} color={colors.charcoalMuted} />
                  </Pressable>
                ))}
                {suggestions.length ? <Text style={styles.attribution}>Suggestions · Google Maps</Text> : null}
              </View>
            ) : null}
            {destinationMessage ? <Text accessibilityLiveRegion="polite" style={styles.destinationMessage}>{destinationMessage}</Text> : null}
          </FilterGroup>

          <FilterGroup label="AVAILABLE FOR">
            {AVAILABILITY_OPTIONS.map((option) => (
              <ContextChip key={option.value} label={option.label} selected={draft.availability === option.value} onPress={() => setDraft((current) => ({ ...current, availability: option.value }))} />
            ))}
          </FilterGroup>

          <FilterGroup label="BUDGET">
            {BUDGET_OPTIONS.map((option) => (
              <ContextChip
                key={option.value}
                accent="warm"
                label={option.label}
                selected={draft.budget === option.value}
                onPress={() => setDraft((current) => ({ ...current, budget: option.value }))}
              />
            ))}
          </FilterGroup>

          <FilterGroup label="WHO">
            {PARTY_SIZE_OPTIONS.map((option) => (
              <ContextChip
                key={option.value}
                label={option.label}
                selected={draft.partySize === option.value}
                onPress={() => setDraft((current) => ({ ...current, partySize: option.value }))}
              />
            ))}
          </FilterGroup>
        </ScrollView>

        <View style={styles.actions}>
          <PrimaryButton label="APPLY" onPress={applyDraft} />
          <TextButton label="Cancel" onPress={onClose} />
        </View>
      </SafeAreaView>
    </Modal>
  );
}

function FilterGroup({
  children,
  label,
}: {
  children: ReactNode;
  label: string;
}) {
  return (
    <View style={styles.group}>
      <Text style={styles.groupLabel}>{label}</Text>
      <View style={styles.options}>{children}</View>
    </View>
  );
}

interface WheelOption {
  key: string;
  label: string;
  accessibilityLabel: string;
}

function PairedWhenWheel({
  dateOptions,
  disabledDateKeys,
  disabledTimeKeys,
  onDateChange,
  onTimeChange,
  selectedDateKey,
  selectedTimeKey,
  timeOptions,
}: {
  dateOptions: DiscoveryDateOption[];
  disabledDateKeys: Set<string>;
  disabledTimeKeys: Set<string>;
  onDateChange: (dateKey: string) => void;
  onTimeChange: (timeKey: string) => void;
  selectedDateKey: string;
  selectedTimeKey: string;
  timeOptions: DiscoveryTimeOption[];
}) {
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
    <View style={styles.whenPicker}>
      <View style={styles.wheelHeaders}>
        <Text style={styles.wheelHeader}>DATE</Text>
        <Text style={styles.wheelHeader}>TIME</Text>
      </View>
      <View style={styles.wheelViewport}>
        <View pointerEvents="none" style={styles.selectionRegion} />
        <WheelColumn
          accessibilityLabel="Date"
          disabledKeys={disabledDateKeys}
          onChange={onDateChange}
          options={dates}
          selectedKey={selectedDateKey}
        />
        <View pointerEvents="none" style={styles.wheelDivider} />
        <WheelColumn
          accessibilityLabel="Time"
          disabledKeys={disabledTimeKeys}
          onChange={onTimeChange}
          options={times}
          selectedKey={selectedTimeKey}
        />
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
    scrollRef.current?.scrollTo({ y: index * WHEEL_ROW_HEIGHT, animated });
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

  useEffect(() => {
    scrollToIndex(selectedIndex, false);
  }, [selectedIndex]);

  const settleSelection = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    selectIndex(Math.round(event.nativeEvent.contentOffset.y / WHEEL_ROW_HEIGHT));
  };

  return (
    <View
      accessible
      accessibilityActions={[{ name: 'decrement' }, { name: 'increment' }]}
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="adjustable"
      accessibilityValue={{ text: selected.accessibilityLabel }}
      onAccessibilityAction={(event) =>
        move(event.nativeEvent.actionName === 'decrement' ? -1 : 1)
      }
      style={styles.wheelColumn}
    >
      <ScrollView
        ref={scrollRef}
        accessibilityElementsHidden
        contentContainerStyle={styles.wheelContent}
        decelerationRate="fast"
        importantForAccessibility="no-hide-descendants"
        nestedScrollEnabled
        onContentSizeChange={() => scrollToIndex(selectedIndex, false)}
        onMomentumScrollEnd={settleSelection}
        showsVerticalScrollIndicator={false}
        snapToInterval={WHEEL_ROW_HEIGHT}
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
              style={({ pressed }) => [
                styles.wheelRow,
                { opacity },
                pressed && styles.wheelRowPressed,
              ]}
            >
              <Text style={[styles.wheelText, distance === 0 && styles.wheelTextSelected]}>
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.cream },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
  },
  eyebrow: { ...typography.eyebrow, color: colors.blueDark },
  title: { ...typography.heading1, color: colors.charcoal },
  closeButton: {
    width: controlHeights.icon,
    height: controlHeights.icon,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    ...shadows.card,
  },
  content: { gap: spacing.lg, padding: spacing.xl },
  group: { gap: spacing.sm },
  groupLabel: { ...typography.eyebrow, color: colors.charcoalMuted },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  whenPicker: {
    width: '100%',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    backgroundColor: colors.cream,
  },
  wheelHeaders: {
    flexDirection: 'row',
    paddingTop: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  wheelHeader: {
    ...typography.caption,
    flex: 1,
    color: colors.charcoalMuted,
    fontSize: 11,
    lineHeight: 14,
    textAlign: 'center',
  },
  wheelViewport: {
    height: WHEEL_HEIGHT,
    flexDirection: 'row',
    position: 'relative',
  },
  selectionRegion: {
    position: 'absolute',
    top: WHEEL_VERTICAL_PADDING,
    left: spacing.xs,
    right: spacing.xs,
    height: WHEEL_ROW_HEIGHT,
    borderWidth: 1,
    borderColor: colors.blue,
    borderRadius: radius.md,
    backgroundColor: colors.blueSoft,
  },
  wheelColumn: { flex: 1, height: WHEEL_HEIGHT },
  wheelContent: { paddingVertical: WHEEL_VERTICAL_PADDING },
  wheelDivider: {
    width: 1,
    height: WHEEL_ROW_HEIGHT - spacing.xs,
    position: 'absolute',
    zIndex: 1,
    top: WHEEL_VERTICAL_PADDING + spacing.xxs,
    left: '50%',
    backgroundColor: colors.blue,
    opacity: 0.35,
  },
  wheelRow: {
    height: WHEEL_ROW_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xs,
  },
  wheelRowPressed: { opacity: 0.65 },
  wheelText: { ...typography.caption, color: colors.charcoal, textAlign: 'center' },
  wheelTextSelected: { color: colors.blueDark, fontFamily: typography.heading2.fontFamily, fontWeight: '700' },
  whereOption: { width: '100%', minHeight: controlHeights.input, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.md, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, backgroundColor: colors.surface },
  whereOptionSelected: { borderColor: colors.blue, backgroundColor: colors.blueSoft },
  whereCopy: { flex: 1 },
  whereText: { ...typography.bodyStrong, flex: 1, color: colors.charcoal },
  whereMeta: { ...typography.caption, color: colors.charcoalMuted },
  destinationToggle: { minHeight: controlHeights.icon, justifyContent: 'center', paddingHorizontal: spacing.xs },
  destinationToggleText: { ...typography.bodyStrong, color: colors.blueDark },
  destinationSearch: { width: '100%', gap: spacing.xs, padding: spacing.sm, borderRadius: radius.md, backgroundColor: colors.surface },
  destinationInput: { ...typography.body, minHeight: controlHeights.input, paddingHorizontal: spacing.sm, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, color: colors.charcoal },
  suggestion: { minHeight: controlHeights.secondary, flexDirection: 'row', alignItems: 'center', paddingVertical: spacing.xs, borderBottomWidth: 1, borderBottomColor: colors.border },
  suggestionTitle: { ...typography.bodyStrong, color: colors.charcoal },
  attribution: { ...typography.caption, color: colors.charcoalMuted, fontSize: 9, textAlign: 'right' },
  destinationMessage: { ...typography.caption, width: '100%', color: colors.charcoalSoft },
  actions: { gap: spacing.xs, padding: spacing.xl, paddingTop: spacing.sm },
});
