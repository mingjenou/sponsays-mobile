import {
  NO_RESULT_SUPPRESSION,
  type CandidateSuppressionProvider,
  type ResultSuppressionEvidence,
  type ResultSuppressionReason,
} from './resultControls';
import type { Tables, TablesInsert } from '@/src/services/supabase/database.types';
import type { DataServiceResult } from '@/src/services/supabase/service';
import type { DiscoveryCandidate } from '@/src/types/place';

export const MAX_SUPPRESSION_IDENTITIES = 50;

export type CandidateSuppression = Tables<'candidate_suppressions'>;
export type SuppressionSnapshotHealth = 'AVAILABLE' | 'DEGRADED' | 'UNAVAILABLE';

export interface CandidateIdentity {
  readonly provider: string;
  readonly providerId: string;
}

export interface CandidateSuppressionSnapshot extends CandidateSuppressionProvider {
  readonly health: SuppressionSnapshotHealth;
  readonly evidenceByIdentity: ReadonlyMap<string, ResultSuppressionEvidence>;
  readonly attemptedIdentities: ReadonlySet<string>;
  readonly checkedIdentities: ReadonlySet<string>;
  readonly diagnostics: {
    readonly requestedCount: number;
    readonly checkedCount: number;
    readonly suppressedCount: number;
    readonly reviewRequiredCount: number;
    readonly unknownCount: number;
  };
}

export type CandidateSuppressionRowsResult = DataServiceResult<CandidateSuppression[]>;

export interface CandidateSuppressionQueryGateway {
  load(identities: readonly CandidateIdentity[]): Promise<CandidateSuppressionRowsResult>;
}

export const candidateIdentityKey = (identity: CandidateIdentity): string =>
  `${identity.provider}\u0000${identity.providerId}`;

const isValidCandidateIdentity = (identity: CandidateIdentity): boolean =>
  identity.provider.trim().length > 0 && identity.provider.trim().length <= 100 &&
  identity.providerId.trim().length > 0 && identity.providerId.trim().length <= 500;

export const getBoundedCandidateIdentities = (
  candidates: readonly DiscoveryCandidate[],
): CandidateIdentity[] => {
  const identities = new Map<string, CandidateIdentity>();
  candidates.forEach((candidate) => {
    const identity = { provider: candidate.provider, providerId: candidate.providerId };
    if (isValidCandidateIdentity(identity)) identities.set(candidateIdentityKey(identity), identity);
  });
  return [...identities.values()].slice(0, MAX_SUPPRESSION_IDENTITIES);
};

const strongerEvidence = (
  current: ResultSuppressionEvidence | undefined,
  next: ResultSuppressionEvidence,
): ResultSuppressionEvidence => {
  if (!current || current.status === 'NONE') return next;
  if (current.status === 'SUPPRESSED' && next.status !== 'SUPPRESSED') return current;
  if (next.status === 'SUPPRESSED' && current.status !== 'SUPPRESSED') return next;
  if (next.reason === 'USER_BLOCK') return next;
  return current;
};

const evidenceForRow = (row: CandidateSuppression): ResultSuppressionEvidence => ({
  status: row.status,
  reason: row.reason as ResultSuppressionReason,
});

export const createCandidateSuppressionSnapshot = ({
  identities,
  rows,
  health,
  previous,
  checked,
}: {
  identities: readonly CandidateIdentity[];
  rows: readonly CandidateSuppression[];
  health: SuppressionSnapshotHealth;
  previous?: CandidateSuppressionSnapshot | null;
  checked: boolean;
}): CandidateSuppressionSnapshot => {
  const evidenceByIdentity = new Map(previous?.evidenceByIdentity ?? []);
  rows.forEach((row) => {
    const key = candidateIdentityKey({ provider: row.provider, providerId: row.provider_id });
    evidenceByIdentity.set(key, strongerEvidence(evidenceByIdentity.get(key), evidenceForRow(row)));
  });
  const attemptedIdentities = new Set(previous?.attemptedIdentities ?? []);
  const checkedIdentities = new Set(previous?.checkedIdentities ?? []);
  identities.forEach((identity) => {
    const key = candidateIdentityKey(identity);
    attemptedIdentities.add(key);
    if (checked) checkedIdentities.add(key);
  });
  const requestedCount = attemptedIdentities.size;
  const checkedCount = checkedIdentities.size;
  const evidence = [...evidenceByIdentity.values()];
  return {
    health,
    evidenceByIdentity,
    attemptedIdentities,
    checkedIdentities,
    diagnostics: {
      requestedCount,
      checkedCount,
      suppressedCount: evidence.filter(({ status }) => status === 'SUPPRESSED').length,
      reviewRequiredCount: evidence.filter(({ status }) => status === 'REVIEW_REQUIRED').length,
      unknownCount: Math.max(0, requestedCount - checkedCount),
    },
    getEvidence(candidate) {
      return evidenceByIdentity.get(candidateIdentityKey({
        provider: candidate.provider,
        providerId: candidate.providerId,
      })) ?? NO_RESULT_SUPPRESSION;
    },
  };
};

const mergeHealth = (
  previous: SuppressionSnapshotHealth | undefined,
  current: SuppressionSnapshotHealth,
): SuppressionSnapshotHealth => {
  if (!previous) return current;
  if (previous === 'UNAVAILABLE' && current === 'UNAVAILABLE') return 'UNAVAILABLE';
  if (previous === 'AVAILABLE' && current === 'AVAILABLE') return 'AVAILABLE';
  return 'DEGRADED';
};

