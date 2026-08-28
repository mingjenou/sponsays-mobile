# SponSays decision register

Statuses: `APPROVED`, `CURRENT_REPOSITORY`, `HYPOTHESIS`, `GATED`, `SUPERSEDED`, `VERIFY_LIVE`.

| Area | Decision | Status | Authority / note |
|---|---|---|---|
| Product | SponSays returns one primary decision rather than a result list | APPROVED | Founder intent and repository product rules |
| Product | Optimise for real-world action, not app engagement time | APPROVED | Founder/research principle |
| UX | `I'M IN` is primary; replacement is secondary and bounded | CURRENT_REPOSITORY | Repository rules and implemented journey |
| UX | Around Me supports the decision engine and must not become the primary product | APPROVED | Chat and repository agree |
| UX | Show a native live user-location point only for real foreground device location | APPROVED | SponSays Build requirement; implementation must be verified |
| UX | Avoid continuous recentering after manual map pan/zoom | APPROVED | Around Me requirement |
| Brand | Option 1 visual direction and current shared colour system | CURRENT_REPOSITORY | Current theme and repository rules |
| Filters | Filters are optional, low-friction precision controls | CURRENT_REPOSITORY | Current product rules and implemented filter foundation |
| Recommendation | Hard feasibility before ranking and controlled randomness | CURRENT_REPOSITORY | Stable architecture |
| Recommendation | AI remains optional and downstream of deterministic eligibility | APPROVED | Architecture gate |
| Recommendation | Preserve versioned, testable decision envelopes and fallback behaviour | GATED | Required architecture hardening |
| Discovery | Use provider adapters and one canonical candidate model | CURRENT_REPOSITORY | Existing architecture |
| Discovery | Web evidence does not enter normal recommendations until separately reviewed | CURRENT_REPOSITORY | Repository release gate |
| Location | Current location, destination and map viewport are distinct authorities | CURRENT_REPOSITORY | Existing `DiscoveryContext` doctrine |
| Global | Adelaide is a validation/demo fixture, not a global production default | APPROVED | Repository and active handoff |
| Privacy | Exact device coordinates do not go to Brave web search | CURRENT_REPOSITORY | Existing privacy boundary |
| Supabase | User-owned persistence requires RLS; service role remains server-only | CURRENT_REPOSITORY | Repository rules |
| Resilience | Database failures cannot block the core recommendation journey | CURRENT_REPOSITORY | Current non-blocking persistence doctrine |
| Governance | Remote Git outranks documentation and chat memory | APPROVED | Current repository governance |
| Governance | One active writer per branch | APPROVED | Current repository governance |
| Governance | Architecture reviews are read-only unless implementation is separately authorised | APPROVED | Founder working preference |
| Market | Adelaide first, London expansion | HYPOTHESIS | Strategic plan; timing and scope require founder confirmation |
| Research | Test discovered utility as well as stated demand | APPROVED | Research methodology decision |
| Funding | Kickstarter or A$125k-A$175k first-round concepts | HYPOTHESIS | Historical illustrations; refresh before use |
| Providers | Google, Ticketmaster, Brave and Routes capabilities/deployments | VERIFY_LIVE | Repository source and historical live claims are separate |
| Release | Google Places persistence/retention compliance before private beta | GATED | Current repository release gate |
| Release | Physical GPS, map, accessibility and end-to-end founder testing | GATED | Cannot be proven by unit tests alone |

## Conflict resolution

When a chat decision conflicts with current code or repository documentation:

1. do not silently choose one;
2. record the conflict;
3. verify current Git and live state;
4. ask for a founder decision only if the repository cannot resolve product intent;
5. update canonical documentation before implementation.
