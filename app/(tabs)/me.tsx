import { useCallback, useMemo, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { GuestAccount } from '@/src/features/auth/GuestAccount';
import { TextButton } from '@/src/components/buttons/TextButton';
import { ScreenContainer } from '@/src/components/layout/ScreenContainer';
import { BrandMark } from '@/src/components/typography/BrandMark';
import { useAuth } from '@/src/features/auth/useAuth';
import { getMyPreferences } from '@/src/features/profile/preferenceService';
import { getMyProfile } from '@/src/features/profile/profileService';
import type { Profile, UserPreferences } from '@/src/features/profile/types';
import { colors, controlHeights, radius, spacing, typography } from '@/src/theme';

export default function MeScreen() {
  const { user } = useAuth();

  if (!user) return <GuestAccount />;
  return <MeContent key={user.id} />;
}

function MeContent() {
  const { user, signOut } = useAuth();
  const [profile, setProfile] = useState<Profile>();
  const [preferences, setPreferences] = useState<UserPreferences>();
  const [loading, setLoading] = useState(false);
  const [accountMessage, setAccountMessage] = useState<string>();
  const [signingOut, setSigningOut] = useState(false);

  useFocusEffect(
    useCallback(() => {
      if (!user) {
        setProfile(undefined);
        setPreferences(undefined);
        setLoading(false);
        setAccountMessage(undefined);
        return;
      }

      let active = true;
      setLoading(true);
      setAccountMessage(undefined);
      void Promise.all([getMyProfile(), getMyPreferences()]).then(([profileResult, preferenceResult]) => {
        if (!active) return;
        setLoading(false);
        if (profileResult.data) setProfile(profileResult.data);
        if (preferenceResult.data) setPreferences(preferenceResult.data);
        if (profileResult.error || preferenceResult.error) {
          setAccountMessage("We couldn't refresh all of your profile right now.");
        }
      });

      return () => {
        active = false;
      };
    }, [user]),
  );

  const authenticatedVibe = useMemo(
    () => [
      {
        icon: 'heart-outline' as const,
        label: 'Interests',
        value: formatList(preferences?.interests),
      },
      {
        icon: 'wallet-outline' as const,
        label: 'Typical budget',
        value: preferences?.default_budget ?? 'Not set',
      },
      {
        icon: 'navigate-outline' as const,
        label: 'Travel distance',
        value: preferences?.default_distance_km === null || preferences?.default_distance_km === undefined
          ? 'Not set'
          : `${preferences.default_distance_km} km`,
      },
    ],
    [preferences],
  );

  const authenticatedPreferences = useMemo(
    () => [
      {
        icon: 'restaurant-outline' as const,
        label: 'Dietary preferences',
        value: formatList(preferences?.dietary_preferences),
      },
      {
        icon: 'people-outline' as const,
        label: 'Usually with',
        value: preferences?.default_social_context ?? 'Not set',
      },
    ],
    [preferences],
  );

  if (!user) return null;

  const guest = user.is_anonymous;
  const displayName = guest ? 'Guest' : profile?.display_name?.trim() || user.email?.split('@')[0] || 'Your account';
  const homeCity = guest ? 'This device' : profile?.home_city?.trim() || 'Home city not set';

  const handleSignOut = async () => {
    setSigningOut(true);
    setAccountMessage(undefined);
    const result = await signOut();
    setSigningOut(false);
    if (result.error) {
      setAccountMessage(result.error.message);
      return;
    }
    router.replace('/(tabs)/do');
  };

  return (
    <ScreenContainer>
      <BrandMark compact />
      <View style={styles.profile}>
        <View style={styles.avatar}><Text style={styles.avatarText}>{displayName.slice(0, 1).toUpperCase()}</Text></View>
        <View style={styles.profileCopy}>
          <Text style={styles.name}>{displayName}</Text>
          <Text style={styles.location}>{homeCity}</Text>
        </View>
        <View style={styles.statusPill}>
          {loading ? (
            <ActivityIndicator color={colors.blueDark} size="small" />
          ) : (
            <Text style={styles.statusText}>{guest ? 'GUEST' : 'SIGNED IN'}</Text>
          )}
        </View>
      </View>

      {guest ? <TextButton label="Sign in or create an account" onPress={() => router.push('/(auth)/sign-in')} /> : null}
      <PreferenceSection title="YOUR VIBE" items={authenticatedVibe} />
      <PreferenceSection title="PREFERENCES" items={authenticatedPreferences} />

      <Text style={styles.sectionLabel}>SAVED</Text>
      <Pressable accessibilityRole="button" accessibilityLabel="View Saved experiences" onPress={() => router.push('/(tabs)/memories')} style={styles.plannedCard}>
        <View style={styles.iconCircle}><Ionicons name="bookmark-outline" size={20} color={colors.blueDark} /></View>
        <View style={styles.preferenceCopy}><Text style={styles.preferenceLabel}>Saved</Text><Text style={styles.preferenceValue}>Your completed SponSays</Text></View>
        <Ionicons name="chevron-forward" size={19} color={colors.charcoalMuted} />
      </Pressable>

      <Pressable accessibilityRole="button" accessibilityLabel="View Planned experiences" onPress={() => router.push('/planned')} style={styles.plannedCard}>
        <View style={styles.iconCircle}><Ionicons name="calendar-outline" size={20} color={colors.blueDark} /></View>
        <View style={styles.preferenceCopy}><Text style={styles.preferenceLabel}>Planned</Text><Text style={styles.preferenceValue}>Upcoming SponSays</Text></View>
        <Ionicons name="chevron-forward" size={19} color={colors.charcoalMuted} />
      </Pressable>

      <Text style={styles.sectionLabel}>ACCOUNT</Text>
      <View style={styles.accountNote}>
        <View style={styles.accountIcon}>
          <Ionicons name="person-outline" size={20} color={colors.blueDark} />
        </View>
        <View style={styles.accountCopyWrap}>
          <Text style={styles.accountTitle}>{guest ? 'Guest session' : 'Signed in securely'}</Text>
          <Text style={styles.accountCopy}>{guest
            ? 'Guest picks and plans are saved online for this session. You’ll lose access if you leave or switch accounts.'
            : 'Your profile and accepted SponSays stay private to this account.'}</Text>
          <TextButton
            disabled={signingOut}
            label={signingOut ? 'Signing out…' : guest ? 'End guest session' : 'Sign Out'}
            onPress={() => guest
              ? Alert.alert('End guest session?', 'You’ll lose access to your guest picks and plans.', [
                  { text: 'Cancel', style: 'cancel' },
                  { text: 'End session', style: 'destructive', onPress: () => void handleSignOut() },
                ])
              : void handleSignOut()}
          />
        </View>
      </View>
      {accountMessage ? (
        <Text accessibilityLiveRegion="polite" style={styles.accountMessage}>{accountMessage}</Text>
      ) : null}

    </ScreenContainer>
  );
}

const formatList = (values?: string[] | null): string => {
  if (!values || values.length === 0) return 'Not set';
  if (values.length <= 2) return values.join(', ');
  return `${values.slice(0, 2).join(', ')} +${values.length - 2}`;
};

function PreferenceSection({
  title,
  items,
}: {
  title: string;
  items: { icon: keyof typeof Ionicons.glyphMap; label: string; value: string }[];
}) {
  return (
    <>
      <Text style={styles.sectionLabel}>{title}</Text>
      <View style={styles.preferenceCard}>
        {items.map((item, index) => (
          <Pressable
            key={item.label}
            accessibilityRole="button"
            accessibilityLabel={`${item.label}: ${item.value}`}
            onPress={() => router.push('/settings')}
            style={[styles.preferenceRow, index > 0 && styles.withBorder]}
          >
            <View style={styles.iconCircle}>
              <Ionicons name={item.icon} size={20} color={colors.blueDark} />
            </View>
            <View style={styles.preferenceCopy}>
              <Text style={styles.preferenceLabel}>{item.label}</Text>
              <Text style={styles.preferenceValue} numberOfLines={1}>{item.value}</Text>
            </View>
            <Ionicons name="chevron-forward" size={19} color={colors.charcoalMuted} />
          </Pressable>
        ))}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  plannedCard: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.md, backgroundColor: colors.creamDeep, borderRadius: radius.lg, marginBottom: spacing.md },
  profile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.xl,
    marginBottom: spacing.lg,
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: radius.pill,
    backgroundColor: colors.blue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { ...typography.heading2, color: colors.brandForeground },
  profileCopy: { flex: 1, gap: spacing.xxs },
  name: { ...typography.heading2, color: colors.charcoal },
  location: { ...typography.caption, color: colors.charcoalMuted },
  statusPill: {
    backgroundColor: colors.blueSoft,
    borderRadius: radius.pill,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
  },
  statusText: { ...typography.eyebrow, color: colors.blueDark, fontSize: 9, lineHeight: 12 },
  sectionLabel: {
    ...typography.eyebrow,
    color: colors.charcoalMuted,
    marginBottom: spacing.sm,
    marginTop: spacing.sm,
  },
  preferenceCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.lg,
  },
  preferenceRow: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  withBorder: { borderTopWidth: 1, borderTopColor: colors.border },
  iconCircle: {
    width: controlHeights.metadata,
    height: controlHeights.metadata,
    borderRadius: radius.md,
    backgroundColor: colors.blueSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  preferenceCopy: { flex: 1 },
  preferenceLabel: { ...typography.bodyStrong, color: colors.charcoal },
  preferenceValue: { ...typography.caption, color: colors.charcoalMuted },
  accountNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    padding: spacing.md,
    backgroundColor: colors.blueSoft,
    borderRadius: radius.lg,
  },
  accountIcon: {
    width: 38,
    height: 38,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  accountCopyWrap: { flex: 1, gap: spacing.xxs },
  accountTitle: { ...typography.bodyStrong, color: colors.charcoal },
  accountCopy: { ...typography.caption, color: colors.charcoalSoft },
  accountMessage: { ...typography.caption, color: colors.danger, marginTop: spacing.sm },
});
