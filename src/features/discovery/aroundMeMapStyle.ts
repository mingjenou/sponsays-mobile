export interface GoogleMapStyleRule {
  featureType?: string;
  elementType?: string;
  stylers: Record<string, string | number>[];
}

// The basemap provides orientation; SponSays markers provide the opportunities.
// Hiding POI labels/icons keeps Google businesses from looking like eligible pins.
export const SPONSAYS_AROUND_ME_MAP_STYLE: GoogleMapStyleRule[] = [
  { featureType: 'poi', elementType: 'labels', stylers: [{ visibility: 'off' }] },
  { featureType: 'poi.business', elementType: 'geometry', stylers: [{ visibility: 'off' }] },
  { featureType: 'transit.station', elementType: 'labels.icon', stylers: [{ visibility: 'off' }] },
  { featureType: 'transit.station', elementType: 'labels.text', stylers: [{ visibility: 'off' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ saturation: -35 }, { lightness: 18 }] },
  { featureType: 'road', elementType: 'labels.text.fill', stylers: [{ color: '#5C6270' }] },
  { featureType: 'administrative.locality', elementType: 'labels.text.fill', stylers: [{ color: '#353943' }] },
  { featureType: 'landscape', elementType: 'geometry', stylers: [{ color: '#F4F1EA' }] },
  { featureType: 'poi.park', elementType: 'geometry', stylers: [{ color: '#DDE9D8' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#CFE6F4' }] },
];
