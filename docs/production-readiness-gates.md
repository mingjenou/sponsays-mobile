# Production-readiness gate matrix

This matrix is separate from automated build evidence. `LOCAL PASS` means only that the checked-out code passed the named local gate; it never closes physical, deployment, legal or release approval.

| Gate | Current status | Evidence required to close | Release authority |
| --- | --- | --- | --- |
| Guest sessions | LIVE SMOKE PASSED / REVIEW OPEN | Anonymous access and guest event discovery confirmed. Test isolation between guests and personal accounts, logout and failure recovery. Review rate limits, abuse prevention and guest data retention | Backend and privacy reviewers |
| Physical iPhone | NOT TESTED | Exact clean remote-equal candidate SHA; real device; authenticated founder account; location permission allow/deny/retry; 1 km Around Me viewport; moved-map refresh; source/weather states; one-result/replacement/acceptance journey; written pass with OS/device/build identifiers | Founder acceptance |
| Physical Android | NOT TESTED | Same journey and exact-SHA record on representative physical Android; background/foreground and permission recovery included | Founder acceptance |
| Google Maps Platform | BLOCKED | Linked billing account closed. After owner activation verify Places, Nearby, destination lookup and Time Zone success with the restricted server key. | Billing owner and engineering |
| Provider and deployment parity | BLOCKED | Deploy separately authorized `discover-web` and `discover-weather`; verify function hashes/config, `verify_jwt=true`, server secrets, paid weather account, Brave/Google/Ticketmaster/Routes configuration, global coarse-locality search behavior, four-tier page classification and authenticated live smoke against the candidate SHA | Engineering + founder |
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
