# SponSays agent guide

Read this file before changing the repository.

## Engineering source of truth

Read, in order, before every engineering task:

1. `AGENTS.md`
2. `docs/build-state.md`
3. `docs/task-ledger.md`
4. `docs/chat-handoff.md`
5. `docs/sponsays/current-system-state.md` and
   `docs/sponsays/operations-release-state.md` for approved migration/release
   reconciliation.
6. task-specific repository documentation.

Before any write task, run `git fetch origin`, confirm the expected branch and SHA, confirm its upstream SHA, and require a clean working tree. Use `npm run context:report` and the task's exact `npm run task:preflight -- --branch <branch> --sha <sha>` command. On any newer, older, wrong-branch, upstream, remote or dirty-tree mismatch: **STOP**. Never silently reset, restore, merge, rebase or continue.

Only one active Codex write task may target a branch at a time. Research and review may run concurrently, but repository writes may not. `codex/real-location-discovery` is a temporary legacy integration branch and is ready to be frozen after its engineering-state stabilisation is reviewed; unrelated feature work must move to a scoped branch and Pull Request.

The canonical chat migration checkpoint was approved on 2026-08-28. Historical
chat content remains evidence only and cannot override repository or live-system
verification.

## Product

SponSays reduces decision fatigue. The user provides a little context and receives **one** primary recommendation. The core question is “SponSays, what should I do?” and the core action is **SponSays**.

Never redesign SponSays into a directory, list-first marketplace, travel browser, social feed, map clone or infinite swipe experience.

## Current milestone

The global discovery, verification, decision, persistence and low-friction filter foundations are implemented on the legacy integration branch. Verified current state, release gates and the next engineering transition live in `docs/build-state.md`; historical chat memory is not authoritative. The credential-free Adelaide demo remains intentional, while live production architecture remains global.

## Stack and architecture

- Expo SDK 54, React Native, TypeScript and Expo Router
- Expo-compatible Inter font weights loaded once in the root layout
- File-based routes in `app/`
- Reusable UI in `src/components/`
- Central design tokens in `src/theme/`
- Recommendation business logic in `src/features/recommendations/engine/`
- Vendor-compatible place model in `src/types/place.ts`
- Local Adelaide data in `src/mocks/`
- Provider translation and normalization in `src/features/discovery/`
- Google Places credentials only in the authenticated Supabase Edge Function

Keep screens, domain logic and data separate. Prefer small readable functions over clever abstractions. Do not add a global state library until persisted cross-screen data genuinely requires it.

## Key commands

Use npm only:

```bash
npm install
npm run context:report
npm run task:preflight -- --branch <expected-branch> --sha <expected-sha>
npm test
npm run typecheck
npm run lint
npx expo start
npx expo start --tunnel
```

Do not commit yarn, pnpm or bun lockfiles. Do not generate `ios/` or `android/` folders for the Expo Go MVP.

## Project agents

Project-scoped Codex configuration lives in `.codex/`. Its custom agents are
read-only specialists for repository mapping, implementation review, and release
evidence. They may support one primary task, but they do not authorize parallel
repository writes or replace the single write owner.

Do not hard-code a model, provider, credential, or telemetry destination in the
project configuration. Runtime model and permission choices remain controlled by
the user and the active Codex environment.

## Founder collaboration and task communication

Apply these conventions in every present and future SponSays conversation and
task:

- Work one meaningful step at a time. Verify current repository, Pull Request and
  environment evidence before recommending or authorising the next step.
- For engineering work, provide one complete ready-to-paste Codex task prompt.
  For founder/manual work, provide clear numbered instructions suitable for
  someone who does not code.
- Explain why the step matters, what success looks like, when to stop, and what
  evidence the founder should return for review.
- Review the returned Codex, GitHub, Supabase or physical-test evidence before
  permitting the next consequential step.
- Lead with the conclusion and communicate only material information. Use plain
  English, and write the full term before an abbreviation on first use.
- Treat User Experience and User Interface (UX/UI) quality as a continuing review
  gate whenever product behaviour or presentation could be affected.
- Be candid and evidence-led rather than agreeable. Challenge unsafe, unnecessary
  or scope-expanding assumptions, distinguish confirmed, historical, unverified
  and conflicting claims, and never convert uncertainty into approval.
- Keep repository state, live deployment state and physical-test state separate.
  Automated checks are evidence, not proof of deployment parity or usability.
- Preserve the approval boundaries in this file. A prompt, successful test, or
  task completion does not authorise a merge, migration, deployment, secret
  change or release.
