# SponSays security and privacy requirements

Status: canonical migration summary, prepared 2026-08-28.

## Secrets and credentials

- Never commit secrets, passwords, tokens, service-role credentials, private signing material, or unrestricted provider keys.
- Only mobile-safe values may use the `EXPO_PUBLIC_` prefix.
- Google Places, Ticketmaster, Brave, Google Routes, and elevated Supabase credentials remain server-side.
- Record secret names and configuration status only; never copy values into documentation, logs, screenshots, prompts, or migration evidence.
- `.env` remains ignored.

Known server-side names, classified as **Sensitive placeholders**:

- `GOOGLE_PLACES_API_KEY`
- `TICKETMASTER_API_KEY`
- `BRAVE_SEARCH_API_KEY`
- `GOOGLE_ROUTES_API_KEY`
- `WEB_SEARCH_PROVIDER`
- Supabase runtime-provided `SUPABASE_URL` and `SUPABASE_ANON_KEY`

## Authentication and database ownership

- Supabase Auth owns identity.
- User-owned tables reference `auth.users.id` using UUIDs.
- Row Level Security is mandatory for every user-data table.
- The mobile client uses only the publishable key.
- Never weaken RLS for debugging.
- Signed-out/demo data remains local and must not be written as if authenticated.
- Database queries belong in typed feature services rather than screens.
- Schema changes require migrations, RLS/grant review, tests, and live-history reconciliation.

## Location privacy

- Physical device, destination, viewport, demo, and fallback coordinates have different authority.
- Never present a destination, viewport centre, Adelaide fixture, or fallback as the user's location.
- Exact device location may support foreground map, nearby discovery, and reviewed routing functions.
- Brave web search receives coarse verified locality only, not exact latitude/longitude.
- Avoid retaining exact location longer than necessary for the user-visible function.
- Logs and analytics must not expose precise coordinates by default.

## Web and provider security

- Provider calls occur at authenticated server boundaries.
- Web queries are bounded and cannot supply arbitrary inspection URLs directly from the mobile client.
- Source inspection requires HTTPS and reviewed redirect, DNS, response-size, content-type, and timeout controls.
- Server-Side Request Forgery protections must remain fail-closed.
- Unknown source authority, timing, and availability remain unknown.
- Raw internet text never goes directly to the recommendation UI without extraction, verification, and policy checks.

## Provider data and retention

- Do not durably store raw provider payloads.
- Do not durably store Google photo resource names, resolved photo URLs, or photo-author attribution records in the current milestone.
- Current normalized Google-derived database fields remain blocked on a pre-beta compliance review.
- Prefer permitted provider identity plus SponSays/user-owned state and live rehydration where terms require it.
- Any retention change requires a separately reviewed migration and current provider-policy review.

## Reporting and moderation

- Reports and personal blocks are private user-owned data protected by RLS.
- Global moderation decisions must have explicit authority, provenance, and bounded scope.
- Central suppression and Result Controls apply before recommendation reveal.
- Moderation does not authorize retaining unnecessary raw content or sensitive personal data.

## Data minimisation

- Collect only information needed for the active product function, safety, support, or explicitly approved analytics.
- Keep Memories private and lightweight.
- Separate provider facts from user-owned and SponSays-derived fields.
- Do not place personal filesystem paths, personal account identifiers, phone numbers, or unrelated founder profile data into production configuration.
- The `Export Memory Data` conversation was deliberately not copied verbatim because it contains unrelated personal information; only durable non-sensitive SponSays principles were extracted.

## Operational access

- Use least privilege and named roles/service accounts where supported.
- Make access removable during vendor or staff changes.
- Protect `main`, require review and Quality checks, and record deployment provenance.
- A future ownership transfer must rotate or reissue credentials rather than copy them through source control.

## Release gates

Private beta is blocked until:

1. Google Places retention/rehydration is approved;
2. live migrations and Edge deployments are reconciled;
3. secret configuration is verified without disclosure;
4. authentication and RLS receive review and tests;
5. physical permission, location, and degraded-provider states pass;
6. privacy-safe analytics and retention are defined.
