# Global location validation

Task 4F.1C.2 adds a development-only validation framework. It proves location independence and records weak markets; it does not change normal recommendation policy, make Around Me destination-driven, or claim that simulated checks replace physical testing.

## Market matrix

| City | Country | IANA timezone | Coverage reason |
| --- | --- | --- | --- |
| Adelaide | Australia | Australia/Adelaide | Home regression, lower density, Southern Hemisphere |
| Melbourne | Australia | Australia/Melbourne | Same-name ambiguity, strong supply |
| London | United Kingdom | Europe/London | Same-name ambiguity, DST, dense metro |
| New York City | United States | America/New_York | Dense metro, DST, device-market isolation |
| Toronto | Canada | America/Toronto | Province metadata, DST |
| Auckland | New Zealand | Pacific/Auckland | Island market, Southern Hemisphere, DST |
| Singapore | Singapore | Asia/Singapore | City-state, high density, no DST |
| Tokyo | Japan | Asia/Tokyo | Non-Latin text, high density, no DST |
| Berlin | Germany | Europe/Berlin | Non-English market, DST |
| São Paulo | Brazil | America/Sao_Paulo | Diacritics, Latin America, device-market isolation |
| Mexico City | Mexico | America/Mexico_City | Spanish-language market, high density |
| Cape Town | South Africa | Africa/Johannesburg | Tourism-heavy, Southern Hemisphere |
| Dubai | United Arab Emirates | Asia/Dubai | Arabic text, tourism-heavy, no DST |
| Reykjavík | Iceland | Atlantic/Reykjavik | Diacritics, smaller/sparse market |

The matrix is intentionally uneven. A low-coverage result is diagnostic evidence and must not be replaced with another city or an Adelaide fallback.

## Manual validation modes

All actions live under **Me → Developer**, render only for `__DEV__ && user`, and keep results in component memory.

- **Quick Global Check:** Adelaide, Melbourne and London, with explicit LIVE (`pd`) and RECENT (`pw`) comparison.
- **Run Full Global Validation:** all 14 cities, exactly one primary bounded LIVE web search per city.
- **Run Multilingual Comparison:** the Quick set plus Tokyo, Berlin, São Paulo and Mexico City, with LIVE/RECENT comparison.
- **Around Me Global Check:** one initial production Around Me acquisition per simulated city location.

Nothing runs on launch. There is no pagination, automatic refresh, retry loop, result persistence or diagnostic analytics.

## Destination search authority

Search validation follows the real path:

```text
searchDestinations(city)
→ choose the suggestion matching city and requested country
→ resolveDestination(placeId)
→ ResolvedDestination
→ DiscoverySearchContext
→ DiscoveryContext
→ Search Intelligence planner
→ SupabaseWebSearchGateway
```

Coordinates, locality, region, country, two-letter country code, timezone and Google Place identity come from the destination resolver. The matrix contains expectations used to flag incorrect resolution; it does not inject those values into the provider request. A resolved country mismatch is `MARKET_MISMATCH` and blocks the web call.

Ambiguity regressions cover London UK versus Ontario, Melbourne Victoria versus Florida, and Cambridge England versus Massachusetts. Suggestion text helps choose among candidates, but verified Place ID and structured resolved country metadata are authoritative.

Temporal phrases such as “tonight”, “tomorrow” and “this evening” use the resolved destination IANA timezone. Device timezone and UTC wall time are never substituted. DST tests use the platform's IANA rules for London, New York and Adelaide, with Tokyo and Singapore as no-DST controls.

## Search language and tourist-bias gate

Production remains `searchLanguage = en`. The harness records result count, domains, titles, publication-date presence, structured Event counts, source approval, temporal consistency/conflicts, verified events, non-ASCII title signals and tourism-heavy domains.

This creates a future **DESTINATION-AWARE SEARCH LANGUAGE** decision gate. Activation requires measured evidence that English-only retrieval materially harms useful local coverage. The harness also records tourism-source concentration for future M2 Local / Tourist Bias / Neighbourhood Intelligence. Task 4F.1C.2 does not retune ranking or source policy.

## Around Me authority and shared architecture

Production Around Me remains current physical location only:

```text
foreground permission
→ device coordinates
→ shared Around Me acquisition coordinator
→ Google nearby + Ticketmaster
→ normalization/deduplication
→ shared current eligibility
→ bounded native pins
→ existing Around Me reducer
```

There is no city picker, destination input, Where filter or release-build GPS override. The development runner first resolves a matrix city through the destination service, then passes those coordinates to the same coordinator as a test-only `source: device` location. This simulates being physically there without creating a second discovery engine or weakening production permission checks.

The coordinator retains server-resolved map timezone authority, using device timezone only for a viewport matching the physical device centre. A panned viewport cannot inherit an unrelated device timezone. Current places require `isOpen === true`; closed and unknown-opening places are excluded. Events use their verified schedule. Candidate count remains capped at the production 40-pin ceiling.

Controller diagnostics select up to 30 stable provider identities sequentially, verify the candidate array does not change, confirm the selected pin remains present, and confirm material pan retains pins while making explicit refresh available. Existing reducer tests cover successful refresh replacement and failed refresh retention.

## Privacy and product separation

- Around Me may send exact coordinates only to the authenticated nearby/timezone providers that require them.
- Web search receives only `DiscoveryContext.coarseLocality`; the gateway request body contains no latitude or longitude.
- The Around Me screen and production acquisition coordinator do not import Brave, `SupabaseWebSearchGateway`, Search Planner or web evidence verification.
- Search Intelligence does not depend on map viewport state.
- Diagnostics expose aggregate metadata, domains and bounded titles—not raw payloads, exact coordinates, credentials or tokens.
- Results are never written to Supabase, AsyncStorage, recommendation history or analytics.

## UX/UI scorecard

The development summary reports PASS, REVIEW or FAIL only where appropriate. Location identity, stable selection and bounded density can be mechanically checked. Language quality, tourist bias, long-title presentation, bottom-card stability, empty/loading/error clarity and touch accessibility remain REVIEW until inspected. No synthetic numeric UX score is invented.

Unicode fixtures retain Japanese, German, Portuguese, Spanish, Arabic and Icelandic text. Provider identity remains `provider + providerId`, never display-title text. Long selected titles use the existing bounded preview line so actions remain visible. Dense and sparse markets retain production pin caps and safe zero-result states.

## Physical device check required

Simulated global runs do not replace this acceptance test wherever the tester is physically located:

1. Open Around Me and grant foreground location permission.
2. Confirm pins load automatically without first moving the map.
3. Tap at least 30 pins and confirm zero unexplained disappearances.
4. Confirm the selected pin remains visible and coral while other pins remain blue.
5. Pan materially; confirm existing pins remain and the compact refresh control appears.
6. Refresh and confirm new-area pins replace the prior viewport universe.
7. Tap at least 30 pins again and confirm zero unexplained disappearances.
8. If refresh fails, confirm existing pins remain and retry is available.

Repeat this test when physically travelling to another country without changing code.

## Release scope

No database migration is required. No Edge Function changed or requires deployment. The harness uses the existing reviewed provider functions and remains development-only.
