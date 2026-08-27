import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

import {
  executeGoogleRoute,
  validateGoogleRouteRequest,
} from '../_shared/googleRoutes.ts';

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { 'Content-Type': 'application/json' },
});

const authenticated = async (request: Request): Promise<boolean> => {
  const authorization = request.headers.get('Authorization');
  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const publishableKey = Deno.env.get('SUPABASE_ANON_KEY');
  if (!authorization || !supabaseUrl || !publishableKey) return false;
  const client = createClient(supabaseUrl, publishableKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false },
  });
  const { data: { user }, error } = await client.auth.getUser();
  return !error && Boolean(user);
};

Deno.serve(async (request) => {
  if (request.method !== 'POST') {
    return json({ error: { code: 'INVALID_REQUEST', message: 'POST is required.' }, health: 'DEGRADED' }, 405);
  }
  if (!(await authenticated(request))) {
    return json({ error: { code: 'UNAUTHENTICATED', message: 'Authentication is required.' }, health: 'UNAVAILABLE' }, 401);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: { code: 'INVALID_REQUEST', message: 'Valid JSON is required.' }, health: 'DEGRADED' }, 400);
  }
  const validated = validateGoogleRouteRequest(body);
  if (!validated.ok) {
    return json({ error: { code: validated.code, message: validated.message }, health: 'DEGRADED' }, 400);
  }

  const apiKey = Deno.env.get('GOOGLE_ROUTES_API_KEY')?.trim();
  if (!apiKey) {
    return json({ error: { code: 'PROVIDER_NOT_CONFIGURED', message: 'Route estimates are not configured.' }, health: 'MISCONFIGURED' }, 503);
  }

  const startedAt = Date.now();
  const result = await executeGoogleRoute(validated.value, apiKey);
  if (!result.ok) {
    const health = result.code === 'PROVIDER_RATE_LIMITED' || result.code === 'PROVIDER_TIMEOUT'
      ? 'DEGRADED'
      : 'UNAVAILABLE';
    return json({ error: { code: result.code, message: result.message }, health }, result.status);
  }

  return json({
    route: result.route,
    health: 'HEALTHY',
    provider: 'google-routes',
    diagnostics: { latencyMs: Date.now() - startedAt },
  });
});
