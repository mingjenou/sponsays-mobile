import { createContext, useEffect, useMemo, useState, type PropsWithChildren } from 'react';
import type { Session } from '@supabase/supabase-js';
import { AppState, Platform, type AppStateStatus } from 'react-native';
import { withRequestTimeout } from '@/src/services/supabase/service';
import { isSupabaseAvailable, setSupabaseAutoRefresh } from '@/src/services/supabase/client';
import {
  getCurrentSession,
  sessionGate,
  signInWithEmail,
  signOut,
  signUpWithEmail,
  subscribeToAuthChanges,
} from './authService';
import { nextScreenScope } from './entryRoute';
import { guestUnavailable } from './guestSession';
import type { AuthContextValue } from './types';

export const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const ensureGuest = () =>
  withRequestTimeout(sessionGate.ensureGuest(), 'guest-access').catch(guestUnavailable);

export function AuthProvider({ children }: PropsWithChildren) {
  const [{ session, screenScope }, setAuth] = useState<{ session: Session | null; screenScope: number }>({
    session: null,
    screenScope: 0,
  });
  const [loading, setLoading] = useState(isSupabaseAvailable);

  useEffect(() => {
    if (!isSupabaseAvailable) return;

    const setSession = (next: Session | null) => setAuth((previous) => ({
      session: next,
      screenScope: nextScreenScope(previous.screenScope, previous.session?.user.id, next?.user),
    }));
    let mounted = true;
    let receivedEvent = false;
    // A stalled token refresh must not keep the local Explore screen behind the splash.
    const timeout = setTimeout(() => { if (mounted) setLoading(false); }, 4000);
    const unsubscribe = subscribeToAuthChanges((nextSession) => {
      if (!mounted) return;
      receivedEvent = true;
      clearTimeout(timeout);
      setSession(nextSession);
      setLoading(false);
    });

    void getCurrentSession()
      .then((result) => {
        if (mounted && !receivedEvent) setSession(result.session);
      })
      .catch((error: unknown) => {
        if (__DEV__) {
          const message = error instanceof Error ? error.message : 'Unknown session restore error';
          console.warn(`[SponSays auth] Session restore failed: ${message}`);
        }
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
      clearTimeout(timeout);
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!isSupabaseAvailable || Platform.OS === 'web') return;

    const syncRefreshState = (state: AppStateStatus) => setSupabaseAutoRefresh(state === 'active');
    setSupabaseAutoRefresh(AppState.currentState === 'active');
    const subscription = AppState.addEventListener('change', syncRefreshState);

    return () => {
      subscription.remove();
      setSupabaseAutoRefresh(false);
    };
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user: session?.user ?? null,
      loading,
      isConfigured: isSupabaseAvailable,
      screenScope,
      ensureGuest,
      signInWithEmail: (email, password) => sessionGate.changeAccount(() => signInWithEmail(email, password)),
      signUpWithEmail: (email, password) => sessionGate.changeAccount(() => signUpWithEmail(email, password)),
      signOut: () => sessionGate.changeAccount(signOut),
    }),
    [loading, screenScope, session],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
