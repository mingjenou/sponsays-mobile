import { Asset } from 'expo-asset';
import type { CandidateMapIcon } from './candidateMapPresentation';

const NORMAL_MARKERS: Record<CandidateMapIcon, number> = {
  restaurant: require('../../../assets/markers/restaurant.png'),
  wine: require('../../../assets/markers/wine.png'),
  cafe: require('../../../assets/markers/cafe.png'),
  'color-palette': require('../../../assets/markers/color-palette.png'),
  film: require('../../../assets/markers/film.png'),
  'musical-notes': require('../../../assets/markers/musical-notes.png'),
  leaf: require('../../../assets/markers/leaf.png'),
  'game-controller': require('../../../assets/markers/game-controller.png'),
  'bag-handle': require('../../../assets/markers/bag-handle.png'),
  camera: require('../../../assets/markers/camera.png'),
  calendar: require('../../../assets/markers/calendar.png'),
  location: require('../../../assets/markers/location.png'),
};

const FALLBACK_NORMAL_MARKER = NORMAL_MARKERS.location;

export const AROUND_ME_MARKER_ASSET_MODULES = [
  ...new Set(Object.values(NORMAL_MARKERS)),
];

let markerPreload: Promise<void> | undefined;

export const preloadAroundMeMarkerAssets = (): Promise<void> => {
  markerPreload ??= Asset.loadAsync(AROUND_ME_MARKER_ASSET_MODULES)
    .then(() => undefined)
    .catch((error: unknown) => {
      markerPreload = undefined;
      throw error;
    });
  return markerPreload;
};

export const getAroundMeMarkerImage = (
  icon: CandidateMapIcon,
): number => NORMAL_MARKERS[icon] ?? FALLBACK_NORMAL_MARKER;
