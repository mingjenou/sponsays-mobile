import { useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from 'react';
import { Ionicons } from '@expo/vector-icons';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '@/src/features/auth/useAuth';
import { PrimaryButton } from '@/src/components/buttons/PrimaryButton';
import { TextButton } from '@/src/components/buttons/TextButton';
import { ContextChip } from '@/src/components/chips/ContextChip';
import { CustomFilterPill } from '@/src/components/chips/CustomFilterPill';
import { DateTimeWheelPicker } from '@/src/components/pickers/DateTimeWheelPicker';
import { ValueWheelPicker } from '@/src/components/pickers/ValueWheelPicker';
import { colors, controlHeights, radius, shadows, spacing, typography } from '@/src/theme';
import { AGE_OPTIONS, AVAILABILITY_OPTIONS, BUDGET_OPTIONS, normalizeDiscoveryAvailability, PARTY_SIZE_OPTIONS } from './options';
import { resolveDestination, searchDestinations } from './destinationService';
import { findNativeCity } from './nativeCity';
import { withRequestTimeout } from '@/src/services/supabase/service';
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
  changeFilterLocation,
  commitDiscoveryFilterDraft,
  createDiscoveryFilterDraft,
  CUSTOM_AVAILABILITY_OPTIONS,
  CUSTOM_BUDGET_OPTIONS,
  CUSTOM_PARTY_OPTIONS,
  getCustomFilterPills,
  removeCustomAvailability,
  removeCustomDestination,
  removeCustomMaximumBudget,
  removeCustomPartyCount,
  removeCustomTime,
  selectPresetAvailability,
  selectPresetBudget,
  selectPresetPartySize,
  setCustomAvailability,
  setCustomMaximumBudget,
  setCustomPartyCount,
} from './customFilters';
import {
  createZonedDateOptions,
  ensureZonedSelectionIsFuture,
  getNearestFutureSelection,
  isZonedSelectionBeforeNextSlot,
} from './zonedWhen';

type ExpandedCustomEditor = 'where' | 'availability' | 'budget' | 'party';

interface DiscoveryFilterModalProps {
  filters: DiscoveryFilters;
  applyLabel?: string;
  onApply: (filters: DiscoveryFilters) => void;
  onClose: () => void;
  presentation?: 'page' | 'map-overlay';
  visible: boolean;
}

const createVisibleDiscoveryFilterDraft = (
  visible: boolean,
  filters: DiscoveryFilters,
) => {
  if (!visible) {
    return;
  }
  return createDiscoveryFilterDraft(filters);
};

