import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import {
  isGooglePhotoMediaUrl,
  isGooglePlacePhotoResourceName,
} from '../../../src/features/discovery/placePhoto.ts';

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { 'Content-Type': 'application/json' },
});

Deno.serve(async (request) => {
  if (request.method !== 'POST') {
    return json({ error: { code: 'METHOD_NOT_ALLOWED', message: 'POST is required.' } }, 405);
  }
  const authorization = request.headers.get('Authorization');
  if (!authorization) {
    return json({ error: { code: 'UNAUTHORIZED', message: 'Authentication is required.' } }, 401);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const publishableKey = Deno.env.get('SUPABASE_ANON_KEY');
  if (!supabaseUrl || !publishableKey) {
    return json({ error: { code: 'SERVER_CONFIGURATION', message: 'Authentication is unavailable.' } }, 503);
  }
  const authClient = createClient(supabaseUrl, publishableKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false },
  });
  const { data: { user }, error: authError } = await authClient.auth.getUser();
  if (authError || !user) {
    return json({ error: { code: 'UNAUTHORIZED', message: 'Authentication is required.' } }, 401);
  }

  let body: unknown;
  try { body = await request.json(); } catch {
    return json({ error: { code: 'INVALID_REQUEST', message: 'Valid JSON is required.' } }, 400);
  }
  const resourceName = body && typeof body === 'object'
    ? (body as Record<string, unknown>).photoResourceName
    : undefined;
  if (!isGooglePlacePhotoResourceName(resourceName)) {
    return json({ error: { code: 'INVALID_REQUEST', message: 'Photo resource is invalid.' } }, 400);
  }

  const apiKey = Deno.env.get('GOOGLE_PLACES_API_KEY');
  if (!apiKey) {
    return json({ error: { code: 'PROVIDER_NOT_CONFIGURED', message: 'Place photos are not configured.' } }, 503);
  }

  const url = new URL(`https://places.googleapis.com/v1/${resourceName}/media`);
  url.searchParams.set('maxWidthPx', '960');
  url.searchParams.set('maxHeightPx', '540');
  url.searchParams.set('skipHttpRedirect', 'true');
  url.searchParams.set('key', apiKey);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8_000);
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) {
      return json({ error: { code: 'PROVIDER_ERROR', message: 'Place photo is unavailable.' } }, 502);
    }
    const payload = await response.json() as { photoUri?: unknown };
    if (!isGooglePhotoMediaUrl(payload.photoUri)) {
      return json({ error: { code: 'INVALID_PROVIDER_RESPONSE', message: 'Place photo is unavailable.' } }, 502);
    }
    return json({ imageUrl: payload.photoUri });
  } catch {
    return json({ error: { code: 'PROVIDER_TIMEOUT', message: 'Place photo timed out.' } }, 504);
  } finally {
    clearTimeout(timeout);
  }
});
