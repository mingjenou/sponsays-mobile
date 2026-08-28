export type DecisionRequestId = number;

type TimerHandle = ReturnType<typeof setTimeout>;

export interface DecisionRequestScheduler {
  set: (callback: () => void, delayMs: number) => TimerHandle;
  clear: (handle: TimerHandle) => void;
}

const defaultScheduler: DecisionRequestScheduler = {
  set: (callback, delayMs) => setTimeout(callback, delayMs),
  clear: (handle) => clearTimeout(handle),
};

export interface DecisionRequestLifecycle {
  begin: () => DecisionRequestId;
  invalidate: () => void;
  isCurrent: (requestId: DecisionRequestId) => boolean;
  schedule: (requestId: DecisionRequestId, delayMs: number, reveal: () => void) => boolean;
}

export const createDecisionRequestLifecycle = (
  scheduler: DecisionRequestScheduler = defaultScheduler,
): DecisionRequestLifecycle => {
  let generation = 0;
  let revealTimer: TimerHandle | undefined;

  const clearRevealTimer = () => {
    if (revealTimer === undefined) return;
    scheduler.clear(revealTimer);
    revealTimer = undefined;
  };

  const invalidate = () => {
    generation += 1;
    clearRevealTimer();
  };

  return {
    begin: () => {
      invalidate();
      return generation;
    },
    invalidate,
    isCurrent: (requestId) => requestId === generation,
    schedule: (requestId, delayMs, reveal) => {
      if (requestId !== generation) return false;
      clearRevealTimer();
      revealTimer = scheduler.set(() => {
        revealTimer = undefined;
        if (requestId === generation) reveal();
      }, delayMs);
      return true;
    },
  };
};
