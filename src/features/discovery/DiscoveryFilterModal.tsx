import { useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from 'react';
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
import { AVAILABILITY_OPTIONS, BUDGET_OPTIONS, normalizeDiscoveryAvailability, PARTY_SIZE_OPTIONS } from './options';
import { resolveDestination, searchDestinations } from './destinationService';
import {
  createDestinationUiState,
  destinationResolutionMessage,
  destinationUiReducer,
  getDestinationApplyError,
  getLocationForDestinationApply,
  isDestinationApplyBlocked,
} from './destinationSelection';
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
  const [destinationEditorOpen, setDestinationEditorOpen] = useState(false);
  const [destinationState, dispatchDestination] = useReducer(
    destinationUiReducer,
    filters.location,
    createDestinationUiState,
  );
  const [filterMessage, setFilterMessage] = useState<string>();
  const destinationResolutionId = useRef(0);
  const dateOptions = useMemo(
    () => createZonedDateOptions(draft.location.timeZone, optionAnchor),
    [draft.location.timeZone, optionAnchor],
  );
  const timeOptions = useMemo(() => createTimeOptions(), []);

  useEffect(() => {
    if (visible) {
      const now = new Date();
      const selection = ensureZonedSelectionIsFuture(filters.requestedLocalDate, filters.requestedLocalTime, filters.location.timeZone, now);
      setDraft({ ...filters, availability: normalizeDiscoveryAvailability(filters.availability), requestedLocalDate: selection.dateKey, requestedLocalTime: selection.timeKey, requestedDateTime: selection.requestedDateTime });
      setOptionAnchor(now);
      destinationResolutionId.current += 1;
      setDestinationEditorOpen(false);
      dispatchDestination({ type: 'RESET', location: filters.location });
      setFilterMessage(undefined);
    }
  }, [filters, visible]);

  useEffect(() => {
    if (!destinationEditorOpen || destinationState.inputText.trim().length < 2) return;
    let active = true;
    const timer = setTimeout(() => {
      dispatchDestination({ type: 'SEARCH_STARTED' });
      void searchDestinations(destinationState.inputText).then((result) => {
        if (!active) return;
        if (result.ok) {
          if (__DEV__) {
            const firstLabel = result.value[0]?.label ?? 'none';
            console.info(`[destination] suggestions returned count=${result.value.length} first=${firstLabel}`);
          }
          dispatchDestination({ type: 'SEARCH_SUCCEEDED', suggestions: result.value });
        } else {
          dispatchDestination({ type: 'FAILED', code: result.code, message: result.message });
        }
      });
    }, 300);
    return () => { active = false; clearTimeout(timer); };
  }, [destinationEditorOpen, destinationState.inputText]);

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
      setFilterMessage(undefined);
    } catch (error) { setFilterMessage(error instanceof Error ? error.message : 'Choose another date.'); }
  };

  const selectTime = (timeKey: string) => {
    try {
      const next = ensureZonedSelectionIsFuture(draft.requestedLocalDate, timeKey, draft.location.timeZone);
      setDraft((current) => ({ ...current, timeMode: 'FUTURE', requestedLocalDate: next.dateKey, requestedLocalTime: next.timeKey, requestedDateTime: next.requestedDateTime }));
      setFilterMessage(undefined);
    } catch (error) { setFilterMessage(error instanceof Error ? error.message : 'Choose another time.'); }
  };

  const setLocation = (location: DiscoveryFilters['location']): boolean => {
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
      setFilterMessage(undefined);
      return true;
    } catch (error) {
      setFilterMessage(error instanceof Error ? error.message : 'Choose another destination time.');
      return false;
    }
  };

  const chooseDestination = async (suggestion: (typeof destinationState.suggestions)[number]) => {
    const resolutionId = destinationResolutionId.current + 1;
    destinationResolutionId.current = resolutionId;
    dispatchDestination({ type: 'RESOLVE_STARTED', suggestion });
    if (__DEV__) console.info(`[destination] suggestion selected label=${suggestion.label} placeId=${suggestion.placeId.slice(0, 8)}…`);
    if (__DEV__) console.info(`[destination] resolving place placeId=${suggestion.placeId.slice(0, 8)}…`);
    const result = await resolveDestination(suggestion.placeId);
    if (destinationResolutionId.current !== resolutionId) return;
    if (!result.ok) {
      dispatchDestination({
        type: 'FAILED',
        code: result.code,
        message: destinationResolutionMessage(result.code, suggestion.label, result.message),
      });
      return;
    }
    if (__DEV__) console.info(`[destination] client validation passed label=${result.value.label} mode=${result.value.mode}`);
    if (__DEV__) console.info(`[destination] place resolved label=${result.value.label} placeId=${result.value.placeId.slice(0, 8)}…`);
    if (__DEV__) console.info(`[destination] timezone resolved label=${result.value.label} timezone=${result.value.timeZone}`);
    if (!setLocation(result.value)) {
      dispatchDestination({
        type: 'FAILED',
        code: 'INVALID_DESTINATION',
        message: 'That destination time could not be prepared safely. Choose another time.',
      });
      return;
    }
    dispatchDestination({ type: 'RESOLVE_SUCCEEDED', destination: result.value });
    setDestinationEditorOpen(false);
    if (__DEV__) console.info(`[destination] draft updated label=${result.value.label} timezone=${result.value.timeZone} mode=destination`);
  };

  const changeDestinationQuery = (value: string) => {
    destinationResolutionId.current += 1;
    dispatchDestination({ type: 'INPUT_CHANGED', value });
  };

  const cancelDestinationChange = () => {
    destinationResolutionId.current += 1;
    dispatchDestination({ type: 'CANCEL_CHANGE' });
    setDestinationEditorOpen(false);
  };

  const chooseCurrentLocation = () => {
    destinationResolutionId.current += 1;
    const current = { mode: 'current', label: 'Current location', timeZone: getDeviceTimeZone() } as const;
    if (!setLocation(current)) return;
    dispatchDestination({ type: 'CURRENT_SELECTED' });
    setDestinationEditorOpen(false);
  };

  const applyDraft = () => {
    const destinationError = getDestinationApplyError(destinationState, draft.location);
    if (destinationError) {
      setFilterMessage(destinationError);
      return;
    }
    try {
      const appliedLocation = getLocationForDestinationApply(destinationState, draft.location);
      const next = ensureZonedSelectionIsFuture(draft.requestedLocalDate, draft.requestedLocalTime, appliedLocation.timeZone);
      if (__DEV__) console.info(`[destination] applied label=${appliedLocation.label} timezone=${appliedLocation.timeZone} mode=${appliedLocation.mode}`);
      onApply({ ...draft, location: appliedLocation, requestedLocalDate: next.dateKey, requestedLocalTime: next.timeKey, requestedDateTime: next.requestedDateTime });
    } catch (error) { setFilterMessage(error instanceof Error ? error.message : 'Choose a valid date and time.'); }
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
            <Pressable accessibilityRole="button" onPress={chooseCurrentLocation} style={[styles.whereOption, draft.location.mode === 'current' && !destinationState.resolvedDestination && styles.whereOptionSelected]}>
              <Ionicons name="navigate-outline" size={18} color={colors.blueDark} />
              <Text style={styles.whereText}>Current location</Text>
              {draft.location.mode === 'current' && !destinationState.resolvedDestination ? <Ionicons name="checkmark-circle" size={19} color={colors.blueDark} /> : null}
            </Pressable>
            {destinationState.resolvedDestination ? (
              <Pressable accessibilityRole="button" onPress={() => setDestinationEditorOpen(true)} style={[styles.whereOption, styles.whereOptionSelected]}>
                <Ionicons name="airplane-outline" size={18} color={colors.blueDark} />
                <View style={styles.whereCopy}>
                  <Text style={styles.selectedLabel}>✓ {destinationState.resolvedDestination.label}</Text>
                  <Text style={styles.whereMeta}>{destinationState.resolvedDestination.timeZone}</Text>
                </View>
                <Ionicons name="checkmark-circle" size={19} color={colors.blueDark} />
              </Pressable>
            ) : null}
            <Pressable
              accessibilityRole="button"
              onPress={() => destinationEditorOpen ? cancelDestinationChange() : setDestinationEditorOpen(true)}
              style={styles.destinationToggle}
            >
              <Text style={styles.destinationToggleText}>
                {destinationEditorOpen ? 'Cancel change' : destinationState.resolvedDestination ? 'Change destination' : 'Choose another city'}
              </Text>
            </Pressable>
            {destinationEditorOpen ? (
              <View style={styles.destinationSearch}>
                <TextInput accessibilityLabel="Where are you going?" autoCapitalize="words" onChangeText={changeDestinationQuery} placeholder="Where are you going?" placeholderTextColor={colors.charcoalMuted} style={styles.destinationInput} value={destinationState.inputText} />
                {destinationState.status === 'SEARCHING' || destinationState.status === 'RESOLVING'
                  ? <ActivityIndicator color={colors.blueDark} />
                  : null}
                {destinationState.suggestions.map((item) => (
                  <Pressable key={item.placeId} accessibilityRole="button" onPress={() => void chooseDestination(item)} style={styles.suggestion}>
                    <View style={styles.whereCopy}><Text style={styles.suggestionTitle}>{item.mainText}</Text>{item.secondaryText ? <Text style={styles.whereMeta}>{item.secondaryText}</Text> : null}</View>
                    <Ionicons name="chevron-forward" size={18} color={colors.charcoalMuted} />
                  </Pressable>
                ))}
                {destinationState.suggestions.length ? <Text style={styles.attribution}>Suggestions · Google Maps</Text> : null}
              </View>
            ) : null}
            {destinationState.message ? <Text accessibilityLiveRegion="polite" style={styles.destinationMessage}>{destinationState.message}</Text> : null}
            {filterMessage ? <Text accessibilityLiveRegion="polite" style={styles.destinationMessage}>{filterMessage}</Text> : null}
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
          <PrimaryButton
            disabled={isDestinationApplyBlocked(destinationState, draft.location)}
            label="APPLY"
            loading={destinationState.status === 'RESOLVING'}
            onPress={applyDraft}
          />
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
  selectedLabel: { ...typography.bodyStrong, color: colors.charcoal },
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