- Keep conversation context efficient. Prefer concise canonical repository
  handoffs over replaying historical chats or accumulating repeated master
  prompts. Recommend a fresh conversation after a major milestone, material
  context drift, task-number drift or when the canonical repository documents can
  reconstruct the state more reliably.
- Whenever a fresh conversation is recommended, automatically include a complete
  ready-to-paste continuation prompt containing the current objective, verified
  branch and SHA, authoritative documents, completed work, unresolved gates,
  permissions, stopping conditions and next expected output. Providing the prompt
  does not itself create a new task; task creation remains a founder decision.

## Code review rules

- Lead with concrete correctness, security, privacy, data-integrity, UX-regression,
  and missing-test findings; omit style-only observations unless they obscure risk.
- Trace recommendation changes through acquisition, normalization, eligibility,
  decision, persistence, and presentation boundaries as applicable.
- Treat provider facts, timezones, location authority, and unknown-state handling
  as correctness boundaries rather than copy details.
- Review Supabase changes for Auth ownership, RLS, least privilege, migration
  repeatability, generated-type alignment, and demo-mode isolation.
- Verify that tests prove the changed behavior and do not depend on paid live APIs
  in ordinary Continuous Integration.
- A successful automated check is evidence, not merge or release authorization.

## Release and approval rules

Explicit founder approval is required before any merge, migration application,
Edge Function deployment, secret/configuration change, branch-protection change,
production/private-beta release, or deletion/archival of migration evidence and
source chats. Read-only repository, GitHub, and environment checks may proceed
when they are within the requested review scope.

Before proposing release, reconcile the reviewed Git SHA, Pull Request head,
Continuous Integration result, live migration ledger, deployed Edge source,
provider configuration status without values, rollback/forward-fix plan, and
physical acceptance evidence. Never infer deployment parity from function names,
an active project, or a green repository test run.

## Build discipline

For each meaningful change: build, type-check, run, test, fix, and confirm working before moving to the next major feature. Never knowingly leave the working app broken.

Test the founder journey after navigation or recommendation changes:

```text
splash → welcome/account choice → Do → idea/filters → SponSays
→ one recommendation → replacement or I’M IN → action
```

## Design rules

- **Option 1A is the selected interface direction.** Keep the Do screen minimal, calm and decision-first.
- Use the shared typography and control-size tokens in `src/theme/`; preserve the compact 30/27/20 px heading hierarchy and 54 px primary controls unless a documented accessibility need requires more.
- Location Blue `#5BA7FF` is the primary brand and navigation colour.
- Warm Cream `#FFF6E6` is the soft supporting surface.
- Ink `#1F1F23` is primary text.
- Action Coral `#FF6B57` is reserved for primary action moments such as **SponSays** and **I’M IN**.
- Mist `#E6E9EE` is the neutral border and control colour.
- Use the blue location-star plus coral accent treatment in `BrandMark` until an approved production vector is supplied.
- The Do screen must not become map-first. Maps belong primarily in Around Me and should support decisions rather than replace them.
- Show one recommendation at a time. Never expose a numeric match score.
- **I’M IN** is the primary acceptance action; **Not this one** is secondary.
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

## Security

Never commit secrets, passwords, auth tokens or private keys. Never use the Supabase service-role key, OpenAI key or unrestricted Google server key in the mobile client. Only mobile-safe values may use the `EXPO_PUBLIC_` prefix. Keep `.env` ignored.

Supabase Auth will own future identities. Future user tables must reference `auth.users.id`, use UUIDs and enable Row Level Security.

## Task 3 Supabase rules

- Supabase Auth owns user identity.
- Public user tables reference `auth.users.id`.
- Row Level Security is mandatory on every user-data table.
- The mobile client uses the publishable key only.
- The service-role key is server-only and must never enter Expo code or client environment files.
- Demo mode must remain operational without Supabase.
- Never weaken RLS for debugging.
- Do not add OpenAI. Google Places is allowed only through the Task 4B authenticated Edge Function; never call it from React Native.
- Persist profiles, preferences and recommendation activity only for authenticated users.
- Demo and signed-out activity must remain local and must not be written to Supabase.
- Database failures must never block recommendation reveal, replacement, acceptance or directions.
- Keep large Supabase queries in typed feature services rather than screens.

## Prohibited scope expansion

Do not add social feeds, messaging, followers, influencer profiles, bookings, turn-by-turn navigation, cryptocurrency, points, business portals, large subscriptions or complicated agent infrastructure. Document any genuinely necessary architecture decision in `docs/architecture.md`.
