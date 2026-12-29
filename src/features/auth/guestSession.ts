import type { AuthSessionResult, AuthSignOutResult } from './types';

const failure = (message: string): AuthSessionResult => ({
  session: null,
  user: null,
  error: { code: 'sign_in_failed', message },
});

export const guestUnavailable = () =>
  failure('Live discovery is offline. You can still explore the map and adjust your filters.');

export const guestRejected = (code?: string) =>
  code === 'anonymous_provider_disabled' || code === 'signup_disabled'
    ? failure('Live guest access is turned off. You can keep exploring or sign in from Me.')
    : code === 'over_request_rate_limit' || code === 'over_email_send_rate_limit'
      ? failure('Too many guest requests. Wait a few minutes and try again.')
      : guestUnavailable();

// Supabase saves a newly issued session before signInAnonymously resolves.
// Serialize account changes so a late guest response cannot replace an email sign-in.
export function createSessionGate(
  restore: () => Promise<AuthSessionResult>,
  createGuest: () => Promise<AuthSessionResult>,
) {
  let guestRequest: Promise<AuthSessionResult> | undefined;
  let accountBusy = false;

  const ensureGuest = (): Promise<AuthSessionResult> => {
    if (accountBusy) return Promise.resolve(failure('An account change is in progress. Try again shortly.'));
    if (guestRequest) return guestRequest;
    guestRequest = (async () => {
      const current = await restore();
      if (current.error) return guestUnavailable();
      if (current.session) {
        return current.session.user.is_anonymous ? current : failure('Your session changed. Try again.');
      }
      const result = await createGuest();
      if (result.error) return result;
      return result.session?.user.is_anonymous && result.session.user.id === result.user?.id
        ? result : guestUnavailable();
    })().catch(guestUnavailable).finally(() => { guestRequest = undefined; });
    return guestRequest;
  };

  async function changeAccount<T extends AuthSessionResult | AuthSignOutResult>(operation: () => Promise<T>) {
    if (accountBusy) return failure('An account change is already in progress.');
    accountBusy = true;
    try {
      if (guestRequest) return failure('Guest access is still connecting. Please try again shortly.');
      return await operation();
    } finally {
      accountBusy = false;
    }
  }

  return { ensureGuest, changeAccount };
}
