export const getInitialRoute = (hasAuthenticatedUser: boolean) =>
  hasAuthenticatedUser ? '/(tabs)/around-me' as const : '/(auth)/welcome' as const;
