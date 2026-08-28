# SponSays decision log

This log records durable decisions recovered during migration. Detailed Architecture Decision Records remain in `docs/architecture.md`.

| Decision | Rationale | Status / authority |
| --- | --- | --- |
| SponSays returns one primary recommendation | The product removes decision fatigue instead of creating more browsing | Confirmed current |
| The default flow is context -> decision -> action | Minimises time in app and supports real-world exploration | Confirmed current |
| Around Me supports, but does not replace, the Do experience | Prevents SponSays becoming a map clone | Confirmed current |
| Adelaide is the first physical validation market | Provides a controlled founder-accessible test market | Confirmed current |
| Architecture remains globally portable | Adelaide must not become a production default | Confirmed current |
| Option 1A is the selected visual direction | Calm, minimal, decision-first hierarchy best reflects the product | Confirmed current |
| Location Blue, Warm Cream, Ink, Action Coral, and Mist are semantic tokens | Colour should communicate state and action, not decorate every surface | Confirmed current |
| **I'M IN** is primary; **Not this one** is secondary | Acceptance advances action; replacement stays bounded | Confirmed current |
| Hard eligibility precedes scoring and randomness | Ineligible or unsafe candidates cannot be rescued by ranking | Confirmed current |
| Spontaneity is controlled system behaviour, not a user-facing level | Avoids adding another decision to a decision-reduction product | Confirmed current |
| Rejected places do not repeat in the active session | Preserves trust and replacement value | Confirmed current |
| Provider calls and credentials remain server-side | Protects secrets and supports policy enforcement | Confirmed current |
| Demo, destination, viewport, and device locations remain distinct | Prevents false “near you” claims and privacy errors | Confirmed current |
| Exact device location is not sent to Brave | Coarse locality is sufficient for web discovery | Confirmed current |
| Web evidence remains outside normal recommendations until reviewed activation | Discovery evidence is not equivalent to verified eligibility | Confirmed current |
| Signed-out activity stays local; signed-in user data uses RLS | Preserves demo availability and user ownership | Confirmed current |
| Persistence failure does not block the decision journey | Core user value must survive backend degradation | Confirmed current |
| Google media/raw payloads are not durably stored by current work | Provider retention requires explicit compliance design | Confirmed current |
| Current recommendation intelligence is deterministic | No runtime OpenAI dependency exists in the repository | Confirmed current |
| Future model use must be optional and downstream of deterministic eligibility | Models may assist language/reasoning but cannot author real-world facts | Deferred, architecture requirement |
| User research must test discovered utility, not only stated need | Novel products can reveal demand only after use | Historical decision retained as research requirement |
| Adelaide -> London is the preferred geographic sequence | Validate locally, then prove portability in a materially different city | Historical strategy retained; dates unverified |
| Organic recommendations must remain distinguishable from paid placement | Trust requires clarity between “best for you” and commercial inventory | Deferred commercial principle |
| Main reconciliation precedes unrelated feature work | The current product is 57 commits ahead of main | Confirmed current |
| Historical chat memory is evidence, not engineering authority | Chats contain stale SHAs, plans, and provider claims | Confirmed current |

## Superseded decisions and proposals

- Expo SDK 57 specifications are superseded by the repository's Expo SDK 54 baseline.
- A user-adjustable spontaneity/behaviour selector is superseded by one controlled spontaneous configuration.
- A large list-first activity catalogue is rejected for the MVP.
- Immediate marketplace, social, subscription, business portal, and direct-booking expansion is deferred.
- The obsolete `202608210001_milestone_2_accounts.sql` is superseded and prohibited from application.
- Historical recommendations to start 4F.1D directly from chat are superseded by repository reconciliation and explicit base approval.
