export interface GoogleMapStyleRule {
  featureType?: string;
  elementType?: string;
  stylers: Record<string, string | number>[];
}

// The basemap provides quiet orientation; SponSays markers provide the opportunities.
// Keep the reference's warm land, pale water/parks and low-emphasis road network
// while hiding provider POIs that could look like eligible SponSays pins.
export const SPONSAYS_AROUND_ME_MAP_STYLE: GoogleMapStyleRule[] = [
  { featureType: 'landscape', elementType: 'geometry', stylers: [{ color: '#FFF6E6' }] },
  { featureType: 'landscape.man_made', elementType: 'geometry', stylers: [{ color: '#FFF9EF' }] },
  { featureType: 'administrative.land_parcel', elementType: 'labels', stylers: [{ visibility: 'off' }] },
  { featureType: 'poi', elementType: 'labels', stylers: [{ visibility: 'off' }] },
  { featureType: 'poi.business', elementType: 'geometry', stylers: [{ visibility: 'off' }] },
  { featureType: 'poi.park', elementType: 'geometry', stylers: [{ color: '#EAF2DE' }] },
  { featureType: 'transit', elementType: 'labels', stylers: [{ visibility: 'off' }] },
  { featureType: 'road', elementType: 'geometry.fill', stylers: [{ color: '#FFFFFF' }] },
  { featureType: 'road', elementType: 'geometry.stroke', stylers: [{ color: '#E6E9EE' }, { weight: 0.7 }] },
  { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: '#FAF3E8' }] },
  { featureType: 'road.highway', elementType: 'labels.icon', stylers: [{ visibility: 'off' }] },
  { featureType: 'road.local', elementType: 'labels', stylers: [{ visibility: 'simplified' }] },
  { featureType: 'road', elementType: 'labels.text.fill', stylers: [{ color: '#74747D' }] },
  { featureType: 'road', elementType: 'labels.text.stroke', stylers: [{ color: '#FFFFFF' }, { weight: 2 }] },
  { featureType: 'administrative.locality', elementType: 'labels.text.fill', stylers: [{ color: '#5C5C66' }] },
  { featureType: 'administrative.neighborhood', elementType: 'labels', stylers: [{ visibility: 'simplified' }] },
  { featureType: 'administrative.neighborhood', elementType: 'labels.text.fill', stylers: [{ color: '#74747D' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#DCEEFF' }] },
  { featureType: 'water', elementType: 'labels.text.fill', stylers: [{ color: '#6F8799' }] },
];