const defaultSuppressionGateway: CandidateSuppressionQueryGateway = {
  async load(identities) {
    const {
      dataFailure,
      dataSuccess,
      getAuthenticatedContext,
      noAuthenticatedUser,
      withRequestTimeout,
    } = await import('@/src/services/supabase/service');
    const context = await getAuthenticatedContext();
    if (!context) return noAuthenticatedUser();
    if (identities.length === 0) return dataSuccess([]);
    const providers = [...new Set(identities.map(({ provider }) => provider))];
    const providerIds = [...new Set(identities.map(({ providerId }) => providerId))];
    try {
      const { data, error } = await withRequestTimeout(
        context.client
          .from('candidate_suppressions')
          .select('id,user_id,provider,provider_id,status,reason,created_at,updated_at')
          .in('provider', providers)
          .in('provider_id', providerIds),
        'load-candidate-suppressions',
      );
      if (error) {
        return dataFailure(
          'load-candidate-suppressions',
          error,
          "We couldn't check moderation updates right now.",
        );
      }
      const requested = new Set(identities.map(candidateIdentityKey));
      return dataSuccess((data ?? []).filter((row) => requested.has(candidateIdentityKey({
        provider: row.provider,
        providerId: row.provider_id,
      }))));
    } catch (error) {
      return dataFailure(
        'load-candidate-suppressions',
        error,
        "We couldn't check moderation updates right now.",
      );
    }
  },
};

export const loadCandidateSuppressionSnapshot = async (
  candidates: readonly DiscoveryCandidate[],
  previous?: CandidateSuppressionSnapshot | null,
  gateway: CandidateSuppressionQueryGateway = defaultSuppressionGateway,
): Promise<CandidateSuppressionSnapshot> => {
  const identities = getBoundedCandidateIdentities(candidates).filter((identity) =>
    !previous?.attemptedIdentities.has(candidateIdentityKey(identity)));
  if (identities.length === 0 && previous) return previous;
  if (identities.length === 0) {
    return createCandidateSuppressionSnapshot({ identities, rows: [], health: 'AVAILABLE', checked: true });
  }
  const result = await gateway.load(identities);
  const currentHealth: SuppressionSnapshotHealth = !result.authenticated
    ? 'UNAVAILABLE'
    : result.error
      ? 'DEGRADED'
      : 'AVAILABLE';
  return createCandidateSuppressionSnapshot({
    identities,
    rows: result.data ?? [],
    health: mergeHealth(previous?.health, currentHealth),
    previous,
    checked: currentHealth === 'AVAILABLE',
  });
};

export const addPersonalBlockToSuppressionSnapshot = (
  previous: CandidateSuppressionSnapshot | null,
  identity: CandidateIdentity,
): CandidateSuppressionSnapshot => {
  const now = new Date().toISOString();
  return createCandidateSuppressionSnapshot({
    identities: [identity],
    rows: [{
      id: 'local-user-block',
      user_id: 'current-user',
      provider: identity.provider,
      provider_id: identity.providerId,
      status: 'SUPPRESSED',
      reason: 'USER_BLOCK',
      created_at: now,
      updated_at: now,
    }],
    health: previous?.health ?? 'AVAILABLE',
    previous,
    checked: true,
  });
};

export const blockCandidateForCurrentUser = async (
  identity: CandidateIdentity,
): Promise<DataServiceResult<boolean>> => {
  if (!isValidCandidateIdentity(identity)) {
    return {
      data: null,
      error: { code: 'request_failed', message: "We couldn't save that right now. Your SponSay still works." },
      authenticated: false,
    };
  }
  const {
    dataFailure,
    dataSuccess,
    getAuthenticatedContext,
    noAuthenticatedUser,
    withRequestTimeout,
  } = await import('@/src/services/supabase/service');
  const context = await getAuthenticatedContext();
  if (!context) return noAuthenticatedUser();
  const values: TablesInsert<'candidate_suppressions'> = {
    user_id: context.user.id,
    provider: identity.provider.trim(),
    provider_id: identity.providerId.trim(),
    status: 'SUPPRESSED',
    reason: 'USER_BLOCK',
  };
  try {
    const { error } = await withRequestTimeout(
      context.client.from('candidate_suppressions').insert(values),
      'block-candidate',
    );
    if (error && error.code !== '23505') return dataFailure('block-candidate', error);
    return dataSuccess(true);
  } catch (error) {
    return dataFailure('block-candidate', error);
  }
};

export const unblockCandidateForCurrentUser = async (
  identity: CandidateIdentity,
): Promise<DataServiceResult<boolean>> => {
  if (!isValidCandidateIdentity(identity)) {
    return {
      data: null,
      error: { code: 'request_failed', message: "We couldn't save that right now. Your SponSay still works." },
      authenticated: false,
    };
  }
  const {
    dataFailure,
    dataSuccess,
    getAuthenticatedContext,
    noAuthenticatedUser,
    withRequestTimeout,
  } = await import('@/src/services/supabase/service');
  const context = await getAuthenticatedContext();
  if (!context) return noAuthenticatedUser();
  try {
    const { error } = await withRequestTimeout(
      context.client
        .from('candidate_suppressions')
        .delete()
        .eq('user_id', context.user.id)
        .eq('provider', identity.provider.trim())
        .eq('provider_id', identity.providerId.trim())
        .eq('status', 'SUPPRESSED')
        .eq('reason', 'USER_BLOCK'),
      'unblock-candidate',
    );
    if (error) return dataFailure('unblock-candidate', error);
    return dataSuccess(true);
  } catch (error) {
    return dataFailure('unblock-candidate', error);
  }
};
