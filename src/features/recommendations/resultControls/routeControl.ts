import type { ResultRouteControlEvidence, RouteControlDecision } from './types';

const unknownRouteDecision = (
  evidence: ResultRouteControlEvidence,
): RouteControlDecision => ({
  disposition: 'ALLOW',
  reasons: ['ROUTE_EVIDENCE_UNKNOWN'],
  evidenceStatus: 'UNKNOWN',
  travelModeAuthority: evidence.travelModeAuthority,
});

export const evaluateRouteControl = (
  evidence: ResultRouteControlEvidence,
): RouteControlDecision => {
  const { evaluation } = evidence;
  const authoritativeRoute = evidence.locationMode === 'CURRENT' &&
    evidence.authoritativeOrigin &&
    Boolean(evaluation.route) &&
    evaluation.arrivalFeasibility.source === 'ROUTE' &&
    evaluation.arrivalFeasibility.confidence === 'HIGH' &&
    evaluation.diagnostics.providerStatus === 'HEALTHY';

  if (!authoritativeRoute || evidence.travelModeAuthority === 'UNKNOWN') {
    return unknownRouteDecision(evidence);
  }
  if (evaluation.arrivalFeasibility.feasible) {
    return {
      disposition: 'ALLOW',
      reasons: [],
      evidenceStatus: 'CONFIRMED',
      travelModeAuthority: evidence.travelModeAuthority,
    };
  }
  return {
    disposition: evidence.travelModeAuthority === 'EXPLICIT' ? 'HARD_EXCLUDE' : 'SOFT_CONTROL',
    reasons: ['ROUTE_MODE_INFEASIBLE'],
    evidenceStatus: 'CONFIRMED',
    travelModeAuthority: evidence.travelModeAuthority,
  };
};
