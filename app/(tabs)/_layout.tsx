import { Ionicons } from '@expo/vector-icons';
import { Redirect, Tabs } from 'expo-router';
import { ActivityIndicator, Platform, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '@/src/features/auth/useAuth';
import { colors, iconSizes, spacing, typography } from '@/src/theme';

const TAB_ICONS = {
  'around-me': ['location', 'location-outline'],
  picks: ['sparkles', 'sparkles-outline'],
  do: ['sparkles', 'sparkles-outline'],
  memories: ['bookmark', 'bookmark-outline'],
  me: ['person-circle', 'person-circle-outline'],
} as const;

export default function TabLayout() {
  const { loading, user } = useAuth();

  if (loading) {
    return (
      <SafeAreaView style={styles.loadingSafeArea}>
        <View style={styles.loadingContent} accessibilityLiveRegion="polite">
          <ActivityIndicator color={colors.blueDark} />
          <Text style={styles.loadingText}>Restoring your SponSays session…</Text>
        </View>
      </SafeAreaView>
    );
  }
  if (!user) return <Redirect href="/(auth)/welcome" />;

  return (
    <Tabs
      initialRouteName="around-me"
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: colors.blueDark,
        tabBarInactiveTintColor: colors.charcoalMuted,
        tabBarHideOnKeyboard: true,
        tabBarLabelStyle: { ...typography.caption, fontSize: 11, lineHeight: 14, paddingBottom: Platform.OS === 'android' ? spacing.xs : 0 },
        tabBarStyle: {
          height: Platform.OS === 'ios' ? 82 : 66,
          paddingTop: spacing.xxs,
          borderTopColor: colors.border,
          backgroundColor: colors.surface,
        },
        tabBarIcon: ({ color, focused }) => {
          const icons = TAB_ICONS[route.name as keyof typeof TAB_ICONS] ?? TAB_ICONS.do;
          return <Ionicons name={focused ? icons[0] : icons[1]} color={color} size={iconSizes.tab} />;
        },
      })}
    >
      <Tabs.Screen name="around-me" options={{ title: 'Explore' }} />
      <Tabs.Screen name="picks" options={{ title: 'Picks' }} />
      <Tabs.Screen name="memories" options={{ title: 'Saved' }} />
      <Tabs.Screen name="me" options={{ title: 'Me' }} />
      <Tabs.Screen name="do" options={{ href: null }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  loadingSafeArea: { flex: 1, backgroundColor: colors.cream },
  loadingContent: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
  loadingText: { ...typography.caption, color: colors.charcoalSoft },
});
