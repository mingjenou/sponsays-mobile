# Global platform portability

SponSays is a global platform that is physically validated first in Adelaide. Adelaide is a deliberate demo and physical-test market, not the architectural home market.

The normal product contract remains one decision. Market, locale, capability and provider routing intelligence stay underneath the interface: **more intelligence underneath; fewer decisions above**.

## Authoritative contexts

`DiscoveryContext`, `DiscoverySearchContext`, `ResolvedDestination` and `DiscoveryCoarseLocality` remain authoritative for a specific request. They own verified location identity, coordinates, location mode, timezone and temporal request state.

`PlatformMarketContext` is derived from `DiscoveryContext.coarseLocality` and adds only presentation and market-policy concerns: optional country/region/locality, IANA timezone, display locale, user language, provider search languages, optional destination languages, unit system, optional provider currency and week convention. It deliberately has no latitude/longitude fields and is not another discovery context.

The production location rules remain:

- Do: CURRENT physical location or a verified DESTINATION Place ID/coordinates/timezone.
- Around Me: CURRENT foreground device location only.
- Map browsing: MAP_VIEWPORT context, not a physical-location replacement.
- Signed-out demo: explicit Adelaide fixtures only, never a live fallback.

## Locale and language seams

| Concern | Current explicit policy | Future seam |
| --- | --- | --- |
| UI/display formatting | `GLOBAL_MVP_PRESENTATION_DEFAULT` (`en-AU`) | User/account or device display locale |
| User query language | English MVP | Detected/selected user language |
| Intent classifier | `DETERMINISTIC_ENGLISH_MVP` | Language-specific deterministic classifiers |
| Temporal expression parser | English MVP | Market/language-aware temporal grammar |
| Query expansion | English MVP | Language-aware expansion policy |
| Provider search language | `GLOBAL_MVP_ENGLISH` (`en`) | Evidence-led destination-aware language policy |
| Destination/local language | Optional metadata only | Verified market/local language signals |

There is no automatic multilingual fan-out and no additional provider call. Japanese, Arabic, Portuguese, Spanish, German and Icelandic proper names remain Unicode display values. Unicode normalization is permitted only for comparison and identity helpers; it must not overwrite provider display content.

The destination autocomplete Edge adapter and Google Text/Nearby request translators use an explicitly validated `ProviderSearchLanguage` seam. Policy identifiers are extensible, and a future policy can represent another bounded two-letter language such as `ja`, `de`, `pt` or `es` without rewriting request types. Production still selects exactly one language (`en`); multilingual fan-out and extra provider calls remain disabled. Global validation evidence—not assumption—will determine whether destination-aware provider language is activated later.

## Presentation, units, budget and currency

`GLOBAL_MVP_PRESENTATION_POLICY` names the current `en-AU`/METRIC behavior as explicit and replaceable. UI formatting imports the policy rather than embedding locale literals.

Provider/routing distances remain canonical metres, and existing recommendation/domain calculations remain kilometres. `formatPlatformDistance` converts only at presentation time between METRIC and IMPERIAL. No automatic miles switch is active.

Persisted/session `DiscoveryBudget` values remain `free`, `$`, `$$`, `$$$`, `flexible`. The semantic compatibility seam maps them to `FREE`, `LOW`, `MODERATE`, `HIGH`, `FLEXIBLE` without a migration or UI change.

Currency is independent from symbolic budget. Only a provider-supplied valid three-letter currency code can enter `formatPlatformCurrency`. A dollar sign does not imply AUD, USD or any other currency; missing currency remains unknown.

## Cultural temporal defaults

The existing values are now explicitly classified as global MVP defaults, not universal facts:

- weekend: Saturday/Sunday;
- tonight: 18:00–23:59;
- this afternoon: 12:00–17:59;
- after dinner: 20:00–23:59;
- before 10pm: ending 22:00;
- time bands: OVERNIGHT, EARLY_MORNING, DAY, EVENING and LATE_NIGHT with unchanged boundaries.

`WeekConvention` is a structurally replaceable, validated contract: day values must be integers from 0 through 6, duplicates are removed and the set cannot be empty. `PlatformMarketContext` can accept an injected convention, but production continues to use the named Saturday/Sunday global MVP default. No country-to-weekend table or alternate market policy is active.

The destination IANA timezone remains authoritative. These policy seams can later accept evidence-led market overrides without city tables. This task changes no 3 AM safety, event window, eligibility or scoring behavior.

## Market capability beside Source Registry

`MarketCapability` records a provider class (`GOOGLE_PLACES`, `TICKETMASTER`, `WEB_DISCOVERY`, `ROUTES`, `TOURISM`), optional country/region/locality, status (`AVAILABLE`, `LIMITED`, `UNKNOWN`, `UNAVAILABLE`) and evidence source (`STATIC_MVP`, `OBSERVED`, `FUTURE_CONFIG`).

Unknown is the default. Lookup deterministically selects the most-specific matching scope—locality, then region, then country, then global—regardless of insertion order. Duplicate normalized scopes for the same provider are rejected rather than silently resolved by array order. The model makes no unsupported country-coverage claim. It sits beside the existing `SourceRegistry`; it does not replace source definitions, authority, legal status, category routing or Result Controls. Future observed capability can inform source selection through an explicit integration task.

## Provider and canonical-domain boundaries

- Google Place IDs and responses stay behind `MapIntelligenceProvider` and Google adapters.
- Ticketmaster IDs and responses stay behind `EventIntelligenceProvider`.
- Brave freshness and results stay behind `WebSearchGateway`.
- Google Routes responses stay behind `RouteIntelligenceProvider`.
- Supabase objects stay in typed feature services and Edge boundaries where existing abstractions permit.

