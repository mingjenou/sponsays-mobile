# Google Places setup for real SponSays discovery

The mobile client never receives a Google key. Live discovery requires the authenticated server setup below; missing configuration or provider availability is surfaced honestly and never substitutes mock places.

## 1. Create the Google Cloud project

1. Open the [Google Cloud Console](https://console.cloud.google.com/).
2. Create or select the project that will own SponSays Maps Platform usage.
3. Attach an active billing account.
4. Open **APIs & Services → Library** and enable **Places API (New)** and **Time Zone API**. Do not enable or use the legacy Places endpoints for this integration.

## 2. Create and restrict the server key

1. Open **APIs & Services → Credentials**.
2. Create an API key for the Supabase `discover-places`, `discover-nearby` and `lookup-destination` Edge Functions.
3. Under **API restrictions**, restrict the key to **Places API (New)** and **Time Zone API**.
4. Use an application restriction only if the deployed server environment has a compatible stable restriction such as known egress IP addresses. Do not use an iOS or Android application restriction for this server key.
5. Set a sensible Google Cloud budget and usage alert.

This is a server key. Never add it to `.env`, `.env.example`, `EXPO_PUBLIC_*`, Expo configuration, React Native code, logs, screenshots, issues, or commits.

## 3. Store the key in Supabase

From a trusted developer terminal, authenticate and link the correct project:

```bash
npx supabase login
npx supabase link --project-ref YOUR_PROJECT_REF
npx supabase secrets set GOOGLE_PLACES_API_KEY=YOUR_SERVER_KEY
```

Replace the placeholders locally. Do not paste the real command or its shell history into project documentation.

## 4. Deploy the authenticated function

```bash
npx supabase functions deploy discover-places
npx supabase functions deploy discover-nearby
npx supabase functions deploy lookup-destination
```

The checked-in `supabase/config.toml` keeps JWT verification enabled. The function also validates the bearer token with Supabase Auth before contacting Google. It does not use a service-role key or access the database.

## 5. Configure and sign in to the app

Put only the mobile-safe Supabase project URL and publishable key into a local, ignored `.env` as described in the root README. Restart Expo, create or sign in to a SponSays account, then run the physical tests for **Hike**, **Vegetarian Food**, and **Live Music**.

If destination timezone resolution is unavailable, the app stops safely instead of silently interpreting the selected time in the wrong timezone. Current-location place-discovery failures show a recoverable live-provider error without a mock fallback.

## Destination troubleshooting

Destination selection requires both APIs on the same server credential:

- **Places API (New)** for autocomplete and Place Details
- **Time Zone API** for the selected coordinates

If suggestions appear but selecting a city reports that its local time cannot be confirmed, inspect the `lookup-destination` Edge Function logs. Safe diagnostics identify `place-details` versus `timezone` and include only the upstream HTTP status and Google status name.

For a timezone status of `REQUEST_DENIED`, verify all of the following in the Google Cloud project that owns `GOOGLE_PLACES_API_KEY`:

1. Time Zone API is enabled, not merely Places API (New).
2. The key's API restrictions explicitly permit both Places API (New) and Time Zone API.
3. The key does not use an iOS or Android application restriction; it is called by a server-side Supabase function.
4. Billing is active and the project/quota has not blocked Time Zone requests.

An API-not-enabled or restriction-mismatch response is a configuration issue, not a valid zero-result destination. Correct the Google Cloud configuration, then redeploy `lookup-destination` only when its checked-in code has also changed. Never log or paste the server key while troubleshooting.

## Request and cost boundaries

SponSays uses one [Text Search (New)](https://developers.google.com/maps/documentation/places/web-service/text-search) request per new recommendation session and reuses that bounded candidate pool for replacements. It does not mechanically call Nearby Search as well.

Requests are limited to 120 query characters, a 500–50,000 metre radius, and 1–20 candidates. The production field mask is explicit:

```text
places.id
places.displayName
places.formattedAddress
places.location
places.primaryType
places.primaryTypeDisplayName
places.types
places.businessStatus
places.currentOpeningHours.openNow
places.priceLevel
places.rating
places.userRatingCount
places.googleMapsUri
places.websiteUri
```

`primaryTypeDisplayName` provides Google’s localized category label in the existing Text Search Pro / Nearby Search Pro field tier. `websiteUri` allows the official business website to outrank the Google Maps fallback and is billed in the Text Search Enterprise / Nearby Search Enterprise tier. These searches already request Enterprise fields for open-now, price and rating behavior; the website field is nevertheless intentional and must be included in cost review. Photos, reviews, editorial summaries, full weekly hours and unrelated atmosphere fields are deliberately not requested. Review Google’s current Places pricing before enabling production traffic.
