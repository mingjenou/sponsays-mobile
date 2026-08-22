import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const AUTOCOMPLETE_URL = 'https://places.googleapis.com/v1/places:autocomplete';
const TIMEZONE_URL = 'https://maps.googleapis.com/maps/api/timezone/json';
const MAX_QUERY_LENGTH = 80;
const MAX_SUGGESTIONS = 5;
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const fetchBounded = async (url: string, init: RequestInit = {}): Promise<Response> => {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8_000);
  try { return await fetch(url, { ...init, signal: controller.signal }); }
  finally { clearTimeout(timeout); }
};

const authenticated = async (request: Request): Promise<boolean> => {
  const authorization = request.headers.get('Authorization');
  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const publishableKey = Deno.env.get('SUPABASE_ANON_KEY');
  if (!authorization || !supabaseUrl || !publishableKey) return false;
  const client = createClient(supabaseUrl, publishableKey, { global: { headers: { Authorization: authorization } }, auth: { persistSession: false } });
  const { data: { user }, error } = await client.auth.getUser();
  return !error && Boolean(user);
};

Deno.serve(async (request) => {
  if (request.method !== 'POST') return json({ error: { code: 'METHOD_NOT_ALLOWED', message: 'POST is required.' } }, 405);
  if (!(await authenticated(request))) return json({ error: { code: 'UNAUTHORIZED', message: 'Authentication is required.' } }, 401);
  let body: Record<string, unknown>;
  try { body = await request.json(); } catch { return json({ error: { code: 'INVALID_REQUEST', message: 'Valid JSON is required.' } }, 400); }
  const apiKey = Deno.env.get('GOOGLE_PLACES_API_KEY');
  if (!apiKey) return json({ error: { code: 'PROVIDER_NOT_CONFIGURED', message: 'Destination search is not configured.' } }, 503);
  if (body.mode === 'suggest') {
    const query = typeof body.query === 'string' ? body.query.trim() : '';
    if (query.length < 2 || query.length > MAX_QUERY_LENGTH) return json({ error: { code: 'INVALID_REQUEST', message: 'Destination query is invalid.' } }, 400);
    try {
      const upstream = await fetchBounded(AUTOCOMPLETE_URL, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': apiKey }, body: JSON.stringify({ input: query, includedPrimaryTypes: ['(cities)'], languageCode: 'en' }) });
      if (!upstream.ok) return json({ error: { code: 'PROVIDER_ERROR', message: 'Destination search is unavailable.' } }, 502);
      const payload = await upstream.json() as { suggestions?: unknown[] };
      const suggestions = (payload.suggestions ?? []).flatMap((item) => {
        if (!item || typeof item !== 'object') return [];
        const prediction = (item as { placePrediction?: Record<string, unknown> }).placePrediction;
        const placeId = typeof prediction?.placeId === 'string' ? prediction.placeId : undefined;
        const text = prediction?.text && typeof prediction.text === 'object' ? (prediction.text as { text?: unknown }).text : undefined;
        const structured = prediction?.structuredFormat && typeof prediction.structuredFormat === 'object' ? prediction.structuredFormat as Record<string, unknown> : undefined;
        const mainText = structured?.mainText && typeof structured.mainText === 'object' ? (structured.mainText as { text?: unknown }).text : undefined;
        const secondaryText = structured?.secondaryText && typeof structured.secondaryText === 'object' ? (structured.secondaryText as { text?: unknown }).text : undefined;
        return placeId && typeof text === 'string' && typeof mainText === 'string' ? [{ placeId, label: text, mainText, ...(typeof secondaryText === 'string' ? { secondaryText } : {}) }] : [];
      }).slice(0, MAX_SUGGESTIONS);
      return json({ suggestions, attribution: 'Google Maps' });
    } catch { return json({ error: { code: 'PROVIDER_TIMEOUT', message: 'Destination search timed out.' } }, 504); }
  }
  if (body.mode === 'resolve') {
    const placeId = typeof body.placeId === 'string' ? body.placeId : '';
    if (!placeId || placeId.length > 256 || !/^[A-Za-z0-9_.:-]+$/.test(placeId)) return json({ error: { code: 'INVALID_REQUEST', message: 'Destination selection is invalid.' } }, 400);
    try {
      const details = await fetchBounded(`https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}`, { headers: { 'X-Goog-Api-Key': apiKey, 'X-Goog-FieldMask': 'id,displayName,formattedAddress,location' } });
      if (!details.ok) return json({ error: { code: 'PROVIDER_ERROR', message: 'Destination details are unavailable.' } }, 502);
      const place = await details.json() as { id?: string; displayName?: { text?: string }; formattedAddress?: string; location?: { latitude?: number; longitude?: number } };
      const latitude = place.location?.latitude; const longitude = place.location?.longitude;
      if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return json({ error: { code: 'PROVIDER_ERROR', message: 'Destination coordinates are unavailable.' } }, 502);
      const timezone = await fetchBounded(`${TIMEZONE_URL}?location=${latitude},${longitude}&timestamp=${Math.floor(Date.now() / 1000)}&key=${encodeURIComponent(apiKey)}`);
      if (!timezone.ok) return json({ error: { code: 'PROVIDER_ERROR', message: 'Destination timezone is unavailable.' } }, 502);
      const zone = await timezone.json() as { status?: string; timeZoneId?: string };
      if (zone.status !== 'OK' || !zone.timeZoneId) return json({ error: { code: 'TIMEZONE_UNAVAILABLE', message: 'We could not safely resolve that destination timezone.' } }, 422);
      const label = place.formattedAddress || place.displayName?.text;
      if (!label) return json({ error: { code: 'PROVIDER_ERROR', message: 'Destination label is unavailable.' } }, 502);
      return json({ destination: { mode: 'destination', label, latitude, longitude, placeId: place.id ?? placeId, timeZone: zone.timeZoneId } });
    } catch { return json({ error: { code: 'PROVIDER_TIMEOUT', message: 'Destination lookup timed out.' } }, 504); }
  }
  if (body.mode === 'timezone') {
    const latitude = typeof body.latitude === 'number' ? body.latitude : NaN;
    const longitude = typeof body.longitude === 'number' ? body.longitude : NaN;
    if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90 || !Number.isFinite(longitude) || longitude < -180 || longitude > 180) return json({ error: { code: 'INVALID_REQUEST', message: 'Coordinates are invalid.' } }, 400);
    try {
      const timezone = await fetchBounded(`${TIMEZONE_URL}?location=${latitude},${longitude}&timestamp=${Math.floor(Date.now() / 1000)}&key=${encodeURIComponent(apiKey)}`);
      if (!timezone.ok) return json({ error: { code: 'PROVIDER_ERROR', message: 'Location timezone is unavailable.' } }, 502);
      const zone = await timezone.json() as { status?: string; timeZoneId?: string };
      if (zone.status !== 'OK' || !zone.timeZoneId) return json({ error: { code: 'TIMEZONE_UNAVAILABLE', message: 'We could not safely resolve this location timezone.' } }, 422);
      return json({ timeZone: zone.timeZoneId });
    } catch { return json({ error: { code: 'PROVIDER_TIMEOUT', message: 'Timezone lookup timed out.' } }, 504); }
  }
  return json({ error: { code: 'INVALID_REQUEST', message: 'Destination lookup mode is invalid.' } }, 400);
});
