# SponSays operations and release state

Snapshot: 2026-08-28, Australia/Adelaide.

## Repository and review

| Item | State |
| --- | --- |
| Repository | `mingjenou/sponsays-mobile`, private |
| Main | `25d82761d3eb922476e6464662b5044cee9adb6b` |
| Reviewed product/reconciliation head | `769523a74a4d7eece32c2406e45d64a6381c0382` |
| Reconciliation PR | #8, open, draft, unmerged, mergeable when checked |
| Quality | Successful on exact head through run `33134988493` |
| Migration-pack branch | `codex/chat-migration-pack`, based on `769523a...` |
| Branch protection / required checks | Unavailable for this private repository under its current GitHub plan; protection/ruleset APIs return `403` |

The documentation branch must not be confused with the product review head. Its eventual documentation commit is not a new product baseline.

## Migration control

- Step 7: canonical migration checkpoint **approved by the founder** on 2026-08-28.
- Step 8: root agent guidance retained and extended with project-scoped Codex
  configuration, read-only specialist definitions, review rules, release rules,
  and required validation commands.
- Step 9: original ChatGPT and Codex tasks remain intentionally retained. Do not
  archive or delete them until a later explicit founder instruction.
- Agent configuration selects no model/provider, credential, telemetry target, or
  live integration and grants no release authority.

## Environment state

- Supabase project: **ACTIVE_HEALTHY** in `ap-southeast-1` on PostgreSQL 17.
- Public database surface: nine tables, all with RLS enabled; user-owned tables
  retain `auth.users` foreign-key ownership.
- Repository migration surface: eight consolidated SQL files.
- Live migration ledger: eleven applied entries. The destination/event work is
  split into four live entries but consolidated into one repository file; the
  resulting columns and constraints are present.
- Supabase branch integration: **MIGRATIONS_FAILED**. No causal branch-action log
  is available in the current 24-hour log window.
- Edge Functions: all seven checked-in slugs are live, `ACTIVE`, and configured
  with JWT verification.
- Edge source parity: **not current**. The deployed set is a mixture of historical
  function versions and must not be attributed to reconciliation head `769523a...`.
- Provider secret presence/validity: **Unverified sensitive status**; no values were
  requested or recorded.
- Supabase Preview on PR #8: **Skipped**.
- Security advisor: leaked-password protection is disabled; no missing-RLS table
  exposure was reported.
- Performance advisor: planned-experience foreign-key indexing and four RLS
  initplan warnings require a reviewed migration; unused-index notices should be
  observed rather than acted on solely from this low-volume snapshot.
- Production/private beta release: **Not approved**.

No Edge Function deployment, migration application, secret change, release, merge, or branch-protection change is authorized by this migration pack.

## Release gates

Before private beta:

1. complete PR #8 subsystem review and approve integration;
2. resolve the Supabase `MIGRATIONS_FAILED` state, document/normalize the 11-entry
   live versus eight-file repository ledger, and deploy reviewed Edge source with
   recorded provenance only after approval;
3. complete Google Places persistence compliance review;
4. verify authentication, RLS, provider failure, and privacy paths;
5. run automated, founder, and physical-device acceptance;
6. establish rollback/forward-fix and deployment provenance;
7. move to a GitHub plan/ownership arrangement that supports protection, then
   protect `main` with required review and Quality checks;
8. approve privacy-safe analytics and beta operations.

## Continuation checkpoint

```text
Current reviewed branch:
codex/reconciliation-ci-portability-fix

Current reviewed SHA:
769523a74a4d7eece32c2406e45d64a6381c0382

Last completed milestone:
Canonical chat migration and reconciliation Steps 1-6; founder approval at Step 7;
project agent/review/release configuration at Step 8; and explicit source-chat
retention at Step 9. GitHub Quality remains successful on the corrected 57-commit
reconciliation head.

Corrections still outstanding:
PR #8 subsystem review; Supabase branch migration failure and ledger normalization;
current-source Edge deployment provenance; Google Places persistence compliance;
GitHub protection capability; current physical-device acceptance.

Deferred UX requirements:
Physical filter cancellation/loading acceptance; full Around Me pin/live-dot
matrix; no-result and poor-result regression; cross-platform founder journey.

Deferred globalisation requirements:
Physical validation outside Australia; London provider/locale/time/currency
validation; evidence-backed market capability; future language policies.

Current deployment state:
All nine public tables have RLS and all seven function slugs are active with JWT
verification. Eleven migrations are recorded live versus eight consolidated files.
The deployed function set is a mixed historical set, the Supabase branch reports
MIGRATIONS_FAILED, and provider readiness/production parity remain unverified.

Next recommended task:
Main Reconciliation Gate 1 as a read-only repository/history and
automated-quality review. Do not begin 4F.1D feature work.

Actions requiring human approval:
Change GitHub plan/ownership; mark/advance PR #8; merge; deploy Edge Functions;
normalize/apply migrations; change secrets; approve Google retention design;
begin beta; create the next engineering branch from an exact reviewed base.
```

## Operating rule after approval

Fresh tasks reconstruct context from current Git, `AGENTS.md`, `docs/build-state.md`, `docs/task-ledger.md`, `docs/chat-handoff.md`, and this pack. Historical chats remain evidence and should not be used to override current repository state.