`ActivityCandidate` remains canonical. There is no GlobalActivity, InternationalCandidate, AdelaideCandidate or MarketCandidate. Market differences belong in context, presentation, source capability and policy. Recommendation code remains provider-independent.

## Australia-assumption audit

Audit patterns: `Adelaide`, `Australia/Adelaide`, `AU`, `en-AU`, `AUD`, `South Australia`, and postcode assumptions. The classification is by occurrence group; every current production occurrence belongs to one group below.

| Classification | Current occurrences | Assessment |
| --- | --- | --- |
| DEMO | `src/mocks/*`; signed-out copy/routes in `app/(auth)/sign-in.tsx`, `app/(tabs)/do.tsx`, `app/(tabs)/around-me.tsx`, `app/(tabs)/me.tsx`; `authDiscoveryState.ts`; signed-out label in `destination.ts`; `supabase/seed.sql` | Required credential-free Adelaide demo. Explicitly labelled and never live fallback. |
| TEST_FIXTURE | `tests/**` Adelaide/AU/timezone fixtures | Deterministic regression and physical-market references only. |
| DOCUMENTATION | `docs/**`, `supabase/README.md`, task/setup examples | Explanatory text; no runtime authority. |
| PRESENTATION_DEFAULT | `src/features/platform/presentation.ts` owns the sole production `en-AU` display default | Explicit named global MVP default, replaceable without changing canonical time/data. |
| DEVELOPMENT-ONLY CONFIG | `liveWebSearchSmoke.ts` and `globalLocationValidation.ts` include Adelaide/AU among multi-market diagnostics | Authenticated `__DEV__` validation only; never normal discovery authority. |
| PRODUCTION_GLOBAL_RISK | None after this task | Provider language and presentation literals now route through explicit policy seams. No AUD, Australian postcode parser, or live Adelaide fallback exists. |

The Adelaide demo timezone literal remains inside signed-out demo construction. It does not participate in signed-in current/destination acquisition.

## Configuration ownership

| Configuration | Classification | Rule |
| --- | --- | --- |
| Supabase URL and publishable key | PUBLIC CLIENT CONFIG | Mobile-safe identifiers only; no elevated authority. |
| Google Places/Maps/Routes keys | SERVER SECRET | Edge/server environment only. |
| Ticketmaster key | SERVER SECRET | Edge/server environment only. |
| Brave Search key | SERVER SECRET | Edge/server environment only. |
| Recommendation weights and temporal defaults | PLATFORM POLICY | Proprietary SponSays source, not client environment configuration. |
| Provider request field masks/languages | PROVIDER ADAPTER CONFIG | Adapter-owned, reviewed and bounded. |
| Market capability | PLATFORM POLICY / FUTURE SERVER CONFIG | Unknown by default; observed/configured evidence later. |
| Global validation matrix and controls | DEVELOPMENT-ONLY CONFIG | `__DEV__ && authenticated`, transient and manually triggered. |

Proprietary discovery orchestration, planning, source capability, entity resolution, verification, temporal consistency, Result Controls, recommendation policy, decision intelligence and future behavioral learning must not be unnecessarily exposed in production diagnostics, public config, raw contracts or environment variables.

## Vendor replacement and acquisition portability

The repository can move to new corporate ownership, cloud accounts, provider credentials and deployment environments without rewriting decision logic because provider contracts isolate external infrastructure. Production domain source must not contain personal filesystem paths, personal email/account IDs, Supabase project references or provider secret values.

The current client recommendation engine may remain for MVP. A future proprietary boundary is:

```text
App / web / Android / partner
→ canonical discovery request
→ future SponSays Decision Service
→ canonical recommendation response
```

Moving policy server-side is a future architecture task, not a service introduced here. It would support controlled experiments and policy updates without app release while retaining canonical contracts.

## Vendor-neutral observability

`PlatformAnalyticsEvent` defines a future vendor-independent contract. Event names include `discovery_requested`, `discovery_resolved`, `recommendation_shown`, `recommendation_replaced`, `recommendation_accepted`, `plan_created`, `experience_completed` and `good_call_feedback`.

Safe dimensions are coarse country code, location mode, candidate kind, provider class and latency band. The contract deliberately has no exact coordinates, raw query text, JWT, key or provider payload. No analytics SDK or sink is installed.

## Data minimisation

| Class | Examples | Rule |
| --- | --- | --- |
| TRANSIENT | Provider candidate pool, raw provider response, global validation result | In-memory operation only; do not persist. |
| SHORT_LIVED_OPERATIONAL | Auth session, bounded coarse-locality cache, request diagnostics | Minimum duration needed for operation/recovery. |
| DURABLE_USER_DATA | Profile, preferences, favourites, reports, planned/completed experiences | Auth-owned, RLS-protected, purpose-limited. |
| COARSE_ANALYTICS | Country, location mode, candidate kind, provider class, latency band | Future opt-in vendor-neutral contract; no exact location or raw query by default. |

Existing exact search-location persistence is flagged for Task 4G privacy/compliance review. This task does not modify it and does not perform the separate Google Places persistence migration.

## Stable scope

No normal-user UI, recommendation scoring, Blank Surprise policy, Result Controls, route policy, report/moderation behavior, replacement cap or provider call cap changes. No database migration. The destination adapter source changed only to consume the named language constant and is not deployed by this task.
