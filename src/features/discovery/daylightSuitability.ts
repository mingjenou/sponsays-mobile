export type DaylightSuitability = 'DAYLIGHT' | 'TWILIGHT' | 'DARK' | 'UNKNOWN';

const radians = (degrees: number): number => degrees * Math.PI / 180;
const degrees = (value: number): number => value * 180 / Math.PI;
const normalizeDegrees = (value: number): number => ((value % 360) + 360) % 360;

/**
 * Deterministic NOAA-style solar elevation approximation. It depends only on
 * the candidate coordinates and immutable decision instant; no device locale
 * or network clock participates.
 */
export const solarElevationDegrees = (
  latitude: number,
  longitude: number,
  at: Date,
): number | undefined => {
  const timestamp = at.getTime();
  if (!Number.isFinite(timestamp) || !Number.isFinite(latitude) || !Number.isFinite(longitude) ||
    latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) return undefined;

  const julianDay = timestamp / 86_400_000 + 2_440_587.5;
  const centuries = (julianDay - 2_451_545) / 36_525;
  const geometricMeanLongitude = normalizeDegrees(
    280.46646 + centuries * (36_000.76983 + centuries * 0.0003032),
  );
  const geometricMeanAnomaly = 357.52911 + centuries * (35_999.05029 - 0.0001537 * centuries);
  const eccentricity = 0.016708634 - centuries * (0.000042037 + 0.0000001267 * centuries);
  const equationOfCenter = Math.sin(radians(geometricMeanAnomaly)) *
      (1.914602 - centuries * (0.004817 + 0.000014 * centuries)) +
    Math.sin(radians(2 * geometricMeanAnomaly)) * (0.019993 - 0.000101 * centuries) +
    Math.sin(radians(3 * geometricMeanAnomaly)) * 0.000289;
  const trueLongitude = geometricMeanLongitude + equationOfCenter;
  const omega = 125.04 - 1934.136 * centuries;
  const apparentLongitude = trueLongitude - 0.00569 - 0.00478 * Math.sin(radians(omega));
  const meanObliquity = 23 + (26 + ((21.448 - centuries *
    (46.815 + centuries * (0.00059 - centuries * 0.001813)))) / 60) / 60;
  const correctedObliquity = meanObliquity + 0.00256 * Math.cos(radians(omega));
  const declination = degrees(Math.asin(
    Math.sin(radians(correctedObliquity)) * Math.sin(radians(apparentLongitude)),
  ));
  const y = Math.tan(radians(correctedObliquity / 2)) ** 2;
  const equationOfTime = 4 * degrees(
    y * Math.sin(2 * radians(geometricMeanLongitude)) -
    2 * eccentricity * Math.sin(radians(geometricMeanAnomaly)) +
    4 * eccentricity * y * Math.sin(radians(geometricMeanAnomaly)) *
      Math.cos(2 * radians(geometricMeanLongitude)) -
    0.5 * y * y * Math.sin(4 * radians(geometricMeanLongitude)) -
    1.25 * eccentricity * eccentricity * Math.sin(2 * radians(geometricMeanAnomaly)),
  );
  const utcMinutes = at.getUTCHours() * 60 + at.getUTCMinutes() +
    at.getUTCSeconds() / 60 + at.getUTCMilliseconds() / 60_000;
  const trueSolarMinutes = ((utcMinutes + equationOfTime + 4 * longitude) % 1_440 + 1_440) % 1_440;
  const hourAngle = trueSolarMinutes / 4 < 0 ? trueSolarMinutes / 4 + 180 : trueSolarMinutes / 4 - 180;
  const cosineZenith = Math.sin(radians(latitude)) * Math.sin(radians(declination)) +
    Math.cos(radians(latitude)) * Math.cos(radians(declination)) * Math.cos(radians(hourAngle));
  return 90 - degrees(Math.acos(Math.min(1, Math.max(-1, cosineZenith))));
};

export const classifyDaylightSuitability = (
  latitude: number,
  longitude: number,
  at: Date,
): DaylightSuitability => {
  const elevation = solarElevationDegrees(latitude, longitude, at);
  if (elevation === undefined) return 'UNKNOWN';
  if (elevation >= 0) return 'DAYLIGHT';
  if (elevation >= -6) return 'TWILIGHT';
  return 'DARK';
};
