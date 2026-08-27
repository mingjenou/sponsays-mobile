import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

import {
  executeBraveWebSearch,
  validateBraveWebSearchRequest,
} from '../_shared/braveWebSearch.ts';

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { 'Content-Type': 'application/json' },
});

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
  const validated = validateBraveWebSearchRequest(body);
  if (!validated.ok) {
    return json({ error: { code: validated.code, message: validated.message }, health: 'DEGRADED' }, 400);
  }

  const selectedProvider = Deno.env.get('WEB_SEARCH_PROVIDER')?.trim().toLocaleLowerCase();
  const apiKey = Deno.env.get('BRAVE_SEARCH_API_KEY')?.trim();
  if ((selectedProvider && selectedProvider !== 'brave') || !apiKey) {
    return json({ error: { code: 'PROVIDER_NOT_CONFIGURED', message: 'Web discovery is not configured.' }, health: 'MISCONFIGURED' }, 503);
  }

  const startedAt = Date.now();
  const result = await executeBraveWebSearch(validated.value, apiKey);
  if (!result.ok) {
    const health = result.code === 'PROVIDER_RATE_LIMITED' || result.code === 'PROVIDER_TIMEOUT'
      ? 'DEGRADED'
      : 'UNAVAILABLE';
    return json({ error: { code: result.code, message: result.message }, health }, result.status);
  }

  return json({
    leads: result.leads,
    health: 'HEALTHY',
    provider: 'brave-search',
    diagnostics: {
      resultCount: result.leads.length,
      latencyMs: Date.now() - startedAt,
      freshnessFilter: result.diagnostics.freshnessFilter,
      countryCodePresent: result.diagnostics.countryCodePresent,
      marketCountryUnavailable: result.diagnostics.marketCountryUnavailable,
      geographyStrategy: validated.value.geographyStrategy,
    },
  });
});
