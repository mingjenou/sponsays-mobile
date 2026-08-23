# Discovery intelligence foundation

SponSays resolves one `DiscoveryContext` before provider discovery. The context is the authority for location and time throughout candidate requests, cache identity, recommendation controls, session persistence, replacements and planning.

## Location and time modes

- `CURRENT` uses foreground device coordinates and the geographic timezone. A valid device IANA timezone is a current-location resilience fallback only.
- `DESTINATION` uses the selected suggestion's label, Google place ID, coordinates and verified IANA timezone. It never calls device location or substitutes current/demo results.
- `MAP_VIEWPORT` uses the settled Around Me camera center and that geographic area's timezone. The physical user-location dot remains separate.

`NOW` carries the current instant plus the active location timezone. `FUTURE` resolves the selected local calendar date and clock time in the active location timezone. Candidate distance is normalized from the same active search center.

## Candidate and provider boundary

Google Places Text Search and bounded Nearby Search sit behind `MapIntelligenceProvider`. Ticketmaster sits behind `EventIntelligenceProvider`. Both consume `DiscoveryContext` and return the existing normalized `DiscoveryCandidate` model. Future approved web/event adapters and semantic-grounded places must enter this same model and the same eligibility/ranking engine.

Maps grounding is represented by `SemanticMapIntelligenceAdapter` and is currently `disabled`. Development traces report `semanticGrounding: disabled`; the application never claims semantic grounding succeeded. `RouteIntelligenceProvider` and `EnvironmentalContextProvider` are also disabled interfaces.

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

## Route and weather direction

The MVP retains straight-line distance because it is available for every normalized candidate without another request. Task 4C may use route duration, departure time, arrival time and a safety buffer as stronger feasibility inputs—for example, determining whether an event can still be reached before it starts.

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
- Routes: enrich only a small finalist pool, never every raw candidate by default
- weather: one cached context lookup per location/time window, not per candidate

No mobile-safe environment variable contains a Google, Ticketmaster, Routes, semantic or weather server secret.
