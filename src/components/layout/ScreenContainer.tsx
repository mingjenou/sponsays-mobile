import type { PropsWithChildren } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';
import { colors, spacing } from '@/src/theme';

interface ScreenContainerProps extends PropsWithChildren {
  scroll?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
  keyboardAware?: boolean;
  safeAreaEdges?: readonly Edge[];
}

export function ScreenContainer({
  children,
  scroll = true,
  contentStyle,
  keyboardAware = false,
  safeAreaEdges = ['top', 'left', 'right'],
}: ScreenContainerProps) {
  const content = (
    <>
      {scroll ? (
        <ScrollView
          alwaysBounceVertical={false}
          contentContainerStyle={[styles.content, contentStyle]}
          keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.content, styles.flex, contentStyle]}>{children}</View>
      )}
    </>
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={safeAreaEdges}>
      {keyboardAware ? (
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.flex}
        >
          {content}
        </KeyboardAvoidingView>
      ) : content}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.cream },
  content: { paddingHorizontal: spacing.xl, paddingTop: spacing.lg, paddingBottom: spacing.xxl },
  flex: { flex: 1 },
});
