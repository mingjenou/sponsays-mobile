export const validateDestinationApply = ({
  destinationBusy,
  destinationQuery,
  destinationRequiresSelection,
}: {
  destinationBusy: boolean;
  destinationQuery: string;
  destinationRequiresSelection: boolean;
}): string | undefined => {
  if (destinationBusy) return 'Wait for the destination to finish resolving.';
  if (destinationRequiresSelection && destinationQuery.trim()) {
    return 'Choose a destination from the suggestions.';
  }
  return undefined;
};
