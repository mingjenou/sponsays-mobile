const recommendationReadiness = new Map<string, Promise<boolean>>();
const MAX_TRACKED_RECOMMENDATIONS = 100;

export const trackRecommendationPersistence = (
  recommendationId: string,
  persistence: Promise<unknown>,
): void => {
  const ready = persistence.then(
    (result) => result === true,
    () => false,
  );
  recommendationReadiness.set(recommendationId, ready);
  while (recommendationReadiness.size > MAX_TRACKED_RECOMMENDATIONS) {
    const oldest = recommendationReadiness.keys().next().value;
    if (typeof oldest !== 'string') break;
    recommendationReadiness.delete(oldest);
  }
};

export const waitForRecommendationPersistence = async (
  recommendationId: string,
): Promise<boolean> => await recommendationReadiness.get(recommendationId) ?? false;
