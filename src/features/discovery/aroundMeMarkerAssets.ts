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

const SELECTED_MARKERS: Record<CandidateMapIcon, number> = {
  restaurant: require('../../../assets/markers/restaurant-selected.png'),
  wine: require('../../../assets/markers/wine-selected.png'),
  cafe: require('../../../assets/markers/cafe-selected.png'),
  'color-palette': require('../../../assets/markers/color-palette-selected.png'),
  film: require('../../../assets/markers/film-selected.png'),
  'musical-notes': require('../../../assets/markers/musical-notes-selected.png'),
  leaf: require('../../../assets/markers/leaf-selected.png'),
  'game-controller': require('../../../assets/markers/game-controller-selected.png'),
  'bag-handle': require('../../../assets/markers/bag-handle-selected.png'),
  camera: require('../../../assets/markers/camera-selected.png'),
  calendar: require('../../../assets/markers/calendar-selected.png'),
  location: require('../../../assets/markers/location-selected.png'),
};

export const getAroundMeMarkerImage = (
  icon: CandidateMapIcon,
  selected: boolean,
): number => selected ? SELECTED_MARKERS[icon] : NORMAL_MARKERS[icon];
