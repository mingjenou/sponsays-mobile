# Discovery intelligence foundation

SponSays resolves one `DiscoveryContext` before provider discovery. The context is the authority for location and time throughout candidate requests, cache identity, recommendation controls, session persistence, replacements and planning.

## Location and time modes

- `CURRENT` uses foreground device coordinates and the geographic timezone. A valid device IANA timezone is a current-location resilience fallback only.
- `DESTINATION` uses the selected suggestion's label, Google place ID, coordinates and verified IANA timezone. It never calls device location or substitutes current/demo results.
- `MAP_VIEWPORT` uses the settled Around Me camera center and that geographic area's timezone. The physical user-location dot remains separate.

`NOW` carries the current instant plus the active location timezone. `FUTURE` resolves the selected local calendar date and clock time in the active location timezone. Candidate distance is normalized from the same active search center.

## Candidate and provider boundary

Google Places Text Search and bounded Nearby Search sit behind `MapIntelligenceProvider`. Ticketmaster sits behind `EventIntelligenceProvider`. Both consume `DiscoveryContext` and return the existing normalized `DiscoveryCandidate` model. Future approved web/event adapters and semantic-grounded places must enter this same model and the same eligibility/ranking engine.

Maps grounding is represented by `SemanticMapIntelligenceAdapter` and is currently `disabled`. Development traces report `semanticGrounding: disabled`; the application never claims semantic grounding succeeded. `EnvironmentalContextProvider` remains disabled. The existing `RouteIntelligenceProvider` now has a Google Routes implementation and feasibility coordinator, but Task 4E remains the activation gate: Do, Around Me, scoring and eligibility do not call it yet.

## Hard and soft signals

Hard signals exclude a candidate before ranking:

- unsafe or blocked
- permanently closed, closed NOW, or unknown-open in an explicit NOW request
- expired or cancelled event
- outside an explicit user constraint
- rejected provider ID in the current session
- invalid coordinates or schedule

Soft signals influence score or controlled sampling:

- straight-line distance and distance band
- provider quality metadata
- intent fit
- novelty and experience family
- limited-time scarcity
- recent family, kind, provider and distance-band history
- future weather and route effort

Explicit typed intent remains strong. Empty Surprise Me uses family-aware, distance-aware, scarcity-aware controlled selection rather than nearest-only or pure random behavior.

## Route and arrival feasibility

Google Routes API v2 is the first live route provider. The Expo client invokes the JWT-protected `compute-route` Supabase Edge Function; only that function reads the dedicated `GOOGLE_ROUTES_API_KEY` secret and calls `directions/v2:computeRoutes`. The bounded provider request has one origin, one destination and one explicit mode, and its response field mask is exactly `routes.duration,routes.distanceMeters`. No polyline, navigation steps, alternatives, tolls or traffic intervals are requested.

An exact origin is authoritative only for a `CURRENT` discovery context whose search center came from the foreground device location. Demo/fallback coordinates, destination city centers and Around Me viewport centers are search anchors, not proof of the user's physical starting point, so the coordinator returns route evidence unavailable without calling Google. Destination mode never substitutes the device origin.

Route evidence is evaluated for a specified `DRIVE`, `WALK`, `BICYCLE` or `TRANSIT` mode. SponSays does not yet know the user's preferred transport, so a route result is not a universal hard exclusion. Driving uses `TRAFFIC_AWARE` rather than `TRAFFIC_AWARE_OPTIMAL`; incompatible routing preferences are omitted for other modes.

The deterministic feasibility assessment uses a 10-minute arrival buffer. A fixed-start event can be marked infeasible for the evaluated mode when route arrival plus the buffer is later than its verified start. For a place or activity with an explicit Available For duration, `remainingUsableMinutes` subtracts one-way route duration and the buffer. This foundation does not assume a return trip or invent an activity duration. Provider failure falls back to existing distance-bound evidence or an unknown result and never fails recommendation discovery.

Route results live only in a short in-memory cache keyed by material route identity and a departure-time bucket. They are not persisted to Supabase, AsyncStorage, recommendations, plans or analytics. Development-safe diagnostics contain provider, mode, duration, distance, feasibility, confidence, status, latency and cache-hit state; they omit coordinates, credentials and raw provider responses.

**ROUTES ESTIMATES TRAVEL.**

**ROUTES DOES NOT CHOOSE THE EXPERIENCE.**

**RESULT CONTROLS DETERMINE WHETHER ROUTE EVIDENCE EXCLUDES OR DOWNWEIGHTS.**

**SPONSAYS MAKES THE FINAL DECISION.**

Task 4E Central Result Controls owns the policy that may later turn this evidence into centralized hard or soft recommendation control.

## Weather direction

Weather is future optional context. Ordinary rain or heat may softly change outdoor weighting. Severe safety conditions may become a hard rule. Explicit intent should continue to override ordinary weather preference, subject to safety.

## API cost controls

Existing calls per fresh Do candidate pool:

- current location: one device location request; destination mode makes none
- geographic timezone: one lookup for current location; destination already carries its verified timezone
- typed place intent: one bounded `discover-places` invocation
- empty Surprise Me: one bounded `discover-nearby` invocation, internally capped at three Google Nearby groups
- relevant event strategy: at most one bounded `discover-events` invocation
- replacements: zero provider calls while the candidate-pool key remains compatible

Existing calls per fresh Around Me viewport:

- one timezone lookup
- one bounded `discover-nearby` invocation, internally capped at three Google groups
- one bounded `discover-events` invocation
- debounced movement and the ten-minute cache prevent repeated equivalent refreshes

Calls added by Task 4B.10: **zero**.

Future optional calls must remain bounded:

- Maps semantic grounding: at most one discovery call for a request that needs semantic interpretation, followed by structured normalization
- Routes: enrich only a small finalist pool, with an absolute `MAX_ROUTE_FINALISTS = 3` ceiling per coordinator operation; no current screen activates these calls
- weather: one cached context lookup per location/time window, not per candidate

No mobile-safe environment variable contains a Google, Ticketmaster, Routes, semantic or weather server secret. Exact current-location coordinates reach `compute-route` and Google only when route intelligence is explicitly invoked for an authoritative device-origin context; they are never sent to Brave Search or stored as route history.
