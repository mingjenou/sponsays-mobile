# Discovery providers

SponSays combines provider records behind one candidate model and still chooses one result. Provider data establishes facts; the recommendation engine owns eligibility, ranking, controlled variation and the final choice.

Every live request first resolves the authoritative `DiscoveryContext` described in `docs/discovery-intelligence.md`. CURRENT, DESTINATION and MAP_VIEWPORT location/time state is therefore shared by Google, Ticketmaster, cache identity, recommendation, replacement and planning rather than reconstructed by each provider.

## Current coverage

- **Google Places (New):** real places, venues, destination city suggestions and selected-destination coordinates. A live-music venue is evidence that the venue exists, not evidence of a concert at the requested time.
- **Google Time Zone API:** IANA timezone for current coordinates and selected destinations. A destination-local date and time is resolved to UTC only after this timezone is known.
- **Ticketmaster Discovery API v2:** scheduled events, venue coordinates, source/ticket URL, classifications, status, optional prices and images, and verified start/end values where supplied.
- **Local SponSays mocks:** deterministic automated-test fixtures only; never a runtime provider.

Google and Ticketmaster calls run only in JWT-protected Supabase Edge Functions. The client never receives `GOOGLE_PLACES_API_KEY` or `TICKETMASTER_API_KEY`. Requests cap query length, radius and result count and do not accept arbitrary upstream URLs.

## Empty and typed intent

The `Surprise me...` text is a placeholder, not query data. Empty input remains an empty raw intent and uses broad place-and-event discovery. Food, coffee and outdoor requests use places as the primary source. Event, concert, live-music, art and exhibition requests include Ticketmaster alongside relevant places.

## Time, availability and distance

When consists of the selected local date, selected local time, destination timezone and resolved UTC timestamp. The wheel labels use the destination calendar. A timezone failure is surfaced and never silently falls back to the device timezone. Candidate distance is calculated from the selected search center, so London results are measured from London rather than the phone in Adelaide.

Events must be future, not cancelled, and overlap the requested availability. A temporary scheduled event gets a bounded scarcity ranking boost after hard filters; scarcity cannot resurrect an expired, unavailable or otherwise excluded record.

## Around Me viewport discovery

Explore is the map-first authenticated home. It has one lightweight query field and the shared staged filter sheet, but no category directory or manual “Search this area” action. The map resolves one foreground location fix, then combines Google Places and Ticketmaster candidates for the visible area. Its query and filters are used only when the coral SponSays action invokes the canonical one-result engine; typing does not turn the map into a second ranking pipeline. Signed-out navigation returns to Welcome.

The map renderer stays platform-native in Expo Go: MapKit on iOS and Google Maps on Android. The app must not force the Google renderer on iOS because that requires separate native Google Maps configuration and can otherwise leave the map surface blank. Explore keeps its calm loading surface until an authoritative device fix exists, then mounts the native map with that current-location viewport as its initial region; a world-scale renderer default is never shown. Android alone receives the optional Google map style; both platforms keep provider result markers and the device-location marker above the base map.

Map movement settles for 800 ms before discovery is considered. Tiny center or zoom changes do not refetch. Meaningful viewport changes use at most three bounded Google Nearby Search groups covering food, culture/entertainment and outdoor/activity types, plus one bounded near-future Ticketmaster query. Results are normalized into the shared `PLACE` / `ACTIVITY` / `EVENT` candidate model, deduplicated and capped before rendering. A ten-minute in-memory viewport cache reuses recently loaded areas; precise browsing history is not persisted.

Blank, current-location SponSays discovery uses that same bounded broad Nearby profile and event source before adding semantic candidates. This makes the live opportunities visible on Explore available to the hidden one-recommendation route. Picks is a separate list of activities the user has already accepted. Typed queries remain intent-specific, and hard eligibility, result controls, decision policy and finalist validation still determine the single recommendation.

Existing pins remain visible during refreshes and after provider failures. Google venues and actual Ticketmaster events remain semantically distinct even when they share coordinates. Place/activity pins require confirmed-open truth. Event pins must be in progress or begin within the configured NOW horizon; expired, cancelled, tomorrow and outside-window events are excluded.

## Provenance and lifecycle

Candidates retain kind, provider, provider ID and original source URL. Place and event records at the same venue remain distinct. The conservative deduplication seam removes matching provider/provider-ID records and exact same-source/name/coordinate duplicates. “Read more” opens the provider source and never implies that SponSays sells tickets.

Accepting an event uses its verified start and optional end in Planned and Calendar. Place plans continue to use the selected time plus an estimated or default duration. The shared notification service handles both.

## Result content and description trust

The primary result explains what the recommendation is. It shows a concise factual description followed by a source-aware “Read more” link when a safe source exists; ranking reasons stay internal and are not the dominant result content.

Description priority is trusted provider prose, an official event or venue description, an approved feed description, then a deterministic metadata fallback. Provider prose is whitespace-normalized, stripped of markup and limited to roughly 220 characters on cards. Fallbacks use only verified category, address, distance, venue and scheduled-event time. They never invent popularity, quality, atmosphere, performers, menus, opening hours, awards, amenities or ticket availability.

Source URL priority is the verified official business website, then the normalized provider source, then the Google Maps detail fallback. Ticketmaster events keep the ticket/event URL ahead of every other destination and never route to Google Maps. Only valid HTTPS URLs are rendered; missing or unsafe sources hide the link. Google Maps remains visibly attributed as the place-data provider even when the separate action link is labelled “Website” and opens the business’s own site.

Candidate actions are short deterministic phrases derived from exact provider types, classifications and persisted categories. They explain what the user can do without guessing cuisine, current performances, quality or marketing claims. The same helper drives Do, Around Me and the action reconstructed from verified category data in Planned.

The shared source summary is reused by Do, Around Me, recommendation details and Planned. Accepted plans persist the concise description, safe source URL, source name and source type.

## Future event adapters

`EventSourceAdapter` can support official city, council, venue, tourism, arts, ticketing and partner APIs, plus permitted RSS/Atom, ICS or structured feeds. There is no generic website or social scraper. Eventbrite global discovery is not implemented because general public search access is not available; it may be added only with approved API/partner access or an explicitly supplied link. Instagram, Facebook and TikTok event scraping is prohibited; future integrations require official APIs or approved feeds.
