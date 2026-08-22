# Discovery providers

SponSays combines provider records behind one candidate model and still chooses one result. Provider data establishes facts; the recommendation engine owns eligibility, ranking, controlled variation and the final choice.

## Current coverage

- **Google Places (New):** real places, venues, destination city suggestions and selected-destination coordinates. A live-music venue is evidence that the venue exists, not evidence of a concert at the requested time.
- **Google Time Zone API:** IANA timezone for current coordinates and selected destinations. A destination-local date and time is resolved to UTC only after this timezone is known.
- **Ticketmaster Discovery API v2:** scheduled events, venue coordinates, source/ticket URL, classifications, status, optional prices and images, and verified start/end values where supplied.
- **Local SponSays mocks:** signed-out Adelaide demo only, with clear demo labels.

Google and Ticketmaster calls run only in JWT-protected Supabase Edge Functions. The client never receives `GOOGLE_PLACES_API_KEY` or `TICKETMASTER_API_KEY`. Requests cap query length, radius and result count and do not accept arbitrary upstream URLs.

## Empty and typed intent

The `Surprise me...` text is a placeholder, not query data. Empty input remains an empty raw intent and uses broad place-and-event discovery. Food, coffee and outdoor requests use places as the primary source. Event, concert, live-music, art and exhibition requests include Ticketmaster alongside relevant places.

## Time, availability and distance

When consists of the selected local date, selected local time, destination timezone and resolved UTC timestamp. The wheel labels use the destination calendar. A timezone failure is surfaced and never silently falls back to the device timezone. Candidate distance is calculated from the selected search center, so London results are measured from London rather than the phone in Adelaide.

Events must be future, not cancelled, and overlap the requested availability. A temporary scheduled event gets a bounded scarcity ranking boost after hard filters; scarcity cannot resurrect an expired, unavailable or otherwise excluded record.

## Provenance and lifecycle

Candidates retain kind, provider, provider ID and original source URL. Place and event records at the same venue remain distinct. The conservative deduplication seam removes only matching provider/provider-ID records. “Read more” opens the provider source and never implies that SponSays sells tickets.

Accepting an event uses its verified start and optional end in Planned and Calendar. Place plans continue to use the selected time plus an estimated or default duration. The shared notification service handles both.

## Future event adapters

`EventSourceAdapter` can support official city, council, venue, tourism, arts, ticketing and partner APIs, plus permitted RSS/Atom, ICS or structured feeds. There is no generic website or social scraper. Eventbrite global discovery is not implemented because general public search access is not available; it may be added only with approved API/partner access or an explicitly supplied link. Instagram, Facebook and TikTok event scraping is prohibited; future integrations require official APIs or approved feeds.
