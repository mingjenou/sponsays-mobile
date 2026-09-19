import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import test from 'node:test';

import {
  normalizeRecommendationReportInput,
  RECOMMENDATION_REPORT_REASONS,
} from '../src/features/recommendations/reportService';
import {
  addPersonalBlockToSuppressionSnapshot,
  getBoundedCandidateIdentities,
  loadCandidateSuppressionSnapshot,
  MAX_SUPPRESSION_IDENTITIES,
  type CandidateSuppression,
  type CandidateSuppressionQueryGateway,
} from '../src/features/recommendations/suppressionService';
import {
  buildResultControlledPool,
} from '../src/features/recommendations/resultControls';
import type { EligibilityContext } from '../src/features/recommendations/eligibility';
import {
  trackRecommendationPersistence,
  waitForRecommendationPersistence,
} from '../src/features/recommendations/persistenceReadiness';
import type { PlaceCandidate } from '../src/types/place';

const migrationPath = resolve('supabase/migrations/20260827130741_reports_personal_blocks_moderation.sql');
const reportIndexMigrationPath = resolve(
  'supabase/migrations/20260827131005_add_recommendation_reports_recommendation_index.sql',
);
const NOW = '2030-08-20T10:00:00.000Z';
const CENTER = { latitude: -34.9285, longitude: 138.6007 };

const candidate = (id: string): PlaceCandidate => ({
  id,
  providerId: id,
  provider: 'google_places',
  source: 'google_places_nearby_search',
  kind: 'PLACE',
  name: id,
  primaryType: 'cafe',
  types: ['cafe'],
  latitude: CENTER.latitude,
  longitude: CENTER.longitude,
  isOpen: true,
  regularOpeningPeriods: [{ open: { day: 0, hour: 0, minute: 0 } }],
  tags: ['cafe'],
});

const eligibilityContext = (rejectedPlaceIds: readonly string[] = []): EligibilityContext => ({
  locationMode: 'CURRENT',
  searchCenter: CENTER,
  timeZone: 'Australia/Adelaide',
  requestedDateTime: NOW,
  timeMode: 'NOW',
  availabilityMinutes: 120,
  maximumDistanceKm: 20,
  query: '',
  rejectedPlaceIds,
  recentRecommendations: [],
  now: new Date(NOW),
});

const suppressionRow = (
  providerId: string,
  status: CandidateSuppression['status'],
  reason: CandidateSuppression['reason'],
  userId: string | null,
): CandidateSuppression => ({
  id: `${providerId}-${status}`,
  user_id: userId,
  provider: 'google_places',
  provider_id: providerId,
  status,
  reason,
  created_at: NOW,
  updated_at: NOW,
});

test('report migration derives immutable identity from an owned persisted recommendation', async () => {
  const sql = await readFile(migrationPath, 'utf8');
  assert.match(sql, /create table public\.recommendation_reports/);
  assert.match(sql, /alter table public\.recommendation_reports enable row level security/);
  assert.match(sql, /before insert on public\.recommendation_reports[\s\S]*derive_recommendation_report_identity/);
  assert.match(sql, /where recommendation\.id = new\.recommendation_id[\s\S]*recommendation\.user_id = \(select auth\.uid\(\)\)/);
  assert.match(sql, /new\.user_id := \(select auth\.uid\(\)\)/);
  assert.match(sql, /new\.provider := owned_recommendation\.source/);
  assert.match(sql, /new\.provider_id := owned_recommendation\.external_place_id/);
  assert.match(sql, /new\.candidate_kind := owned_recommendation\.candidate_kind/);
  assert.match(sql, /new\.status := 'SUBMITTED'/);
  assert.match(sql, /new\.reviewed_at := null/);
  assert.match(sql, /using \(\(select auth\.uid\(\)\) = user_id\)/);
  assert.match(sql, /unique index recommendation_reports_user_recommendation_unique/);
});

test('report recommendation foreign key has its live covering index migration', async () => {
  const sql = await readFile(reportIndexMigrationPath, 'utf8');
  assert.match(sql, /recommendation_reports_recommendation_idx/);
  assert.match(sql, /on public\.recommendation_reports \(recommendation_id\)/);
});

test('report database states, notes, grants and client payload are bounded', async () => {
  const [sql, service] = await Promise.all([
    readFile(migrationPath, 'utf8'),
    readFile(resolve('src/features/recommendations/reportService.ts'), 'utf8'),
  ]);
  RECOMMENDATION_REPORT_REASONS.forEach((reason) => assert.match(sql, new RegExp(`'${reason}'`)));
  assert.match(sql, /char_length\(notes\) <= 500/);
  assert.match(sql, /status in \('SUBMITTED', 'REVIEWED', 'DISMISSED'\)/);
  assert.match(sql, /grant select, insert on table public\.recommendation_reports to authenticated/);
  assert.doesNotMatch(sql, /grant[^;]*update[^;]*recommendation_reports[^;]*authenticated/i);
  assert.doesNotMatch(sql, /grant[^;]*delete[^;]*recommendation_reports[^;]*authenticated/i);
  const values = normalizeRecommendationReportInput({
    recommendationId: 'recommendation-id',
    reason: 'WRONG_LOCATION',
    notes: '  concise note  ',
  });
  assert.deepEqual(values, {
    recommendation_id: 'recommendation-id',
    reason: 'WRONG_LOCATION',
    notes: 'concise note',
  });
  assert.equal(normalizeRecommendationReportInput({
    recommendationId: 'recommendation-id', reason: 'OTHER', notes: 'x'.repeat(501),
  }), undefined);
  assert.doesNotMatch(service, /provider_id\s*:|provider\s*:|candidate_kind\s*:|user_id\s*:/);
});

