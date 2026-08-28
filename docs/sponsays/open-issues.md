# SponSays open issues

Snapshot: 2026-08-28. Priority reflects release and migration risk, not implementation effort.

## P0 — Blocks continuation or private beta

### Migration-pack approval

The founder must review and approve the canonical pack and continuation checkpoint before implementation resumes.

### Main reconciliation

Draft PR #8 contains the current 57-commit product evolution and remains unmerged. Subsystem review, rollback/forward-fix planning, and explicit merge approval are outstanding.

### Live Supabase and Edge provenance

Step 6 confirmed nine RLS-enabled public tables, eleven applied migration entries,
and seven active JWT-verified Edge Functions. It also confirmed that the deployed
function source is a mixed historical set rather than the current reconciliation
source. Resolve the Supabase branch's `MIGRATIONS_FAILED` state, normalize or
document the eleven-entry live/eight-file repository migration history, and create
reviewed deployment provenance before private beta. Provider secret presence and
validity remain unverified without recording values.

### GitHub protection capability

The private repository's current GitHub plan does not expose branch protection or
repository rulesets. Move to an account/organisation plan that supports these
controls before relying on protected `main` and required checks as release gates.

### Google Places persistence compliance

The current durable provider-derived fields require an approved retention/rehydration design before private beta. Raw Places payloads and photo metadata remain prohibited from durable storage.

## P1 — Product and validation gates

### Physical founder journey

The current reconciliation head has successful automated Quality, but current physical-device acceptance is not complete. Re-run the full founder journey on supported iPhone and Android paths.

### Around Me acceptance

Validate live location authority, 30 sequential pin selections, selected-pin stability, material pan/refresh, retained pins on provider failure, permission denial, and native recenter behaviour.

### Filter loading and cancellation

The stabilisation commit corrected same-value wheel notifications, hidden-modal destination work, stale resolutions, and duplicate Apply actions. Physical/simulator acceptance remains outstanding.

### Controlled web integration

Web evidence is diagnostics-only. 4F.1D needs an explicit task, reviewed base, participation policy, tests, and security review.

### Route authority

Route computation exists as a foundation, but assumed travel mode is not authoritative enough for hard exclusion. Product authority and fallback semantics are unresolved.

### Supabase authentication and policy hardening

Enable leaked-password protection before beta. Add a covering index for
`planned_experiences.recommendation_id` and rewrite the four planned-experience RLS
policies to use an initplan-friendly authenticated-user expression in a reviewed
migration. Do not remove currently unused indexes solely because this low-volume
environment has not used them yet.

## P2 — Global, research, and commercial questions

- Physically validate outside Australia; the 14-city harness is simulated evidence only.
- Determine market-specific provider coverage and source legality.
- Replace the single-English MVP search policy only when destination-aware product evidence justifies it.
- Define beta analytics events and privacy-safe retention before research starts.
- Validate target segment, latent demand, retention, and willingness to pay.
- Refresh competitor, grant, accelerator, Kickstarter, pricing, tax, and funding research before external use.
- Decide when or whether paid recommendations can exist without compromising organic decision trust.
- Decide corporate ownership, GitHub organisation, service-account, IP assignment, and operational access structure.

## Migration evidence gaps

1. ChatGPT conversation `6a906de5-c180-83ec-8fe7-9e962e4d6a8f` is represented only by a cached preview; its full transcript and attachments could not be reopened.
2. Generated SponSays Create & Launch Guide and Master Founder Playbook DOCX/PDF outputs are referenced in chat but no downloadable files were exposed or found locally.
3. Generated graphs and UX images embedded only as ChatGPT content references were not recoverable as original files.
4. `Export Memory Data` contains personal data unrelated to engineering; only non-sensitive SponSays principles were migrated.
5. Historical “Task pushed” statements are not proof of branch, commit, deployment, or migration state.

## Explicitly not open implementation work

Social feeds, messaging, followers, influencer profiles, cryptocurrency, points, business portals, broad subscriptions, direct bookings, and turn-by-turn navigation remain prohibited scope expansion—not backlog commitments.
