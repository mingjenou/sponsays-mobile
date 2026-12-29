import type { Session, User } from '@supabase/supabase-js';

export type AuthErrorCode =
  | 'not_configured'
  | 'email_not_confirmed'
  | 'invalid_credentials'
  | 'over_email_send_rate_limit'
  | 'sign_in_failed'
  | 'sign_up_failed'
  | 'sign_out_failed'
  | 'session_failed';

export interface AuthServiceError {
  code: AuthErrorCode;
  message: string;
}

export interface AuthSessionResult {
  session: Session | null;
  user: User | null;
  error: AuthServiceError | null;
}

export interface AuthSignOutResult {
  error: AuthServiceError | null;
}

export interface AuthContextValue {
  screenScope: number;
  session: Session | null;
  user: User | null;
  loading: boolean;
  isConfigured: boolean;
  ensureGuest: () => Promise<AuthSessionResult>;
  signInWithEmail: (email: string, password: string) => Promise<AuthSessionResult>;
  signUpWithEmail: (email: string, password: string) => Promise<AuthSessionResult>;
  signOut: () => Promise<AuthSignOutResult>;
}
