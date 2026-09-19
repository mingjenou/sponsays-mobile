import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

import {
  executeBraveWebSearch,
  validateBraveWebSearchRequest,
} from '../_shared/braveWebSearch.ts';
import {
  inspectBraveWebLeads,
  WEB_SOURCE_INSPECTION_MODE,
} from '../_shared/webSourceInspection.ts';
import {
  appendApprovedSourceScope,
  approvedWebSourcesForLocality,
  filterApprovedWebLeads,
} from '../_shared/approvedWebSources.ts';

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { 'Content-Type': 'application/json' },
});

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

Deno.serve(async (request) => {
  if (request.method !== 'POST') {
    return json({ error: { code: 'INVALID_REQUEST', message: 'POST is required.' }, health: 'DEGRADED' }, 405);
  }

  const authorization = request.headers.get('Authorization');
  if (!authorization) {
    return json({ error: { code: 'UNAUTHENTICATED', message: 'Authentication is required.' }, health: 'UNAVAILABLE' }, 401);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const publishableKey = Deno.env.get('SUPABASE_ANON_KEY');
  if (!supabaseUrl || !publishableKey) {
    return json({ error: { code: 'PROVIDER_NOT_CONFIGURED', message: 'Web discovery is not configured.' }, health: 'MISCONFIGURED' }, 503);
  }

  const authClient = createClient(supabaseUrl, publishableKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false },
  });
  const { data: { user }, error: authError } = await authClient.auth.getUser();
  if (authError || !user) {
    return json({ error: { code: 'UNAUTHENTICATED', message: 'Authentication is required.' }, health: 'UNAVAILABLE' }, 401);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: { code: 'INVALID_REQUEST', message: 'Valid JSON is required.' }, health: 'DEGRADED' }, 400);
  }
  const inspectionMode = isRecord(body) ? body.inspectionMode : undefined;
  if (inspectionMode !== undefined && inspectionMode !== WEB_SOURCE_INSPECTION_MODE) {
    return json({ error: { code: 'INVALID_REQUEST', message: 'The inspection mode is invalid.' }, health: 'DEGRADED' }, 400);
  }
  const searchBody = isRecord(body)
    ? Object.fromEntries(Object.entries(body).filter(([key]) => key !== 'inspectionMode'))
    : body;
  const validated = validateBraveWebSearchRequest(searchBody);
  if (!validated.ok) {
    return json({ error: { code: validated.code, message: validated.message }, health: 'DEGRADED' }, 400);
  }

  const selectedProvider = Deno.env.get('WEB_SEARCH_PROVIDER')?.trim().toLocaleLowerCase();
  const apiKey = Deno.env.get('BRAVE_SEARCH_API_KEY')?.trim();
  if ((selectedProvider && selectedProvider !== 'brave') || !apiKey) {
    return json({ error: { code: 'PROVIDER_NOT_CONFIGURED', message: 'Web discovery is not configured.' }, health: 'MISCONFIGURED' }, 503);
  }

  const startedAt = Date.now();
  const approvedSources = inspectionMode === WEB_SOURCE_INSPECTION_MODE
    ? approvedWebSourcesForLocality(validated.value.coarseLocality)
    : [];
  if (inspectionMode === WEB_SOURCE_INSPECTION_MODE && approvedSources.length === 0) {
    return json({
      leads: [],
      inspections: [],
      health: 'HEALTHY',
      provider: 'brave-search',
      diagnostics: {
        resultCount: 0,
        approvedSourceCount: 0,
        latencyMs: Date.now() - startedAt,
        countryCodePresent: Boolean(validated.value.countryCode),
        marketCountryUnavailable: !validated.value.countryCode,
        geographyStrategy: validated.value.geographyStrategy,
        inspectionAttemptedCount: 0,
        inspectionSuccessCount: 0,
        structuredEventCount: 0,
        inspectionParseFailureCount: 0,
        inspectionLatencyMs: 0,
      },
    });
  }
  const scopedRequest = inspectionMode === WEB_SOURCE_INSPECTION_MODE
    ? {
        ...validated.value,
        query: appendApprovedSourceScope(validated.value.query, approvedSources),
      }
    : validated.value;
  const result = await executeBraveWebSearch(scopedRequest, apiKey);
  if (!result.ok) {
    const health = result.code === 'PROVIDER_RATE_LIMITED' || result.code === 'PROVIDER_TIMEOUT'
      ? 'DEGRADED'
      : 'UNAVAILABLE';
    return json({ error: { code: result.code, message: result.message }, health }, result.status);
  }

  const eligibleLeads = inspectionMode === WEB_SOURCE_INSPECTION_MODE
    ? filterApprovedWebLeads(result.leads, approvedSources)
    : result.leads;
  const inspection = inspectionMode === WEB_SOURCE_INSPECTION_MODE
    ? await inspectBraveWebLeads(eligibleLeads)
    : undefined;

  return json({
    leads: eligibleLeads,
    ...(inspection ? { inspections: inspection.inspections } : {}),
    health: 'HEALTHY',
    provider: 'brave-search',
    diagnostics: {
      resultCount: eligibleLeads.length,
      approvedSourceCount: approvedSources.length,
      latencyMs: Date.now() - startedAt,
      freshnessFilter: result.diagnostics.freshnessFilter,
      countryCodePresent: result.diagnostics.countryCodePresent,
      marketCountryUnavailable: result.diagnostics.marketCountryUnavailable,
      geographyStrategy: validated.value.geographyStrategy,
      ...(inspection ? {
        inspectionAttemptedCount: inspection.diagnostics.attemptedCount,
        inspectionSuccessCount: inspection.diagnostics.successCount,
        structuredEventCount: inspection.diagnostics.structuredEventCount,
        inspectionParseFailureCount: inspection.diagnostics.parseFailureCount,
        inspectionLatencyMs: inspection.diagnostics.latencyMs,
      } : {}),
    },
  });
});
