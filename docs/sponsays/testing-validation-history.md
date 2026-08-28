# SponSays testing and validation history

Status: migration snapshot, prepared 2026-08-28.

Testing claims are classified by evidence. Chat statements alone are historical, even when they say “passed” or “Task pushed.”

## Current automated evidence

The repository exposes:

```bash
npm run typecheck
npm run lint
npm test
```

GitHub Quality runs `npm ci` followed by the repository validation commands.

At product head `769523a74a4d7eece32c2406e45d64a6381c0382`:

- GitHub Quality run `33134988493`: **success**;
- pull request #8 check `verify`: **success**;
- Supabase Preview: **skipped**.

This is **Confirmed current** as of 2026-08-28. It proves the automated repository gate on that SHA, not live deployment or physical usability.

Step 6 also verified through read-only GitHub inspection that PR #8 still points to
that exact head and remains open, draft, clean, mergeable, and unmerged. Local
validation of the Step 6 documentation worktree completed with **471/471 tests
passing**, TypeScript type-check passing, and lint passing. This is not evidence
that live Edge Functions match the product head.

## Historical physical evidence

Repository documentation records:

- Milestones 0/1 exercised through Expo Go;
- Task 4B real-place discovery exercised on an iPhone;
- authenticated Google discovery, recommendation replacement, acceptance, directions, persistence, permission denial, and demo fallback test instructions;
- Around Me and later global/filter work with dedicated regression suites.

These records are **Historical** until repeated on the current reconciliation head.

## Required founder journey

```text
splash -> welcome/account choice -> Do -> idea/filters -> SponSays
-> one recommendation -> replacement or I'M IN -> action
```

At the next testing stage, start Expo from the repository root with:

```bash
npx expo start
```

Validate signed-out demo and authenticated live-provider modes separately.

## Current outstanding validation

- Full iPhone and Android founder journey on the reconciliation head.
- Low-friction filter Apply/Cancel, hidden-modal loading, stale destination result, and duplicate Apply behaviour.
- Around Me live dot, native recenter, 30 pin selections, material pan/refresh, provider-failure retention, and denied/unavailable location.
- Destination-local NOW/FUTURE across timezones and cross-midnight intervals.
- No-result guidance and poor-result exclusions, including supermarket/utility candidates.
- Event start/end timing and unsupported “live now” claims.
- Web evidence remains diagnostic-only and must not leak into recommendations.
- Database/RLS behaviour against the eleven-entry live migration history,
  including planned-experience policy hardening.
- Resolution of the Supabase branch `MIGRATIONS_FAILED` state.
- Edge Function deployment parity from a reviewed Git SHA plus
  failure/degradation paths. Activation and JWT configuration alone are not parity.
- Physical validation outside Australia.

## Recovered screenshot evidence

The migrated screenshots are preserved under `migration-evidence/chat-attachments/sponsays-build/screenshots/`.

| File | Test observation |
| --- | --- |
| `IMG_9331.png` | No-result state and Adjust Search |
| `IMG_9330.png` | Time-specific event result |
| `IMG_9329.png` | Melbourne destination context |
| `IMG_9321.png` | Filters and current-location selection |
| `IMG_9325.png` | Unsuitable supermarket recommendation |
| `IMG_9328.jpeg` | Live dot, selected pin, and retained state during provider failure |
| `IMG_9326.png` | Gallery recommendation |
| `IMG_9320.png` | Incorrect raw-coordinate map handoff |

These images are regression evidence, not proof that the current build still exhibits or fixes the represented behaviour.

## Research validation

Product validation should separately measure:

- stated need;
- observed decision friction;
- discovered utility after real use;
- recommendation acceptance;
- completion;
- repeat use/retention;
- rejection and no-result reasons;
- time-to-decision;
- provider accuracy and failure;
- referrals or willingness to recommend.

Any illustrative percentages in historical chats are hypotheses and must not be reused as actual results.