test('suppression migration enforces personal and global scope with least-privilege RLS', async () => {
  const sql = await readFile(migrationPath, 'utf8');
  assert.match(sql, /create table public\.candidate_suppressions/);
  assert.match(sql, /alter table public\.candidate_suppressions enable row level security/);
  assert.match(sql, /using \(user_id is null or \(select auth\.uid\(\)\) = user_id\)/);
  assert.match(sql, /user_id = \(select auth\.uid\(\)\)[\s\S]*status = 'SUPPRESSED'[\s\S]*reason = 'USER_BLOCK'/);
  assert.match(sql, /create policy "Users can delete own personal blocks"[\s\S]*user_id = \(select auth\.uid\(\)\)/);
  assert.doesNotMatch(sql, /create policy[^;]+for update[^;]+candidate_suppressions/i);
  assert.match(sql, /candidate_suppressions_personal_identity_unique[\s\S]*where user_id is not null/);
  assert.match(sql, /candidate_suppressions_global_identity_unique[\s\S]*where user_id is null/);
  assert.match(sql, /user_id is null[\s\S]*reason in \([\s\S]*'MODERATION_POLICY'/);
  assert.match(sql, /user_id is not null[\s\S]*status = 'SUPPRESSED'[\s\S]*reason = 'USER_BLOCK'/);
});

test('suppression tables store only minimal identity and control metadata', async () => {
  const sql = await readFile(migrationPath, 'utf8');
  const tableDefinitions = sql.slice(
    sql.indexOf('create table public.recommendation_reports'),
    sql.indexOf('create unique index recommendation_reports_user_recommendation_unique'),
  ) + sql.slice(
    sql.indexOf('create table public.candidate_suppressions'),
    sql.indexOf('create unique index candidate_suppressions_personal_identity_unique'),
  );
  assert.doesNotMatch(tableDefinitions, /latitude|longitude|address|description|image_url|photo|opening_hours|route|brave|raw_provider/i);
});

test('suppression snapshot combines personal and global evidence by strict precedence', async () => {
  const candidates = [candidate('none'), candidate('personal'), candidate('review'), candidate('global')];
  const gateway: CandidateSuppressionQueryGateway = {
    async load() {
      return {
        authenticated: true,
        error: null,
        data: [
          suppressionRow('personal', 'SUPPRESSED', 'USER_BLOCK', 'user-1'),
          suppressionRow('review', 'REVIEW_REQUIRED', 'SAFETY_REVIEW', null),
          suppressionRow('global', 'REVIEW_REQUIRED', 'LEGAL_REVIEW', null),
          suppressionRow('global', 'SUPPRESSED', 'MODERATION_POLICY', null),
        ],
      };
    },
  };
  const snapshot = await loadCandidateSuppressionSnapshot(candidates, null, gateway);
  assert.equal(snapshot.health, 'AVAILABLE');
  assert.equal(snapshot.getEvidence(candidates[0]!).status, 'NONE');
  assert.equal(snapshot.getEvidence(candidates[1]!).reason, 'USER_BLOCK');
  assert.equal(snapshot.getEvidence(candidates[2]!).status, 'REVIEW_REQUIRED');
  assert.equal(snapshot.getEvidence(candidates[3]!).status, 'SUPPRESSED');
  const pool = buildResultControlledPool(candidates, eligibilityContext(), {
    suppressionProvider: snapshot,
  });
  assert.deepEqual(pool.eligibleCandidates.map(({ id }) => id), ['none']);
  assert.equal(pool.decisions.get('google_places:personal')?.disposition, 'HARD_EXCLUDE');
  assert.equal(pool.decisions.get('google_places:review')?.disposition, 'REQUIRE_VERIFICATION');
  assert.equal(pool.decisions.get('google_places:global')?.disposition, 'HARD_EXCLUDE');
});

test('snapshot failure is degraded, observable, and preserves current engine behavior', async () => {
  const open = candidate('open');
  const snapshot = await loadCandidateSuppressionSnapshot([open], null, {
    async load() {
      return {
        authenticated: true,
        data: null,
        error: { code: 'request_failed', message: 'safe degraded state' },
      };
    },
  });
  assert.equal(snapshot.health, 'DEGRADED');
  assert.equal(snapshot.diagnostics.checkedCount, 0);
  assert.equal(snapshot.diagnostics.unknownCount, 1);
  assert.doesNotThrow(() => buildResultControlledPool([open], eligibilityContext(), {
    suppressionProvider: snapshot,
  }));
  assert.deepEqual(
    buildResultControlledPool([open], eligibilityContext(), { suppressionProvider: snapshot })
      .eligibleCandidates.map(({ id }) => id),
    ['open'],
  );
});

test('one session snapshot is reused for replacement and expands only for new identities', async () => {
  let calls = 0;
  const loaded: string[][] = [];
  const gateway: CandidateSuppressionQueryGateway = {
    async load(identities) {
      calls += 1;
      loaded.push(identities.map(({ providerId }) => providerId));
      return { authenticated: true, error: null, data: [] };
    },
  };
  const initial = [candidate('one'), candidate('two')];
  const first = await loadCandidateSuppressionSnapshot(initial, null, gateway);
  const replacement = await loadCandidateSuppressionSnapshot(initial, first, gateway);
  assert.equal(replacement, first);
  assert.equal(calls, 1);
  const expanded = await loadCandidateSuppressionSnapshot([...initial, candidate('three')], replacement, gateway);
  assert.equal(calls, 2);
  assert.deepEqual(loaded, [['one', 'two'], ['three']]);
  assert.equal(expanded.diagnostics.checkedCount, 3);
});

test('candidate identity queries are deduplicated and capped at fifty', () => {
  const candidates = Array.from({ length: 70 }, (_, index) => candidate(String(index % 60)));
  const identities = getBoundedCandidateIdentities(candidates);
  assert.equal(identities.length, MAX_SUPPRESSION_IDENTITIES);
  assert.equal(new Set(identities.map(({ providerId }) => providerId)).size, MAX_SUPPRESSION_IDENTITIES);
});

test('a successful personal block immediately hard-excludes the current identity', () => {
  const blocked = candidate('blocked-now');
  const snapshot = addPersonalBlockToSuppressionSnapshot(null, {
    provider: blocked.provider,
    providerId: blocked.providerId,
  });
  const pool = buildResultControlledPool([blocked], eligibilityContext(), {
    suppressionProvider: snapshot,
  });
  assert.deepEqual(pool.eligibleCandidates, []);
  assert.equal(pool.decisions.get('google_places:blocked-now')?.disposition, 'HARD_EXCLUDE');
});

test('a reported identity uses existing same-session rejection behavior', () => {
  const reported = candidate('reported-now');
  const pool = buildResultControlledPool([reported], eligibilityContext([reported.providerId]));
  assert.deepEqual(pool.eligibleCandidates, []);
  assert.ok(pool.decisions.get('google_places:reported-now')?.reasons.includes('ALREADY_SHOWN'));
});

test('recommendation persistence readiness distinguishes durable success from failure', async () => {
  trackRecommendationPersistence('report-ready', Promise.resolve(true));
  trackRecommendationPersistence('report-failed', Promise.resolve(false));
  assert.equal(await waitForRecommendationPersistence('report-ready'), true);
  assert.equal(await waitForRecommendationPersistence('report-failed'), false);
  assert.equal(await waitForRecommendationPersistence('report-missing'), false);
});

test('authenticated live results expose quiet report/block actions while demo stays hidden', async () => {
  const [screen, actions] = await Promise.all([
    readFile(resolve('app/(tabs)/do.tsx'), 'utf8'),
    readFile(resolve('src/features/recommendations/RecommendationModerationActions.tsx'), 'utf8'),
  ]);
  assert.match(screen, /moderationEnabled=\{Boolean\(user && recommendation\.place\.provider !== 'mock'\)\}/);
  assert.match(screen, /waitForRecommendationPersistence\(recommendationId\)/);
  assert.match(screen, /advanceFromCurrentRecommendation\(false\)/);
  assert.match(actions, /Recommendation options/);
  assert.match(actions, /Report an issue/);
  assert.match(actions, /Don&apos;t show me this again/);
  assert.match(screen, /label="View Experience"/);
  assert.match(screen, />Show me another</);
});

test('moderation integration does not alter stable acquisition or decision authorities', async () => {
  const stableFiles = [
    'src/features/discovery/surpriseDiscovery.ts',
    'src/features/recommendations/decisionPolicy.ts',
    'src/features/recommendations/outdoorNature.ts',
    'src/features/discovery/searchIntelligence/searchOrchestrator.ts',
    'app/(tabs)/around-me.tsx',
    'src/features/discovery/mapIntelligence.ts',
    'src/features/discovery/eventIntelligence.ts',
    'supabase/functions/compute-route/index.ts',
    'supabase/functions/discover-web/index.ts',
  ];
  const sources = await Promise.all(stableFiles.map((file) => readFile(resolve(file), 'utf8')));
  sources.forEach((source, index) => {
    assert.doesNotMatch(source, /recommendation_reports|candidate_suppressions|WebSearchLead.*recommend/i,
      stableFiles[index] ?? 'stable system');
  });
});
