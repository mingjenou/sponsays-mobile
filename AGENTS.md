# SponSays agent guide

Read this file before changing the repository.

## Engineering source of truth

Read, in order, before every engineering task:

1. `AGENTS.md`
2. `docs/build-state.md`
3. `docs/task-ledger.md`
4. `docs/chat-handoff.md`
5. task-specific repository documentation.

Before any write task, run `git fetch origin`, confirm the expected branch and SHA, confirm its upstream SHA, and require a clean working tree. Use `npm run context:report` and the task's exact `npm run task:preflight -- --branch <branch> --sha <sha>` command. On any newer, older, wrong-branch, upstream, remote or dirty-tree mismatch: **STOP**. Never silently reset, restore, merge, rebase or continue.

Every founder-reviewable build must receive the next immutable version defined by `VERSION` and `docs/version-history.md`. Publish one annotated `sponsays-mvp-v<major>.<minor>.<patch>` tag and include the version, implementation SHA, evidence/publication SHA and physical-acceptance state in the handoff. Never reuse, move or delete a published version tag. If the founder asks to return to a prior version, resolve its tag first and use a new controlled branch or forward revert commit; never reset or rewrite shared history.

Only one active Codex write task may target a branch at a time. Research and review may run concurrently, but repository writes may not. `codex/real-location-discovery` is a temporary legacy integration branch and is ready to be frozen after its engineering-state stabilisation is reviewed; unrelated feature work must move to a scoped branch and Pull Request.

## Product

SponSays reduces decision fatigue. The user provides a little context and receives **one** primary recommendation. The core question is “SponSays, what should I do?” and the core action is **SponSays**.

Never redesign SponSays into a directory, list-first marketplace, travel browser, social feed, map clone or infinite swipe experience.

## Current milestone

`codex/mvp-controlled-rebuild` is the current scoped MVP candidate branch, created only from exact clean, fetched and remote-equal `codex/live-build-soft-coral` baseline `d04f9a10f42beb18ece996e7c2c292f8d4f6f2c7`. It keeps the SDK 57 discovery, verification, decision, persistence and low-friction filter foundations while presenting one coherent authenticated live product shell. Explore is now the search-first authenticated landing tab with in-place filters and one coral SponSays action that starts exactly one governed recommendation and reveals **View Experience** / **Show me another** actions. Around Me owns the live map, explicit moved-map refresh, initial current-location view and current-location control with an approximately 1 km radius. Custom Budget uses a $10-step wheel from $10 to $200, and Budget selections use the same blue selected state as other filter categories. Picks uses the sparkle tab identity and remains a simple list of activities the authenticated user has already chosen; its empty state contains no instructional acceptance sentence and it is not a discovery/search surface. The existing completed-experience Saved screen is reached from Me. Configured Supabase authentication and live server-side providers remain required. Runtime demo entry, Adelaide fallback candidates and signed-out product operation remain removed. `codex/live-build-soft-coral` is the reviewed baseline, and historical branches remain read-only recovery evidence; none is a competing product version or may be merged wholesale. Verify the exact publication state and branch SHA in `docs/build-state.md` and current Git; historical chat memory is not authoritative.

## Stack and architecture

- Expo SDK 57, React Native 0.86, React 19, TypeScript 6 and Expo Router
- Expo-compatible Inter font weights loaded once in the root layout
- File-based routes in `app/`
- Reusable UI in `src/components/`
- Central design tokens in `src/theme/`
- Recommendation business logic in `src/features/recommendations/engine/`
- Vendor-compatible place model in `src/types/place.ts`
- Deterministic Adelaide fixtures in `src/mocks/` for automated tests only; never use them as a runtime provider
- Provider translation and normalization in `src/features/discovery/`
- Google Places credentials only in the authenticated Supabase Edge Function

Keep screens, domain logic and data separate. Prefer small readable functions over clever abstractions. Do not add a global state library until persisted cross-screen data genuinely requires it.

## Key commands

Use npm only:

```bash
npx --yes npm@10.9.3 ci
npm test
npm run typecheck
npm run lint
npx expo start
npx expo start --tunnel
```

Do not commit yarn, pnpm or bun lockfiles. Do not generate `ios/` or `android/` folders for the Expo Go MVP.

Quality CI uses Node 22 and npm 10.9.3. Dependency or lockfile changes must be generated and reproduced with npm 10.9.3.

## Build discipline

For each meaningful change: build, type-check, run, test, fix, and confirm working before moving to the next major feature. Never knowingly leave the working app broken.

Test the founder journey after navigation or recommendation changes:

```text
splash → welcome → sign in/create account → Do → idea/filters → SponSays
→ one recommendation → Show me another or View Experience → action
```

## Design rules

