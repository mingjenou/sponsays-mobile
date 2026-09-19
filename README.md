# SponSays

SponSays is a mobile decision service: give it a little context, receive one useful recommendation, and go do it. It is intentionally not a directory or an endless list of nearby places.

This repository contains the live Expo MVP with required Supabase authentication, private user-data persistence and authenticated real-place/event discovery. Missing configuration or a signed-out session cannot enter product routes; there is no runtime demo fallback.

## RUN SPONSAYS ON YOUR PHONE

You do not need to know how to code. You need Node.js 22, npm 10.9.3 and a phone connected to the internet.

### Step 1 — install Expo Go

Expo Go is the free phone app that opens and runs this Expo project without needing a native app build.

On your phone, install **Expo Go** from the Apple App Store or Google Play Store.

### Step 2 — open Terminal in this project

Open the SponSays project folder, then open Terminal in that folder. The folder is:

```text
/Users/mingvivana/Documents/SponSays
```

### Step 3 — install dependencies if necessary

Run this once, or whenever someone tells you the dependencies changed:

```bash
npx --yes npm@10.9.3 ci
```

Wait until the command finishes.

If Terminal says `command not found: npm`, install Node.js 22 from [nodejs.org](https://nodejs.org/), close and reopen Terminal, then repeat the install command.

### Step 4 — start SponSays

Run:

```bash
npx expo start
```

Keep Terminal open. A square QR code should appear.

### Step 5 — scan the QR code

- **iPhone:** open the normal Camera app, point it at the QR code, then tap the Expo Go banner.
- **Android:** open Expo Go and use its QR scanner. Your normal camera may also work.

The phone and computer should normally be on the same Wi-Fi network.

### Connection troubleshooting

If the phone cannot connect, stop the running command with `Control + C`, then run:

```bash
npx expo start --tunnel
```

Scan the new QR code. Tunnel mode can be slower, but it usually works when home, office or guest Wi-Fi blocks a direct connection.

This project uses Expo SDK 57. Update Expo Go before scanning; if the store build cannot run SDK 57, use the repository's approved SDK 57 development-build harness. An emulator is useful automation evidence but does not satisfy the physical Android gate.

## What to test

1. Wait for the SponSays splash.
2. Sign in with a founder-controlled test account and confirm **Do** opens directly—there is no required preference-selection screen.
3. On **Do**, optionally enter an idea and set the compact date/time, Budget and Who filters.
4. Tap **SponSays** for one recommendation.
5. Confirm exactly one sourced live recommendation appears, with no numeric match score.
6. Tap **Not this one** and confirm a different recommendation appears.
7. Tap **I’M IN**, then try the directions button and feedback.
8. Open **Around Me**, **Memories** and **Me** using the bottom tabs.

## Developer commands

Use npm only. Do not add yarn, pnpm or bun lockfiles.

```bash
npx --yes npm@10.9.3 ci
npm test
npm run typecheck
npm run lint
npx expo start
```

Focused tests cover discovery intent, one-clock consistency, stale request cancellation, authenticated persistence ordering, exact-name and negation matching, finalist identity, runtime mock exclusion, Around Me retry/local-first acceptance, accessible contrast, candidate-cache invalidation and nine-result replacement sessions.

## Project map

```text
app/                         Expo Router screens and navigation
  (auth)/                    Welcome, required email auth and a legacy compatibility onboarding route
  (tabs)/                    Do, Around Me, Memories and Me
  recommendation/[id].tsx    Accepted recommendation action view
src/
  components/                Reusable UI pieces
  features/auth/             Required Supabase authentication boundary
  features/profile/          Signed-in profile and preference services
  features/memories/         Private accepted-recommendation history
  features/favourites/       Save-for-later persistence
  features/feedback/         One feedback answer per recommendation
  features/discovery/        Provider contracts, translation, location and live discovery boundary
  features/recommendations/  Provider-independent recommendation rules and detail cache
  mocks/                     Deterministic Adelaide test fixtures only
  theme/                     Brand colours, spacing and typography
  types/                     Shared domain types
  services/supabase/         Safe client configuration and database types
docs/                        Architecture, product and testing notes
supabase/                    Database migrations and authenticated Edge Function
```

## REQUIRED SUPABASE AND GOOGLE SETUP

The live MVP requires the mobile-safe Supabase project configuration and deployed authenticated provider functions. When configuration is absent, the app shows a blocking setup state. When signed out, it returns to Welcome.

For future real-account testing, create a local `.env` file in the repository root. Do not commit it. It should contain only the mobile-safe project settings supplied by Supabase:

```text
EXPO_PUBLIC_SUPABASE_URL=
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
```

Populate the values only from the founder-controlled Supabase project. Restart Expo after changing environment variables. Database instructions are in `supabase/README.md`; the complete live provider steps are in [`docs/google-places-setup.md`](docs/google-places-setup.md).

## Configuration and secrets

`.env.example` contains blank mobile-safe placeholders only, while `.gitignore` keeps local environment files out of version control.

Never place an OpenAI key, Google server key or Supabase service-role key in an `EXPO_PUBLIC_` variable. The Google key belongs only in the deployed Edge Function secret store; service-role and OpenAI keys are not used by this milestone.

## Current milestone

- `codex/live-build-soft-coral`: the sole active SDK 57 live MVP branch; physical authenticated device acceptance remains a separate evidence gate

- Milestones 0 and 1: implemented and physically verified in Expo Go
- Task 3A: required Supabase client, email-auth boundary, database schema and RLS foundation
- Task 3C: signed-in profiles, preferences, recommendations, Memories, favourites and feedback persistence
- Task 4A: idea search, compact When/Budget/Who filters and one internal recommendation behaviour
- Task 4B: authenticated server-side Google Places Text Search (New), with no runtime mock fallback; historical iPhone evidence must be reconfirmed on the current SHA
- Task 4B.2–4B.3: the **SponSays** CTA, eight replacement opportunities and paired local date/time wheel controls

Google supplies bounded real candidate pools; the SponSays engine still chooses one result. Google Places does not prove that a live event is currently occurring. OpenAI, event sources, analytics and subscriptions remain out of scope.

For live candidates, SponSays retains the canonical `ActivityCandidate` through selection and calls final validation only for the chosen finalist. Identity is captured before validation, no extra provider call is made, a mismatch fails closed and no alternate candidate is silently substituted. Mock candidates remain deterministic test inputs and cannot enter the runtime path.
