import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { PrimaryButton } from '@/src/components/buttons/PrimaryButton';
import { TextButton } from '@/src/components/buttons/TextButton';
import { ScreenContainer } from '@/src/components/layout/ScreenContainer';
import { BrandMark } from '@/src/components/typography/BrandMark';
import { useAuth } from '@/src/features/auth/useAuth';
import { colors, controlHeights, radius, spacing, typography } from '@/src/theme';

const PROMISES = [
  { icon: 'options-outline' as const, text: 'Tell us a little about the moment.' },
  { icon: 'sparkles-outline' as const, text: 'Get one genuinely useful recommendation.' },
  { icon: 'walk-outline' as const, text: 'Stop browsing and go do it.' },
];

export default function WelcomeScreen() {
  const { isConfigured } = useAuth();

  const startSponsaying = () => {
    router.push('/(auth)/sign-in');
  };

  return (
    <ScreenContainer contentStyle={styles.container} safeAreaEdges={['top', 'left', 'right', 'bottom']}>
      <BrandMark />
      <View style={styles.hero}>
        <View style={styles.sparkCircle}>
          <Text style={styles.spark}>✦</Text>
        </View>
        <Text style={styles.title}>Stop deciding.{`\n`}Start experiencing.</Text>
        <Text style={styles.copy}>
          {isConfigured
            ? 'Explore as a guest or sign in to access your account.'
            : 'Explore as a guest. Live search and sign-in are unavailable on this build.'}
        </Text>
      </View>

      <View style={styles.promises}>
        {PROMISES.map((item) => (
          <View key={item.text} style={styles.promiseRow}>
            <View style={styles.promiseIcon}>
              <Ionicons name={item.icon} size={19} color={colors.blueDark} />
            </View>
            <Text style={styles.promiseText}>{item.text}</Text>
          </View>
        ))}
      </View>

      <View style={styles.actions}>
        <PrimaryButton label="Continue as guest" onPress={() => router.replace('/(tabs)/do')} />
        <TextButton disabled={!isConfigured} label="SIGN IN TO SPONSAYS" onPress={startSponsaying} />
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, minHeight: '100%' },
  hero: { alignItems: 'flex-start', gap: spacing.sm, marginTop: spacing.xxl },
  sparkCircle: {
    width: 52,
    height: 52,
    borderRadius: radius.pill,
    backgroundColor: colors.blue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  spark: { fontSize: 25, color: colors.brandForeground },
  title: { ...typography.display, color: colors.charcoal },
  copy: { ...typography.body, color: colors.charcoalSoft, maxWidth: 340 },
  promises: { gap: spacing.sm, marginTop: spacing.xl },
  promiseRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  promiseIcon: {
    width: controlHeights.metadata,
    height: controlHeights.metadata,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.blueSoft,
  },
  promiseText: { ...typography.caption, color: colors.charcoalSoft, flex: 1 },
  actions: { marginTop: 'auto', gap: spacing.xs },
});
