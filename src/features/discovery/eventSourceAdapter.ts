import type { EventCandidate } from '@/src/types/place';

export interface EventSourceAdapter<TRequest, TPayload> {
  readonly provider: string;
  validateRequest(value: unknown): { ok: true; value: TRequest } | { ok: false; message: string };
  normalize(payload: TPayload, request: TRequest): EventCandidate[];
}

// Future adapters must use approved APIs, partner feeds, RSS/Atom, ICS, or
// explicitly permitted structured feeds. This seam is intentionally not a scraper.
