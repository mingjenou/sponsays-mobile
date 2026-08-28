# SponSays roadmap

Status: migration-controlled roadmap. No feature implementation resumes until the continuation checkpoint is approved.

## Gate 0 — Approve the migration pack

Deliverables:

- review the 12 canonical documents;
- confirm the chat index and attachment accounting;
- resolve or accept the two incomplete historical artifact gaps;
- approve the continuation checkpoint in `operations-release-state.md`.

Exit condition: founder explicitly accepts the pack as the working context.

## Gate 1 — Reconcile the product branch into main

Current vehicle: draft PR #8 from `codex/reconciliation-ci-portability-fix` at `769523a...` into `main` at `25d82761...`.

Required review lanes:

1. repository/history integrity and automated quality;
2. mobile UX and founder journey;
3. discovery, eligibility, decision, and result controls;
4. Supabase schema, migrations, RLS, and persistence;
5. Edge Functions, security, privacy, and provider boundaries;
6. configuration, Expo compatibility, and release evidence.

Do not squash, rebase, merge, deploy, or apply migrations automatically.

## Gate 2 — Verify live environment and beta compliance

- Reconcile live Supabase migration history with the eight tracked migrations.
- Record deployed Edge Function versions and reviewed commit provenance.
- Confirm secret names/configuration without exposing values.
- Complete the Google Places persistence and rehydration review.
- Confirm branch protection, required checks, account ownership, and recovery access.
- Define rollback or forward-fix procedures.

Exit condition: repository and live environment are demonstrably aligned and provider retention is approved.

## Gate 3 — Complete physical validation in Adelaide

- Run the founder journey on supported iPhone and Android targets.
- Exercise current location, destination, NOW/FUTURE, filters, replacement, acceptance, plans, directions, and persistence.
- Complete the 30-pin Around Me sequence, material pan/refresh, live-dot authority, provider-failure retention, and permission states.
- Verify no-result handling, poor-category exclusions, overnight/outdoor safety, and event timing.
- Run credential-free demo and authenticated live-provider paths separately.

Adelaide remains the physical validation market, not an architectural default.

## Gate 4 — Controlled web-evidence activation

Potential next engineering milestone: 4F.1D, only after a new scoped branch and exact reviewed base are approved.

The change must route web-derived candidates through existing source policy, verification, temporal checks, entity resolution, Result Controls, Decision Policy, and final validation. It must not turn Brave results into raw recommendations or add unrestricted scraping.

## Gate 5 — Private beta and behavioural research

- Recruit a small Adelaide cohort, including problem-aware and problem-unaware users.
- Establish privacy-safe analytics and explicit event definitions.
- Measure time-to-decision, first recommendation acceptance, completion, repeat use, rejection reasons, no-result rate, provider failure rate, and referral intent.
- Treat survey demand as weaker evidence than observed use and discovered utility.
- Do not present hypothetical funding or market metrics as achieved traction.

## Gate 6 — London portability and expansion validation

- Confirm provider coverage and legal access for London.
- Physically validate timezone, locale, language, currency, units, week conventions, transport assumptions, and local safety patterns.
- Build local supply/evidence coverage without hard-coded Adelaide behaviour.
- Repeat the behavioural beta with London participants.
- Compare market capability and user outcomes before broader rollout.

## Deferred commercial roadmap

Funding applications, Kickstarter, accelerator outreach, partnerships, direct bookings, merchant inventory, and monetisation experiments require current research and separate approval. Historical funding amounts, application dates, competitor data, and valuation models must be refreshed before use.

The MVP must prove decision utility before expanding into a marketplace or engagement platform.
