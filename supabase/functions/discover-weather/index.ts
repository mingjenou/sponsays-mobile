import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

import {
  fetchOpenMeteoWeather,
  validateWeatherRequest,
} from '../_shared/openMeteoWeather.ts';

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { 'Content-Type': 'application/json' },
});

Deno.serve(async (request) => {
  if (request.method !== 'POST') {
    return json({ error: { code: 'INVALID_REQUEST', message: 'POST is required.' } }, 405);
  }
  const authorization = request.headers.get('Authorization');
  if (!authorization) {
    return json({ error: { code: 'UNAUTHENTICATED', message: 'Authentication is required.' } }, 401);
  }
  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const publishableKey = Deno.env.get('SUPABASE_ANON_KEY');
  if (!supabaseUrl || !publishableKey) {
    return json({ error: { code: 'PROVIDER_NOT_CONFIGURED', message: 'Weather is not configured.' } }, 503);
  }
  const authClient = createClient(supabaseUrl, publishableKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false },
  });
  const { data: { user }, error } = await authClient.auth.getUser();
  if (error || !user) {
    return json({ error: { code: 'UNAUTHENTICATED', message: 'Authentication is required.' } }, 401);
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: { code: 'INVALID_REQUEST', message: 'Valid JSON is required.' } }, 400);
  }
  const validated = validateWeatherRequest(body);
  if (!validated.ok) {
    return json({ error: { code: 'INVALID_REQUEST', message: validated.message } }, 400);
  }
  // The public/free Open-Meteo endpoint is intentionally unsupported: the MVP
  // requires a reviewed commercial customer plan and server-held API key.
  const provider = Deno.env.get('WEATHER_PROVIDER')?.trim().toLocaleLowerCase();
  const apiKey = Deno.env.get('OPEN_METEO_API_KEY')?.trim();
  if (provider !== 'open-meteo-customer' || !apiKey) {
    return json({ error: { code: 'PROVIDER_NOT_CONFIGURED', message: 'Weather is not configured.' } }, 503);
  }
  const context = await fetchOpenMeteoWeather(validated.value, apiKey);
  if (!context) {
    return json({ error: { code: 'PROVIDER_ERROR', message: 'Weather evidence is unavailable.' } }, 502);
  }
  return json({ context, health: 'HEALTHY' });
});