export function DiscoveryFilterModal({
  filters,
  applyLabel = 'APPLY',
  onApply,
  onClose,
  presentation = 'page',
  visible,
}: DiscoveryFilterModalProps) {
  const { user, ensureGuest } = useAuth();
  const [optionAnchor] = useState(() => new Date());
  const [draft, setDraft] = useState(() => {
    const initialDraft = createVisibleDiscoveryFilterDraft(visible, filters)
      ?? createDiscoveryFilterDraft(filters);
    const selection = ensureZonedSelectionIsFuture(
      filters.requestedLocalDate,
      filters.requestedLocalTime,
      filters.location.timeZone,
      optionAnchor,
    );
    return {
      ...initialDraft,
      availability: normalizeDiscoveryAvailability(filters.availability),
      requestedLocalDate: selection.dateKey,
      requestedLocalTime: selection.timeKey,
      requestedDateTime: selection.requestedDateTime,
    };
  });
  const [expandedEditor, setExpandedEditor] = useState<ExpandedCustomEditor>();
  const [destinationState, dispatchDestination] = useReducer(
    destinationUiReducer,
    filters.location,
    createDestinationUiState,
  );
  const [filterMessage, setFilterMessage] = useState<string>();
  const destinationResolutionId = useRef(0);
  const applyInFlight = useRef(false);
  const destinationEditorOpen = expandedEditor === 'where';
  const dateOptions = useMemo(
    () => createZonedDateOptions(draft.location.timeZone, optionAnchor),
    [draft.location.timeZone, optionAnchor],
  );
  const timeOptions = useMemo(() => createTimeOptions(), []);

  useEffect(() => () => {
    destinationResolutionId.current += 1;
  }, []);

  useEffect(() => {
    if (!visible || !destinationEditorOpen || destinationState.inputText.trim().length < 2) return;
    let active = true;
    const timer = setTimeout(() => {
      dispatchDestination({ type: 'SEARCH_STARTED' });
      const search = async () => {
        if (!user?.id) {
          const guest = await ensureGuest();
          if (active && guest.error) {
            dispatchDestination({ type: 'FAILED', code: 'UNAUTHENTICATED', message: guest.error.message });
          }
          // Wait for the authenticated render before sending any destination text.
          return;
        }
        const result = await searchDestinations(destinationState.inputText);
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
      };
      void search();
    }, 300);
    return () => { active = false; clearTimeout(timer); };
  }, [destinationEditorOpen, destinationState.inputText, ensureGuest, user?.id, visible]);

  const selectedDateKey = draft.requestedLocalDate;
  const selectedTimeKey = draft.requestedLocalTime;
  const customPills = getCustomFilterPills(draft);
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
      setDraft(changeFilterLocation(draft, location));
      setFilterMessage(undefined);
      return true;
    } catch (error) {
      setFilterMessage(error instanceof Error ? error.message : 'Choose another destination time.');
      return false;
    }
  };

  const searchNativeCity = async () => {
    if (!user || Platform.OS !== 'ios' || destinationState.status !== 'ERROR') return;
    const id = ++destinationResolutionId.current;
    const isCurrent = () => id === destinationResolutionId.current;
    dispatchDestination({ type: 'SEARCH_STARTED' });
    const lookup = async () => findNativeCity(destinationState.inputText, await import('expo-location'), isCurrent);
    const city = await withRequestTimeout(lookup(), 'ios-city').catch(() => undefined);
    if (!isCurrent()) return;
    destinationResolutionId.current += 1;
    if (city) dispatchDestination({ type: 'SEARCH_SUCCEEDED', suggestions: [city] });
    else dispatchDestination({
      type: 'FAILED', code: 'SUGGEST_FAILED',
      message: 'Couldn’t confirm the city and its time zone. Try the full city and country.',
    });
  };

  const chooseDestination = async (suggestion: (typeof destinationState.suggestions)[number]) => {
    const resolutionId = destinationResolutionId.current + 1;
    destinationResolutionId.current = resolutionId;
    dispatchDestination({ type: 'RESOLVE_STARTED', suggestion });
    if (__DEV__) console.info(`[destination] suggestion selected label=${suggestion.label} placeId=${suggestion.placeId.slice(0, 8)}…`);
    if (__DEV__) console.info(`[destination] resolving place placeId=${suggestion.placeId.slice(0, 8)}…`);
    const result = suggestion.nativeCity
      ? { ok: true as const, value: suggestion.nativeCity }
      : await resolveDestination(suggestion.placeId);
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
    setExpandedEditor(undefined);
    if (__DEV__) console.info(`[destination] draft updated label=${result.value.label} timezone=${result.value.timeZone} mode=destination`);
  };

  const changeDestinationQuery = (value: string) => {
    destinationResolutionId.current += 1;
    dispatchDestination({ type: 'INPUT_CHANGED', value });
  };

  const cancelDestinationChange = () => {
    destinationResolutionId.current += 1;
    dispatchDestination({ type: 'CANCEL_CHANGE' });
    setExpandedEditor(undefined);
  };

  const chooseCurrentLocation = () => {
    destinationResolutionId.current += 1;
    try {
      setDraft(removeCustomDestination(draft));
      dispatchDestination({ type: 'CURRENT_SELECTED' });
      setExpandedEditor(undefined);
      setFilterMessage(undefined);
    } catch (error) {
      setFilterMessage(error instanceof Error ? error.message : 'Return to current location and try again.');
    }
  };

  const toggleCustomEditor = (editor: ExpandedCustomEditor) => {
    const nextEditor = expandedEditor === editor ? undefined : editor;
    if (expandedEditor === 'where' && nextEditor !== 'where') {
      destinationResolutionId.current += 1;
      dispatchDestination({ type: 'CANCEL_CHANGE' });
    }
    if (nextEditor === 'availability' && draft.customAvailabilityMinutes === undefined) {
      setDraft((current) => setCustomAvailability(current, 45));
    }
    if (nextEditor === 'budget' && draft.customMaximumBudgetDollars === undefined) {
      setDraft((current) => setCustomMaximumBudget(current, 50));
    }
    if (nextEditor === 'party' && draft.customPartyCount === undefined) {
      setDraft((current) => setCustomPartyCount(current, 6));
    }
    setExpandedEditor(nextEditor);
  };

  const applyDraft = () => {
    if (applyInFlight.current) return;
    const destinationError = getDestinationApplyError(destinationState, draft.location);
    if (destinationError) {
      setFilterMessage(destinationError);
      return;
    }
    try {
      const appliedLocation = getLocationForDestinationApply(destinationState, draft.location);
      const next = ensureZonedSelectionIsFuture(draft.requestedLocalDate, draft.requestedLocalTime, appliedLocation.timeZone);
      if (__DEV__) console.info(`[destination] applied label=${appliedLocation.label} timezone=${appliedLocation.timeZone} mode=${appliedLocation.mode}`);
      applyInFlight.current = true;
      onApply(commitDiscoveryFilterDraft({
        ...draft,
        location: appliedLocation,
        requestedLocalDate: next.dateKey,
        requestedLocalTime: next.timeKey,
        requestedDateTime: next.requestedDateTime,
      }));
    } catch (error) {
      applyInFlight.current = false;
      setFilterMessage(error instanceof Error ? error.message : 'Choose a valid date and time.');
    }
  };

  return (
    <Modal
      animationType="slide"
      onRequestClose={onClose}
      presentationStyle={presentation === 'map-overlay' ? 'overFullScreen' : 'pageSheet'}
      transparent={presentation === 'map-overlay'}
      visible={visible}
    >
      <View
        accessibilityViewIsModal
        style={presentation === 'map-overlay' ? styles.overlayBackdrop : styles.pageBackdrop}
      >
      <SafeAreaView
        edges={presentation === 'map-overlay' ? ['bottom'] : undefined}
        style={presentation === 'map-overlay' ? styles.overlaySheet : styles.safeArea}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.keyboardView}
        >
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

          <ScrollView
            contentContainerStyle={styles.content}
            keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
          <FilterGroup label="WHEN">
            <View style={styles.presetRow}>
              <ContextChip
                label="Now"
                selected={draft.timeMode === 'NOW'}
                onPress={() => {
                  setDraft((current) => removeCustomTime(current));
                }}
              />
            </View>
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
            <View
              accessible
              accessibilityLabel={`Selected location: ${draft.location.label}`}
              style={[styles.whereOption, styles.whereOptionSelected]}
            >
              <Ionicons
                name={draft.location.mode === 'current' ? 'navigate-outline' : 'location-outline'}
                size={21}
                color={colors.blueDark}
              />
              <View style={styles.whereCopy}>
                <Text numberOfLines={1} style={styles.whereText}>{draft.location.label}</Text>
                {draft.location.mode === 'destination' ? (
                  <Text numberOfLines={1} style={styles.whereMeta}>Selected city</Text>
                ) : null}
              </View>
              <Ionicons name="checkmark-circle" size={22} color={colors.blueDark} />
            </View>
            <View style={styles.destinationActions}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={draft.location.mode === 'destination' ? 'Change selected city' : 'Choose another city'}
                onPress={() => toggleCustomEditor('where')}
                style={styles.destinationToggle}
              >
                <Text style={styles.destinationToggleText}>
                  {draft.location.mode === 'destination' ? 'Change city' : 'Choose another city'}
                </Text>
              </Pressable>
              {draft.location.mode === 'destination' ? (
                <Pressable accessibilityRole="button" onPress={chooseCurrentLocation} style={styles.destinationToggle}>
                  <Text style={styles.currentLocationText}>Use current location</Text>
                </Pressable>
              ) : null}
            </View>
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
                {destinationState.suggestions.length ? (
                  <Text style={styles.attribution}>
                    {destinationState.suggestions[0]?.nativeCity ? 'City lookup · Apple' : 'Suggestions · Google Maps'}
                  </Text>
                ) : null}
                {Platform.OS === 'ios' && user && destinationState.status === 'ERROR' &&
                  destinationState.errorCode !== 'UNAUTHENTICATED' && destinationState.inputText.trim().length >= 2 ? (
                  <TextButton label="Look up this city with Apple" onPress={() => void searchNativeCity()} />
                ) : null}
                <TextButton label="Done" onPress={cancelDestinationChange} />
              </View>
            ) : null}
            {destinationState.message ? <Text accessibilityLiveRegion="polite" style={styles.destinationMessage}>{destinationState.message}</Text> : null}
            {filterMessage ? <Text accessibilityLiveRegion="polite" style={styles.destinationMessage}>{filterMessage}</Text> : null}
          </FilterGroup>

          <FilterGroup label="AVAILABLE FOR">
            <View style={styles.presetRow}>
              {AVAILABILITY_OPTIONS.map((option) => (
                <ContextChip
                  key={option.value}
                  label={option.label}
                  selected={draft.customAvailabilityMinutes === undefined && draft.availability === option.value}
                  onPress={() => {
                    setDraft((current) => selectPresetAvailability(current, option.value));
                    if (expandedEditor === 'availability') setExpandedEditor(undefined);
                  }}
                />
              ))}
              <ContextChip
                accessibilityLabel="Choose a custom available duration"
                label="Custom"
                selected={draft.customAvailabilityMinutes !== undefined}
                onPress={() => toggleCustomEditor('availability')}
              />
            </View>
            {customPills.availability ? (
              <CustomFilterPill
                label={customPills.availability}
                onRemove={() => {
                  setDraft((current) => removeCustomAvailability(current));
                  if (expandedEditor === 'availability') setExpandedEditor(undefined);
                }}
                removeAccessibilityLabel={`Remove custom duration ${draft.customAvailabilityMinutes} minutes`}
              />
            ) : null}
            {expandedEditor === 'availability' ? (
              <View style={styles.customEditor}>
                <ValueWheelPicker
                  accessibilityLabel="Custom available duration"
                  onChange={(value) => setDraft((current) => setCustomAvailability(current, value))}
                  options={CUSTOM_AVAILABILITY_OPTIONS}
                  selectedValue={draft.customAvailabilityMinutes ?? 45}
                />
                <TextButton label="Done" onPress={() => setExpandedEditor(undefined)} />
              </View>
            ) : null}
          </FilterGroup>

          <FilterGroup label="BUDGET">
            <View style={styles.presetRow}>
              {BUDGET_OPTIONS.map((option) => (
                <ContextChip
                  key={option.value}
                  label={option.label}
                  selected={draft.customMaximumBudgetDollars === undefined && draft.budget === option.value}
                  onPress={() => {
                    setDraft((current) => selectPresetBudget(current, option.value));
                    if (expandedEditor === 'budget') setExpandedEditor(undefined);
                  }}
                />
              ))}
              <ContextChip
                accessibilityLabel="Choose a custom budget amount"
                label="Custom"
                selected={draft.customMaximumBudgetDollars !== undefined}
                onPress={() => toggleCustomEditor('budget')}
              />
            </View>
            {customPills.budget ? (
              <CustomFilterPill
                label={customPills.budget}
                onRemove={() => {
                  setDraft((current) => removeCustomMaximumBudget(current));
                  if (expandedEditor === 'budget') setExpandedEditor(undefined);
                }}
                removeAccessibilityLabel={`Remove custom budget ${customPills.budget}`}
              />
            ) : null}
            {expandedEditor === 'budget' ? (
              <View style={styles.customEditor}>
                <ValueWheelPicker
                  accessibilityLabel="Custom budget amount"
                  onChange={(value) => setDraft((current) => setCustomMaximumBudget(current, value))}
                  options={CUSTOM_BUDGET_OPTIONS}
                  selectedValue={draft.customMaximumBudgetDollars ?? 50}
                />
                <TextButton label="Done" onPress={() => setExpandedEditor(undefined)} />
              </View>
            ) : null}
          </FilterGroup>

          <FilterGroup label="WHO">
            <View style={styles.presetRow}>
              {PARTY_SIZE_OPTIONS.map((option) => (
                <ContextChip
                  key={option.value}
                  label={option.label}
                  selected={draft.customPartyCount === undefined && draft.partySize === option.value}
                  onPress={() => {
                    setDraft((current) => selectPresetPartySize(current, option.value));
                    if (expandedEditor === 'party') setExpandedEditor(undefined);
                  }}
                />
              ))}
              <ContextChip
                accessibilityLabel="Choose a custom number of people"
                label="Custom"
                selected={draft.customPartyCount !== undefined}
                onPress={() => toggleCustomEditor('party')}
              />
            </View>
            {customPills.party ? (
              <CustomFilterPill
                label={customPills.party}
                onRemove={() => {
                  setDraft((current) => removeCustomPartyCount(current));
                  if (expandedEditor === 'party') setExpandedEditor(undefined);
                }}
                removeAccessibilityLabel={`Remove custom party size ${customPills.party}`}
              />
            ) : null}
            {expandedEditor === 'party' ? (
              <View style={styles.customEditor}>
                <ValueWheelPicker
                  accessibilityLabel="Custom number of people"
                  onChange={(value) => setDraft((current) => setCustomPartyCount(current, value))}
                  options={CUSTOM_PARTY_OPTIONS}
                  selectedValue={draft.customPartyCount ?? 6}
                />
                <TextButton label="Done" onPress={() => setExpandedEditor(undefined)} />
              </View>
            ) : null}
          </FilterGroup>

          <FilterGroup label="AGE">
            <View style={styles.presetRow}>
              {AGE_OPTIONS.map((option) => (
                <ContextChip
                  key={option.value}
                  label={option.label}
                  selected={draft.age === option.value}
                  onPress={() => setDraft((current) => ({ ...current, age: option.value }))}
                />
              ))}
            </View>
          </FilterGroup>
          </ScrollView>

          <View style={styles.actions}>
            <PrimaryButton
              disabled={isDestinationApplyBlocked(destinationState, draft.location)}
              label={applyLabel}
              loading={destinationState.status === 'RESOLVING'}
              onPress={applyDraft}
            />
            <TextButton label="Cancel" onPress={onClose} />
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
      </View>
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
  pageBackdrop: { flex: 1 },
  safeArea: { flex: 1, backgroundColor: colors.cream },
  overlayBackdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: colors.modalBackdrop },
  overlaySheet: { height: '86%', overflow: 'hidden', borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, backgroundColor: colors.cream, ...shadows.card },
  keyboardView: { flex: 1 },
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
  options: { gap: spacing.xs },
  presetRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  customEditor: { width: '100%', gap: spacing.xxs },
  whereOption: { width: '100%', minHeight: controlHeights.input, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.md, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, backgroundColor: colors.surface },
  whereOptionSelected: { borderColor: colors.blue, backgroundColor: colors.blueSoft },
  whereCopy: { flex: 1 },
  whereText: { ...typography.bodyStrong, flex: 1, color: colors.charcoal },
  selectedLabel: { ...typography.bodyStrong, color: colors.charcoal },
  whereMeta: { ...typography.caption, color: colors.charcoalMuted },
  destinationActions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  destinationToggle: { minHeight: controlHeights.icon, justifyContent: 'center', paddingHorizontal: spacing.xs },
  destinationToggleText: { ...typography.bodyStrong, color: colors.blueDark },
  currentLocationText: { ...typography.caption, color: colors.charcoalSoft },
  destinationSearch: { width: '100%', gap: spacing.xs, padding: spacing.sm, borderRadius: radius.md, backgroundColor: colors.surface },
  destinationInput: { ...typography.body, minHeight: controlHeights.input, paddingHorizontal: spacing.sm, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, color: colors.charcoal },
  suggestion: { minHeight: controlHeights.secondary, flexDirection: 'row', alignItems: 'center', paddingVertical: spacing.xs, borderBottomWidth: 1, borderBottomColor: colors.border },
  suggestionTitle: { ...typography.bodyStrong, color: colors.charcoal },
  attribution: { ...typography.caption, color: colors.charcoalMuted, fontSize: 9, textAlign: 'right' },
  destinationMessage: { ...typography.caption, width: '100%', color: colors.charcoalSoft },
  actions: { gap: spacing.xs, padding: spacing.xl, paddingTop: spacing.sm },
});
