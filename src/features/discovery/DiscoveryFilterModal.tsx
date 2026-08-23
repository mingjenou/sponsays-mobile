import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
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
import { SafeAreaView } from 'react-native-safe-area-context';
import { PrimaryButton } from '@/src/components/buttons/PrimaryButton';
import { TextButton } from '@/src/components/buttons/TextButton';
import { ContextChip } from '@/src/components/chips/ContextChip';
import { DateTimeWheelPicker } from '@/src/components/pickers/DateTimeWheelPicker';
import { colors, controlHeights, radius, shadows, spacing, typography } from '@/src/theme';
import { AVAILABILITY_OPTIONS, BUDGET_OPTIONS, PARTY_SIZE_OPTIONS } from './options';
import { resolveDestination, searchDestinations } from './destinationService';
import { validateDestinationApply } from './destinationSelection';
import type { DiscoveryFilters } from './types';
import { createTimeOptions } from './when';
import {
  createZonedDateOptions,
  ensureZonedSelectionIsFuture,
  getDeviceTimeZone,
  getNearestFutureSelection,
  isZonedSelectionBeforeNextSlot,
  resolveZonedDateTime,
} from './zonedWhen';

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
  const [destinationRequiresSelection, setDestinationRequiresSelection] = useState(false);
  const [destinationMessage, setDestinationMessage] = useState<string>();
  const destinationResolutionId = useRef(0);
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
      destinationResolutionId.current += 1;
      setDestinationOpen(false); setDestinationQuery(''); setSuggestions([]); setDestinationMessage(undefined);
      setDestinationBusy(false); setDestinationRequiresSelection(false);
    }
  }, [filters, visible]);

  useEffect(() => {
    if (!destinationOpen || destinationQuery.trim().length < 2) {
      setSuggestions([]);
      setDestinationBusy(false);
      return;
    }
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
      setDestinationBusy(false); setDestinationRequiresSelection(false);
    } catch (error) { setDestinationMessage(error instanceof Error ? error.message : 'Choose another destination time.'); }
  };

  const chooseDestination = async (placeId: string) => {
    const resolutionId = destinationResolutionId.current + 1;
    destinationResolutionId.current = resolutionId;
    setDestinationBusy(true); setDestinationMessage(undefined);
    const destination = await resolveDestination(placeId);
    if (destinationResolutionId.current !== resolutionId) return;
    setDestinationBusy(false);
    if (!destination) { setDestinationMessage("We couldn't confirm that destination. Choose another result."); return; }
    setLocation(destination);
  };

  const changeDestinationQuery = (value: string) => {
    destinationResolutionId.current += 1;
    setDestinationQuery(value);
    setDestinationBusy(false);
    setDestinationRequiresSelection(Boolean(value.trim()));
    setDestinationMessage(undefined);
    setSuggestions([]);
  };

  const chooseCurrentLocation = () => {
    destinationResolutionId.current += 1;
    setDestinationRequiresSelection(false);
    setLocation({ mode: 'current', label: 'Current location', timeZone: getDeviceTimeZone() });
  };

  const applyDraft = () => {
    const destinationError = validateDestinationApply({
      destinationBusy,
      destinationQuery,
      destinationRequiresSelection,
    });
    if (destinationError) {
      setDestinationMessage(destinationError);
      return;
    }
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
            <DateTimeWheelPicker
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
            <Pressable accessibilityRole="button" onPress={chooseCurrentLocation} style={[styles.whereOption, draft.location.mode === 'current' && !destinationRequiresSelection && styles.whereOptionSelected]}>
              <Ionicons name="navigate-outline" size={18} color={colors.blueDark} />
              <Text style={styles.whereText}>Current location</Text>
              {draft.location.mode === 'current' && !destinationRequiresSelection ? <Ionicons name="checkmark-circle" size={19} color={colors.blueDark} /> : null}
            </Pressable>
            {draft.location.mode === 'destination' && !destinationRequiresSelection ? (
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
                <TextInput accessibilityLabel="Where are you going?" autoCapitalize="words" onChangeText={changeDestinationQuery} placeholder="Where are you going?" placeholderTextColor={colors.charcoalMuted} style={styles.destinationInput} value={destinationQuery} />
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
          <PrimaryButton label="APPLY" loading={destinationBusy} onPress={applyDraft} />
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
