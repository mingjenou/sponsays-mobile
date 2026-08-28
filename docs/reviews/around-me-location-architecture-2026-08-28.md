## Consolidated review

The review ran read-only on temporary branch
`codex/migration-agent-foundation` at required HEAD
`73fa32028322cbb7dff84e4ee7c520f7ff1bdf20`. No upstream was configured. All
uncommitted paths were limited to `AGENTS.md`, `.codex/**`, and `docs/**`; no
production or test source was modified.

Before promotion, the source branch advanced to
`49448920c609464ff082d129b475315f468f7c49`. Promotion stopped without a commit,
the stale worktree was preserved, and this unchanged documentation/control
patch was recreated on a fresh branch from the verified green commit. The
architecture findings below remain scoped to the reviewed Around Me files and
tests; they do not claim a new physical-device result.

All four requested agents completed. No files were edited, tests executed, refs changed, dependencies installed, or live Supabase, Edge Function, Brave, provider, deployment, migration, or secret state inspected.

### Findings by severity

1. **Medium — native runtime behavior lacks physical evidence.**
   The architecture correctly delegates the point to `react-native-maps`, but static tests cannot prove that it visibly moves, remains distinguishable, survives permission/lifecycle changes, or behaves consistently on iOS and Android. Existing physical acceptance documentation covers pins, pan, refresh, and failures, but not explicit movement of the user point. See [around-me.tsx](app/(tabs)/around-me.tsx:352), [around-me-map.test.ts](tests/around-me-map.test.ts:206), and [global-location-validation.md](docs/global-location-validation.md:100).

2. **Low — foreground permission copy is imprecise.**
   The permission explanation says location is used “once,” while the native location layer remains enabled and updates while Around Me is open. It should describe foreground map use accurately without implying background tracking. See [app.json](app.json:33).

3. **Low — preservation is structurally correct but under-tested.**
   Reducer transitions preserve `location`, but tests directly assert pin retention rather than asserting that the exact device-location object survives selection, pan, refresh, and provider failure. See [aroundMeController.ts](src/features/discovery/aroundMeController.ts:105) and [around-me-controller.test.ts](tests/around-me-controller.test.ts:105).

No implementation-authority or privacy defect was found.

### Requirement-to-evidence mapping

| Requirement | Assessment | Evidence |
|---|---|---|
| Native live point from real foreground device location only | Satisfied statically; physical confirmation outstanding | Foreground permission and `getCurrentPositionAsync` produce `source: 'device'` in [locationService.ts](src/features/discovery/locationService.ts:22). Native display is gated exclusively on that source in [around-me.tsx](app/(tabs)/around-me.tsx:358). |
| Never fabricated from demo, destination, or viewport coordinates | Satisfied | Adelaide is explicitly `source: 'demo'` and therefore cannot enable the point ([around-me.tsx](app/(tabs)/around-me.tsx:191)). Viewport search remains a separate `map_viewport` authority ([aroundMeAcquisition.ts](src/features/discovery/aroundMeAcquisition.ts:103)). |
| Visually distinct from recommendation pins | Satisfied by design; verify physically | User location is the native map layer. Recommendations are separate blue/coral `Marker` pins ([around-me.tsx](app/(tabs)/around-me.tsx:365)). |
| Remains enabled during pan, refresh, and pin selection | Satisfied structurally | The display condition depends only on device provenance. Selection, viewport, loading, and failure transitions do not replace `location` ([aroundMeController.ts](src/features/discovery/aroundMeController.ts:123)). |
| Updates while screen is open | Satisfied through the native-map contract; runtime evidence missing | `showsUserLocation` enables the platform-native live layer; no custom stale-coordinate marker or polling loop exists ([around-me-map.test.ts](tests/around-me-map.test.ts:206)). |
| Provider failure does not erase a valid device fix | Satisfied | `load-failed` spreads existing state and changes only retry/message fields ([aroundMeController.ts](src/features/discovery/aroundMeController.ts:123)). |
| No continuous camera snap-back after manual pan | Satisfied | Camera animation occurs only on initial/retried location resolution or demo entry ([around-me.tsx](app/(tabs)/around-me.tsx:162)). Region settlement only records the viewport ([around-me.tsx](app/(tabs)/around-me.tsx:230)). |
| Exact location is not forwarded to Brave | Satisfied with defense in depth | Client requests contain coarse locality only ([supabaseWebSearchGateway.ts](src/features/discovery/searchIntelligence/supabaseWebSearchGateway.ts:138)); server validation permits no coordinate fields ([braveWebSearch.ts](supabase/functions/_shared/braveWebSearch.ts:146)); injected request tests explicitly exclude coordinates ([web-search-gateway.test.ts](tests/web-search-gateway.test.ts:151)). |

### Missing validation

Before release reliance:

- Add a reducer assertion that the exact device fix survives pan, selection, refresh success/failure, and messages.
- Add a mounted/mock-MapView lifecycle test covering deferred location/provider requests and auth changes.
- Physically test iOS and Android: visible movement while open, manual pan without snap-back, selection, successful and failed refresh, background/foreground, permission revoke/regrant, visual distinction, and VoiceOver/TalkBack behavior.
- Correct or explicitly approve the “use your location once” permission wording.

### Agent disagreements

- QA considered the missing two-platform runtime evidence blocking; architecture considered it validation debt because the source-level authority and state boundaries are correct. For this architecture-only gate, it is non-blocking but remains required before release reliance.
- Mobile UX questioned whether signed-out users must also receive a real device point. The higher repository state intentionally preserves signed-out Adelaide demo mode. That mode displays no user point and never fabricates one, so it does not violate the device-only indicator rule; clarifying the canonical brief would remove the ambiguity.

**FINAL GATE: APPROVED_WITH_NON_BLOCKING_ACTIONS**
