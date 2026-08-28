import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import {
  encodeGeoHash,
  normalizeTicketmasterResponse,
  TICKETMASTER_DISCOVERY_URL,
  validateEventProviderRequest,
} from '../../../src/features/discovery/ticketmaster.ts';

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { 'Content-Type': 'application/json' },
});

const ticketmasterDateTime = (value: string) => new Date(value).toISOString().replace('.000Z', 'Z');

Deno.serve(async (request) => {
  if (request.method !== 'POST') return json({ error: { code: 'METHOD_NOT_ALLOWED', message: 'POST is required.' } }, 405);
  const authorization = request.headers.get('Authorization');
  if (!authorization) return json({ error: { code: 'UNAUTHORIZED', message: 'Authentication is required.' } }, 401);
  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const publishableKey = Deno.env.get('SUPABASE_ANON_KEY');
  if (!supabaseUrl || !publishableKey) return json({ error: { code: 'SERVER_CONFIGURATION', message: 'Authentication is unavailable.' } }, 503);
  const authClient = createClient(supabaseUrl, publishableKey, { global: { headers: { Authorization: authorization } }, auth: { persistSession: false } });
  const { data: { user }, error: authError } = await authClient.auth.getUser();
  if (authError || !user) return json({ error: { code: 'UNAUTHORIZED', message: 'Authentication is required.' } }, 401);
  let body: unknown;
  try { body = await request.json(); } catch { return json({ error: { code: 'INVALID_REQUEST', message: 'Valid JSON is required.' } }, 400); }
  const validated = validateEventProviderRequest(body);
  if (!validated.ok) return json({ error: { code: 'INVALID_REQUEST', message: validated.message } }, 400);
  const apiKey = Deno.env.get('TICKETMASTER_API_KEY');
  if (!apiKey) return json({ error: { code: 'PROVIDER_NOT_CONFIGURED', message: 'Event discovery is not configured.' } }, 503);
  const value = validated.value;
  const requestedTime = Date.parse(value.requestedDateTime);
  const searchStart = new Date(
    value.timeMode === 'NOW'
      ? requestedTime - value.nowWindowMinutes * 60_000
      : requestedTime,
  ).toISOString();
  const end = new Date(Date.parse(value.requestedDateTime) + value.availabilityMinutes * 60_000).toISOString();
  const params = new URLSearchParams({
    apikey: apiKey,
    geoPoint: encodeGeoHash(value.latitude, value.longitude),
    radius: String(Math.ceil(value.radiusMeters / 1000)),
    unit: 'km',
    startDateTime: ticketmasterDateTime(searchStart),
    endDateTime: ticketmasterDateTime(end),
    size: String(value.maxCandidates),
    sort: 'date,asc',
  });
  if (value.query) params.set('keyword', value.query);
  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    const controller = new AbortController();
    timeout = setTimeout(() => controller.abort(), 8_000);
    const upstream = await fetch(`${TICKETMASTER_DISCOVERY_URL}?${params.toString()}`, { signal: controller.signal });
    if (!upstream.ok) return json({ error: { code: 'PROVIDER_ERROR', message: 'Event discovery is unavailable.' } }, 502);
    const payload = await upstream.json();
    return json({ candidates: normalizeTicketmasterResponse(payload, value).slice(0, value.maxCandidates), health: 'HEALTHY', source: 'ticketmaster_discovery' });
  } catch { return json({ error: { code: 'PROVIDER_TIMEOUT', message: 'Event discovery timed out.' } }, 504); }
  finally { if (timeout) clearTimeout(timeout); }
});
