export interface RecommendationPersistenceCoordinator {
  commitShownRecommendation: (
    userId: string,
    operations: {
      createSession?: (expectedUserId: string) => Promise<boolean>;
      persistShownRecommendation: (expectedUserId: string) => Promise<boolean>;
    },
  ) => Promise<boolean | undefined>;
  enqueueCommittedOperation: <T>(
    userId: string,
    operation: (expectedUserId: string) => Promise<T>,
  ) => Promise<T | undefined>;
}

interface RecommendationPersistenceCoordinatorOptions {
  getActiveUserId: () => string | null;
  onError?: (error: unknown) => void;
}

export const createRecommendationPersistenceCoordinator = (
  options: RecommendationPersistenceCoordinatorOptions,
): RecommendationPersistenceCoordinator => {
  let queue: Promise<void> = Promise.resolve();

  const enqueueCommittedOperation = <T>(
    userId: string,
    operation: (expectedUserId: string) => Promise<T>,
  ): Promise<T | undefined> => {
    const queuedOperation = queue.then(async () => {
      if (options.getActiveUserId() !== userId) return undefined;
      return operation(userId);
    });
    queue = queuedOperation.then(
      () => undefined,
      () => undefined,
    );
    return queuedOperation.catch((error: unknown) => {
      options.onError?.(error);
      return undefined;
    });
  };

  const commitShownRecommendation: RecommendationPersistenceCoordinator['commitShownRecommendation'] = (
    userId,
    operations,
  ) => {
    let sessionReady = !operations.createSession;
    const createSession = operations.createSession;
    if (createSession) {
      void enqueueCommittedOperation(userId, async (expectedUserId) => {
        sessionReady = await createSession(expectedUserId);
        return sessionReady;
      });
    }

    return enqueueCommittedOperation(userId, async (expectedUserId) => (
      sessionReady ? operations.persistShownRecommendation(expectedUserId) : false
    ));
  };

  return {
    commitShownRecommendation,
    enqueueCommittedOperation,
  };
};
