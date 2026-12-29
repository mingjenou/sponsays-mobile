import { router } from 'expo-router';
import { StyleSheet, Text } from 'react-native';
import { PrimaryButton } from '@/src/components/buttons/PrimaryButton';
import { TextButton } from '@/src/components/buttons/TextButton';
import { ScreenContainer } from '@/src/components/layout/ScreenContainer';
import { BrandMark } from '@/src/components/typography/BrandMark';
import { colors, spacing, typography } from '@/src/theme';
import { useAuth } from './useAuth';

export function GuestAccount({ title = 'Exploring as a guest' }: { title?: string }) {
  const { isConfigured } = useAuth();
  return (
    <ScreenContainer contentStyle={styles.page}>
      <BrandMark compact />
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.copy}>
        {isConfigured
          ? 'Live search starts a private guest session. Your picks and plans stay with that session. Sign in anytime to use your own account.'
          : 'You can try Explore, adjust filters and use the map. Live search and sign-in are unavailable on this build.'}
      </Text>
      <PrimaryButton label="Explore" onPress={() => router.navigate('/(tabs)/do')} />
      {isConfigured ? (
        <TextButton label="Sign in or create an account" onPress={() => router.push('/(auth)/sign-in')} />
      ) : null}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  page: { gap: spacing.md },
  title: { ...typography.heading1, color: colors.charcoal, marginTop: spacing.xl },
  copy: { ...typography.body, color: colors.charcoalSoft },
});
