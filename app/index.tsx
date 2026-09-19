import { useEffect } from 'react';
import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { BrandMark } from '@/src/components/typography/BrandMark';
import { getInitialRoute } from '@/src/features/auth/entryRoute';
import { useAuth } from '@/src/features/auth/useAuth';
import { colors, spacing, typography } from '@/src/theme';

export default function SplashRoute() {
  const { isConfigured, loading, user } = useAuth();

  useEffect(() => {
    if (loading) return;
    const timer = setTimeout(() => router.replace(getInitialRoute(Boolean(user))), 1400);
    return () => clearTimeout(timer);
  }, [loading, user]);

  return (
    <View style={styles.container}>
      <View style={styles.glowTop} />
      <View style={styles.content}>
        <BrandMark centered showTagline />
        <Text style={styles.tagline}>Stop deciding.{`\n`}Start experiencing.</Text>
      </View>
      <Text style={styles.city}>{isConfigured ? 'LIVE BUILD · ADELAIDE' : 'ADELAIDE · DEMO'}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.cream, alignItems: 'center', justifyContent: 'center' },
  glowTop: {
    position: 'absolute',
    top: -90,
    right: -70,
    width: 250,
    height: 250,
    borderRadius: 125,
    backgroundColor: colors.blueSoft,
  },
  content: { alignItems: 'center', gap: spacing.xl, paddingHorizontal: spacing.xl },
  tagline: { ...typography.heading1, color: colors.charcoal, textAlign: 'center' },
  city: {
    ...typography.eyebrow,
    position: 'absolute',
    bottom: spacing.huge,
    color: colors.charcoalMuted,
  },
});
