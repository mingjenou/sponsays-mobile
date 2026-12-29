import type { User } from '@supabase/supabase-js';

export const getInitialRoute = () => '/(tabs)/do' as const;

// Keep a local draft when the first live request acquires its anonymous identity.
// Signing out or switching accounts must discard every previous user's screens.
export function nextScreenScope(scope: number, previousId?: string, user?: Pick<User, 'id' | 'is_anonymous'>) {
  if (previousId === user?.id || (!previousId && user?.is_anonymous)) return scope;
  return scope + 1;
}
