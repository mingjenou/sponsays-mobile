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
| Branch protection / required checks | Not established by this migration; verify before merge |

The documentation branch must not be confused with the product review head. Its eventual documentation commit is not a new product baseline.

## Environment state

- Checked-in Edge Function source: seven functions.
- Checked-in database migrations: eight.
- Live Edge deployment SHAs: **Unverified**.
- Live migration application: **Unverified**.
- Provider secret presence/validity: **Unverified sensitive status**.
- Supabase Preview on PR #8: **Skipped**.
- Production/private beta release: **Not approved**.

No Edge Function deployment, migration application, secret change, release, merge, or branch-protection change is authorized by this migration pack.

## Release gates

Before private beta:

1. complete PR #8 subsystem review and approve integration;
2. reconcile live migrations and Edge deployments;
3. complete Google Places persistence compliance review;
4. verify authentication, RLS, provider failure, and privacy paths;
5. run automated, founder, and physical-device acceptance;
6. establish rollback/forward-fix and deployment provenance;
7. protect `main` with required review and Quality checks;
8. approve privacy-safe analytics and beta operations.

## Continuation checkpoint

```text
Current reviewed branch:
codex/reconciliation-ci-portability-fix

Current reviewed SHA:
769523a74a4d7eece32c2406e45d64a6381c0382

Last completed milestone:
Engineering-state/context stabilisation plus CI portability correction;
GitHub Quality passed on the corrected 57-commit reconciliation head.

Corrections still outstanding:
PR #8 subsystem review; live migration/function reconciliation; Google Places
persistence compliance; branch protection; current physical-device acceptance.

Deferred UX requirements:
Physical filter cancellation/loading acceptance; full Around Me pin/live-dot
matrix; no-result and poor-result regression; cross-platform founder journey.

Deferred globalisation requirements:
Physical validation outside Australia; London provider/locale/time/currency
validation; evidence-backed market capability; future language policies.

Current deployment state:
Checked-in source is known. Live Edge Function SHAs, migration application,
provider secret readiness, and production parity are unverified.

Next recommended task:
Founder review and approval of this migration pack, followed by Main
Reconciliation Gate 1 as a read-only repository/history and automated-quality
review. Do not begin 4F.1D feature work yet.

Actions requiring human approval:
Accept migration checkpoint; mark/advance PR #8; merge; deploy Edge Functions;
apply migrations; change secrets; approve Google retention design; begin beta;
create the next engineering branch from an exact reviewed base.
```

## Operating rule after approval

Fresh tasks reconstruct context from current Git, `AGENTS.md`, `docs/build-state.md`, `docs/task-ledger.md`, `docs/chat-handoff.md`, and this pack. Historical chats remain evidence and should not be used to override current repository state.
