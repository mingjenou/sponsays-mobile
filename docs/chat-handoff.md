# Fresh engineering conversation handoff

> **DO NOT USE HISTORICAL CHAT MEMORY AS THE AUTHORITATIVE BUILD STATE.**
>
> **CURRENT GIT STATE IS AUTHORITATIVE.**

## Start here

1. Read `AGENTS.md`.
2. Run `git fetch origin` and `npm run context:report`.
3. Read `docs/build-state.md`, `docs/task-ledger.md` and this file.
4. Read only the task-specific documents needed for the requested work.
5. Run the task's exact `npm run task:preflight -- --branch <branch> --sha <sha>` gate.
6. Stop on a dirty tree, wrong branch, unexpected SHA, upstream mismatch or remote mismatch.

Repository: `mingjenou/sponsays-mobile`
Visibility: **PRIVATE**

`codex/real-location-discovery` is a long-lived legacy integration branch. The stabilisation commit is intended to be its final direct engineering-state change before review and freeze. Do not place unrelated features on it.

## Product purpose

SponSays reduces decision fatigue. A user gives a little context and receives one realistic real-world recommendation. It is not a directory, marketplace, social feed, map clone or infinite swipe product.

SponSays is a global platform physically validated first in Adelaide. Adelaide remains an explicitly labelled demo/physical-test fixture, not a production fallback or architectural default.

**MORE INTELLIGENCE UNDERNEATH. FEWER DECISIONS ABOVE.**

## Implemented architecture

- Expo SDK 54 / React Native / TypeScript / Expo Router.
- Optional Supabase authentication and private RLS-backed persistence; signed-out demo stays local.
- Google Places and Ticketmaster via authenticated Edge Functions.
- Destination identity plus destination-local timezone and datetime.
- Shared `DiscoveryContext`, `DiscoveryCandidate`/`ActivityCandidate`, eligibility and final validation.
- Around Me native-map current-location lifecycle with explicit viewport refresh.
- Blank Surprise multi-source sessions, decision lanes, diversity memory and controlled randomness.
- Search Intelligence, bounded Brave gateway, source inspection, entity resolution and temporal verification foundations.
- Route feasibility foundation, Result Controls, reporting/personal blocks/moderation.
- Global validation and portability seams for market, language, units, currency and provider capability.
- Low-friction preset/custom filter UX with staged Apply/Cancel.

## Stable systems

Do not replace or duplicate:

- `DiscoveryContext`
- `ActivityCandidate`
- eligibility/final recommendation gate
- Decision Policy
- Search Intelligence
- Result Controls
- Around Me lifecycle
- Route Intelligence
- Source Registry
- Entity Resolution
- Temporal Verification

Extend existing contracts through explicit adapters and review gates.

## Deployment and database boundaries

- Never deploy Edge Functions, change secrets or apply migrations unless the task explicitly authorizes it.
- Git does not prove live deployment SHA or migration application; verify external state separately.
- The obsolete `202608210001_milestone_2_accounts.sql` is recovery evidence only and must never be applied.
- Current tracked migration history and generated database types are authoritative.
- Never expose service-role, Google, Ticketmaster, Brave or Routes keys in Expo/public environment variables.
- Web evidence remains outside normal recommendations until a reviewed 4F.1D integration.

## Privacy and provider rules

- Brave receives coarse locality, not exact coordinates.
- Demo/fallback/destination/viewport centers do not masquerade as physical-device authority.
- Provider facts remain attributed and unknown stays unknown.
- Do not persist raw provider payloads or media metadata without an explicit legal/compliance design.
- Keep proprietary orchestration, verification, decision and source policy in reviewed private source.

## Working method

- Only one active Codex write task may target a branch.
- Research/review chats may run concurrently; write tasks may not.
- Normal branch flow is reviewed base → `feature/<task>-<slug>` or `fix/<task>-<slug>` → implementation/review → Pull Request → main.
- Small corrections may remain on their unmerged scoped task branch; materially different milestones require a new branch.
- Revalidate branch state at the start and before push.
- Preserve unrelated user work; never clean/reset broadly.
- Make the smallest scoped change, test it, review every changed path, then use a Pull Request.
- Replace the active engineering conversation after a major milestone, material
  context drift, task-number drift or when canonical repository documents can
  reconstruct state more reliably.

## Founder conversation contract

Every SponSays conversation and task follows the collaboration rules in
`AGENTS.md`:

- one meaningful step at a time, based on verified current evidence;
- one complete ready-to-paste Codex prompt for engineering work;
- clear numbered manual steps for a founder who does not code;
- plain English, first-use expansion of abbreviations, concise material updates,
  rationale, success criteria and explicit stop/return points;
- continuing UX/UI review where product behaviour or presentation is affected;
- candid classification of confirmed, historical, unverified and conflicting
  claims rather than agreeable or inferred approval;
- review of returned task, GitHub, Supabase and physical-test evidence before the
  next consequential step.

Keep the conversation load efficient. Do not rebuild context by pasting entire
historical chats or repeatedly reusing large master prompts. When a fresh
conversation is recommended, the current conversation must automatically provide
a complete ready-to-paste continuation prompt with the verified branch/SHA,
authority documents, current objective, completed work, unresolved gates,
permissions, stopping conditions and required output. The founder decides whether
and when to create that new task.

## Next transition

The engineering reviewer must first review this stabilisation, then decide:

1. how the legacy branch reconciles into main;
2. when a fresh “SponSays Build — Active” conversation starts;
3. the next scoped branch name;
4. its exact reviewed base SHA.

Do not create that branch or begin 4F.1D automatically.
