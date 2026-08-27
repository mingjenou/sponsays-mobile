# SponSays technical asset register

This is a technical ownership and portability register, not legal advice. It contains no secret values, keys, passwords, personal account IDs or third-party terms.

## SponSays technical assets

| Asset | Repository/location | Category | Third-party dependency? | Proprietary SponSays logic? | Runtime owner/account category | Transfer consideration |
| --- | --- | --- | --- | --- | --- | --- |
| Mobile source repository | `app/`, `src/`, root Expo config | Application | Expo/React Native | Yes | Private source-control owner | Transfer repository, branch protection and release signing access. |
| Design tokens/components | `src/theme/`, `src/components/` | Product design system | Fonts/icon libraries | Yes | Source-control owner | Preserve brand assets, font licences and accessibility checks. |
| Recommendation engine | `src/features/recommendations/` | Decision policy | No direct provider | Yes, core | Source-control owner; future Decision Service | Treat weights, policy and tests as confidential platform assets. |
| Search Intelligence | `src/features/discovery/searchIntelligence/` | Discovery orchestration | Brave via adapter | Yes, core | Source-control + server environment | Transfer provider contract/config separately from secret. |
| Entity resolution/verification | `src/features/discovery/entityResolution.ts`, `verification.ts`, structured evidence modules | Intelligence/verification | Provider evidence | Yes, core | Source-control owner | Preserve authority/legal policy and fixtures. |
| Result Controls | `src/features/recommendations/resultControls/` | Safety/control policy | Database snapshots | Yes, core | Source-control + Supabase | Transfer policy source and live control ownership. |
| Source Registry | `src/features/discovery/sourceRegistry.ts` | Source governance | External providers | Yes | Source-control; future server config | Preserve legal/authority review provenance. |
| Global market capability | `src/features/platform/marketCapability.ts` | Platform policy | Provider observations | Yes | Source-control; future server config | Unknown-by-default policy; do not transfer claims without evidence. |
| Platform market/presentation policy | `src/features/platform/` | Portability/presentation | Intl/IANA runtime | Yes | Source-control owner | Preserve canonical-vs-presentation separation. |
| Route intelligence | route interfaces/adapters/functions | Feasibility | Google Routes | Yes around adapter/policy | Server environment | Rotate credentials; provider can be replaced behind interface. |
| Moderation/report systems | feature services + migrations | Trust/safety | Supabase | Yes | Supabase project owner | Transfer policies, RLS, operational access and audit procedures. |
| Supabase schema/migrations | `supabase/migrations/` | Data architecture | Supabase/Postgres | Yes | Backend organisation/project | Transfer project or replay migrations; validate RLS and grants. |
| Edge Functions | `supabase/functions/` | Server integrations | Supabase/Deno/providers | Yes | Backend deployment owner | Transfer environment secrets separately; preserve deployment provenance. |
| Automated tests | `tests/` | Quality/IP evidence | Node/tsx | Yes | CI/source-control owner | Preserve fixtures, expected policy and physical acceptance records. |
| Deployment/config assets | Expo/Supabase/package configuration | Operations | Expo/Supabase/GitHub | Partly | Organisation service accounts | Rebind projects, signing, environments and protected variables. |

## Third-party dependency register

| Provider | Purpose | Integration boundary | Runtime side | Replaceability seam | Critical dependency? |
| --- | --- | --- | --- | --- | --- |
| Expo | Mobile runtime/toolchain | Expo SDK/config | Client/build | React Native application boundary | YES |
| React Native | Cross-platform UI | Components/navigation | Client | UI/application layer | YES |
| Supabase | Auth, Postgres, Edge Functions | Typed feature services and functions | Client + server | Service/domain boundaries; migrations are Postgres | YES |
| Google Maps / Places | Map, place identity and nearby discovery | `MapIntelligenceProvider`, provider adapters, authenticated Edge | Client map + server APIs | Map/provider contracts | YES for current MVP |
| Google Routes | Travel feasibility | `RouteIntelligenceProvider` | Server/provider adapter | Route contract | NO while disabled/foundation-only |
| Ticketmaster | Scheduled event discovery | `EventIntelligenceProvider` | Server API via Edge | Event provider contract | NO; events degrade independently |
| Brave Search | Web source discovery | `WebSearchGateway` / `discover-web` | Server only | Gateway contract | NO until controlled participation |

SponSays owns its orchestration, canonical models, verification, eligibility, decision policy, controls and presentation logic. Third parties own or license their platforms, SDKs, APIs and data under their applicable agreements. This register does not reproduce or interpret those terms.
