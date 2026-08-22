import type { DiscoveryLocationSelection } from './types';

export interface DiscoverySearchCenter {
  latitude: number;
  longitude: number;
  label: string;
  source: 'device' | 'adelaide_fallback' | 'destination';
  message?: string;
}

export const getDiscoverySearchCenter = (
  selection: DiscoveryLocationSelection,
  current: DiscoverySearchCenter,
): DiscoverySearchCenter => selection.mode === 'destination'
  ? { latitude: selection.latitude, longitude: selection.longitude, label: selection.label, source: 'destination' }
  : current;
