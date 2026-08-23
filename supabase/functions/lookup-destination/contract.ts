export interface ResolvedDestinationResponseInput {
  label: string;
  latitude: number;
  longitude: number;
  placeId: string;
  timeZone: string;
}

export const createResolvedDestinationResponse = ({
  label,
  latitude,
  longitude,
  placeId,
  timeZone,
}: ResolvedDestinationResponseInput) => ({
  destination: {
    mode: 'destination' as const,
    label,
    latitude,
    longitude,
    placeId,
    timeZone,
  },
});
