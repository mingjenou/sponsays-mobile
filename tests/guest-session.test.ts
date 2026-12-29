import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { getInitialRoute, nextScreenScope } from '../src/features/auth/entryRoute';
import { createSessionGate, guestRejected, guestUnavailable } from '../src/features/auth/guestSession';
import type { AuthSessionResult } from '../src/features/auth/types';

const empty: AuthSessionResult = { session: null, user: null, error: null };
const identity = (id: string, anonymous: boolean) => {
  const user = { id, is_anonymous: anonymous };
  return { session: { user }, user, error: null } as AuthSessionResult;
};
const guest = identity('guest', true);
const account = identity('account', false);

test('Explore is local on launch and guest creation is lazy and coalesced', async () => {
  let calls = 0;
  const gate = createSessionGate(async () => empty, async () => { calls++; return guest; });
  assert.equal(getInitialRoute(), '/(tabs)/do');
  assert.equal(calls, 0);
  const [one, two] = await Promise.all([gate.ensureGuest(), gate.ensureGuest()]);
  assert.equal(calls, 1);
  assert.equal(one, guest);
  assert.equal(two, guest);
});

test('existing sessions and restoration failures never create a replacement identity', async () => {
  let calls = 0;
  for (const current of [guest, account, guestUnavailable()]) {
    const gate = createSessionGate(async () => current, async () => { calls++; return guest; });
    const result = await gate.ensureGuest();
    if (current === guest) assert.equal(result, guest);
    else assert.ok(result.error);
  }
  assert.equal(calls, 0);
});

test('offline, disabled, malformed and mismatched guest responses fail closed and can retry', async () => {
  let attempts = 0;
  const gate = createSessionGate(async () => empty, async () => {
    switch (++attempts) {
      case 1: throw new Error('private upstream details');
      case 2: return guestRejected('anonymous_provider_disabled');
      case 3: return empty;
      case 4: return account;
      case 5: return { ...guest, user: account.user };
      default: return guest;
    }
  });
  assert.match((await gate.ensureGuest()).error!.message, /offline/);
  assert.match((await gate.ensureGuest()).error!.message, /turned off/);
  for (let i = 0; i < 3; i++) assert.equal((await gate.ensureGuest()).session, null);
  assert.equal(await gate.ensureGuest(), guest);
});

test('late guest creation cannot overwrite sign-in or sign-out', async () => {
  const order: string[] = [];
  const gate = createSessionGate(async () => empty, async () => { order.push('guest'); return guest; });
  const first = gate.ensureGuest();
  const signIn = () => gate.changeAccount(async () => { order.push('email'); return account; });
  assert.ok((await signIn()).error);
  assert.equal(await first, guest);
  const login = signIn();
  assert.ok((await gate.ensureGuest()).error);
  assert.equal(await login, account);
  assert.deepEqual(order, ['guest', 'email']);
  assert.equal((await gate.changeAccount(async () => ({ error: null }))).error, null);
});

test('guest creation preserves the draft, account switches and sign-out drop private screens', () => {
  assert.equal(nextScreenScope(0, undefined, guest.user!), 0);
  assert.equal(nextScreenScope(0, 'guest', guest.user!), 0);
  assert.equal(nextScreenScope(0, 'guest', account.user!), 1);
  assert.equal(nextScreenScope(1, 'account'), 2);
  assert.equal(nextScreenScope(2, 'guest'), 3);
  assert.equal(nextScreenScope(3, 'guest', identity('other', true).user!), 4);
});

test('Explore, map and destination screens guard live access and offer optional sign-in', async () => {
  const [explore, map, filter, me, auth] = await Promise.all([
    readFile('app/(tabs)/do.tsx', 'utf8'),
    readFile('app/(tabs)/around-me.tsx', 'utf8'),
    readFile('src/features/discovery/DiscoveryFilterModal.tsx', 'utf8'),
    readFile('app/(tabs)/me.tsx', 'utf8'),
    readFile('src/features/auth/authService.ts', 'utf8'),
  ]);
  assert.match(explore, /if \(!decisionAuthIdentity\)[\s\S]*await ensureGuest\(\)[\s\S]*return;[\s\S]*const discoveryNow/);
  assert.match(map, /if \(!user\)[\s\S]*await ensureGuest\(\)[\s\S]*return;[\s\S]*await acquireAroundMeViewport/);
  assert.match(filter, /if \(!user\?\.id\)[\s\S]*await ensureGuest\(\)[\s\S]*return;[\s\S]*await searchDestinations/);
  assert.match(me, /GuestAccount[\s\S]*Sign in or create an account/);
  assert.match(auth, /supabase.auth.signInAnonymously\(\)/);
});
