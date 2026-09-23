# Production-readiness gate matrix

This matrix is separate from automated build evidence. `LOCAL PASS` means only that the checked-out code passed the named local gate; it never closes physical, deployment, legal or release approval.

| Gate | Current status | Evidence required to close | Release authority |
| --- | --- | --- | --- |
| Physical iPhone | NOT TESTED | Exact clean remote-equal candidate SHA; real device; authenticated founder account; location permission allow/deny/retry; 1 km Around Me viewport; moved-map refresh; source/weather states; one-result/replacement/acceptance journey; written pass with OS/device/build identifiers | Founder acceptance |
| Physical Android | NOT TESTED | Same journey and exact-SHA record on representative physical Android; background/foreground and permission recovery included | Founder acceptance |
| Provider and deployment parity | PARTIAL / BLOCKED | Development `discover-web` v5 is deployed from four byte-equal `MVP-1.6.0` files with `verify_jwt=true` and unauthenticated HTTP 401. `MVP-1.6.1` changes client-side contextual query routing only and does not redeploy or alter that function. Still required: authenticated dated-event smoke for current and selected destination/time contexts and source/provider configuration evidence; separately authorize/deploy `discover-weather` only after paid-account entitlement; verify remaining function hashes, server secrets, Brave/Google/Ticketmaster/Routes configuration, global coarse-locality search behavior and four-tier page classification against the candidate SHA. | Engineering + founder |
| Database migrations | OPEN / NO NEW MIGRATION | Confirm remote migration history equals the eight tracked migrations; verify generated types and RLS policies against live project; never apply obsolete recovery migration; record no-drift output | Database owner |
| Privacy and security | OPEN | Threat model and data-flow review; JWT abuse/rate-limit tests; SSRF/DNS rebinding review; log/redaction review; coarse-locality and completed-history retention review; source terms/robots/commercial-use and editorial-description reuse sign-off by classification; account deletion/export verification; dependency advisory disposition | Security/privacy owner |
| Google compliance | OPEN | Current Places terms review for field display, attribution, photo attribution, caching/persistence and Maps presentation; API restriction evidence; deletion/expiry behavior; no prohibited cross-provider data combination | Compliance owner |
| Route authority | OPEN | Product decision for explicit travel-mode ownership; physical UI acceptance; provider route evidence parity; fallback and stale-route behavior; only then may authoritative route infeasibility hard-exclude | Founder + engineering |
| Monitoring and operations | OPEN | Provider-specific availability/latency/error metrics; source classification, inspection rejection, corroboration and completed-history exclusion counts; weather-missing and environmental exclusion metrics; privacy-safe structured logs; alert thresholds; on-call/runbook; rollback and source kill-switch exercise | Operations owner |
| Release approval | BLOCKED | Reviewed commit/PR, remote CI, physical iPhone and Android passes, live provider/deployment parity, migration parity, privacy/security and Google compliance sign-offs, route decision, monitoring evidence and founder go/no-go | Founder |

## Automated candidate checks

The milestone must still pass clean install, typecheck, warning-free lint, the complete automated suite, Expo Doctor and credential-free iOS/Android export smoke. Those checks establish only checkout integrity. They do not change any matrix status above.

## Release stop rules

- Stop if branch, SHA, upstream, remote or working-tree state drifts.
- Stop if a provider is deployed from a different source hash than the reviewed candidate.
- Stop if any required secret is missing, client-visible or unrestricted.
- Stop if source legality, weather commercial entitlement, Google compliance, RLS or migration parity is uncertain.
- Stop if either physical platform fails or is untested.
- Stop without explicit founder release approval, even when every automated check is green.