- The current interface uses the founder-selected Option 1 palette and search-first Explore composition. The live map is in Around Me; neither screen may introduce a numeric match score, multi-result recommendation list or invented provider facts.
- Explore's idle screen follows the founder's search-first reference: brand header, question and supporting copy, search/filter row, one coral SponSays action, and a pale-blue information card. Keep the location-use message in that lower card rather than in a top-right bubble or the note directly beneath SponSays.
- Use the shared typography and control-size tokens in `src/theme/`; preserve the compact 30/27/20 px heading hierarchy and 54 px primary controls unless a documented accessibility need requires more.
- Location Blue `#5BA7FF` is the primary brand and navigation colour.
- Warm Cream `#FFF6E6` is the soft supporting surface.
- Ink `#1F1F23` is primary text and the accessible foreground on light blue brand controls.
- Action Coral `#FF6B57` is the exact founder-reference fill for primary action moments such as **SponSays** and **View Experience**. Coral primary buttons use that exact fill with white labels, indicators and inline icons. Do not substitute a darker derivative or otherwise change this pairing without explicit founder instruction.
- Every solid coloured button—coral, blue, charcoal or another saturated action fill—uses white labels, loading indicators and inline icons. Pale tinted selection chips, informational pills, white/cream controls and outline-only controls are supporting surfaces rather than solid buttons and retain their legible semantic foregrounds.
- Mist `#E6E9EE` is the neutral border and control colour.
- Use the blue location-star plus coral accent treatment in `BrandMark` until an approved production vector is supplied.
- Around Me basemap styling follows the founder reference: warm neutral land, pale water and parks, quiet white/Mist roads, restrained locality labels and no provider-POI clutter. Basemap presentation is independent from pins. Native pins keep identical geometry when selected, change only from blue to coral, and recenter at the existing zoom so the preview remains visually below the selected pin. Do not change marker identity, coordinates or this selection contract without explicit founder instruction.
- Around Me must not mount a world-scale native map while current location is unresolved. Keep the calm loading surface visible, then mount the platform map directly at the authoritative device-location viewport; permission and acquisition failures remain recoverable and never substitute a fallback city.
- Explore is the authenticated landing surface with search, filters and one SponSays action. It hands context to the canonical engine; Around Me pins must not bypass eligibility, Decision Policy or finalist validation, and SponSays still reveals exactly one recommendation.
- Show one recommendation at a time. Never expose a numeric match score.
- **View Experience** is the primary recommendation-reveal action; **Show me another** is the secondary replacement action.
- Keep screens warm, clear, confident and uncluttered.
- Maintain accessible labels, contrast and touch targets.

Do not scatter hard-coded design values through screens. Extend the theme tokens when a repeatable visual value is needed.

## Recommendation rules

1. Apply hard filters first: open, valid coordinates, distance, time, budget and rejected-place exclusion.
2. Score eligible candidates with centrally defined weights.
3. Select from a bounded top pool using weighted randomness.
4. Use one controlled spontaneous sampling configuration; vary good candidates without exposing behaviour levels.
5. Never return the same rejected place in the current session.
6. Limit easy replacements to `MAX_REPLACEMENTS_PER_SESSION`.
7. Explain the choice concisely with deterministic copy; do not call AI for simple sentences.

Capture one immutable decision clock per request and pass it through provider context, eligibility, selection and finalist validation. Retain the selected live `ActivityCandidate`, capture its identity before validation, validate only that finalist, make no extra provider request, never substitute a different candidate, fail closed on invalid or changed identity and ignore stale request results. Mock candidates may exercise deterministic tests but must never enter the runtime provider path or claim `VERIFIED` or `APPROVED` authority.

## Security

Never commit secrets, passwords, auth tokens or private keys. Never use the Supabase service-role key, OpenAI key or unrestricted Google server key in the mobile client. Only mobile-safe values may use the `EXPO_PUBLIC_` prefix. Keep `.env` ignored.

Supabase Auth owns user identity. User tables reference `auth.users.id`, use UUIDs and enable Row Level Security.

## Task 3 Supabase rules

- Supabase Auth owns user identity.
- Public user tables reference `auth.users.id`.
- Row Level Security is mandatory on every user-data table.
- The mobile client uses the publishable key only.
- The service-role key is server-only and must never enter Expo code or client environment files.
- The live MVP requires configured Supabase Auth and authenticated server-side discovery; missing configuration is a blocking setup state, never a demo fallback.
- Never weaken RLS for debugging.
- Do not add OpenAI. Google Places is allowed only through the Task 4B authenticated Edge Function; never call it from React Native.
- Persist profiles, preferences and recommendation activity only for authenticated users; signed-out users cannot enter product tabs.
- Deterministic mock fixtures are test-only and must not be presented as live user results.
- Persistence failures after authentication must not block an already revealed recommendation, acceptance or directions; live discovery itself may truthfully fail when its authenticated provider boundary is unavailable.
- Keep large Supabase queries in typed feature services rather than screens.

After founder physical testing, convert the reported behavior into one scoped task-build prompt. Every test handoff must finish with the exact terminal command that starts the then-current governed branch in Expo Go.

## Prohibited scope expansion

Do not add social feeds, messaging, followers, influencer profiles, bookings, turn-by-turn navigation, cryptocurrency, points, business portals, large subscriptions or complicated agent infrastructure. Document any genuinely necessary architecture decision in `docs/architecture.md`.
