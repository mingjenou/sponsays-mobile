export const isSafeSourceUrl = (value: string | undefined): value is string => {
  if (!value) return false;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && Boolean(url.hostname);
  } catch {
    return false;
  }
};

export const isGoogleMapsUrl = (value: string | undefined): value is string => {
  if (!isSafeSourceUrl(value)) return false;
  const url = new URL(value);
  const hostname = url.hostname.toLowerCase();
  const pathname = url.pathname.toLowerCase();
  return hostname === 'maps.google.com'
    || hostname === 'maps.app.goo.gl'
    || (hostname === 'goo.gl' && pathname.startsWith('/maps'))
    || (hostname.endsWith('.google.com') && pathname.startsWith('/maps'));
};

export const isSafeReadMoreUrl = (value: string | undefined): value is string =>
  isSafeSourceUrl(value) && !isGoogleMapsUrl(value);
