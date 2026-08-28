# Reporting and moderation

Task 4D.1 adds private user reports, personal candidate blocks, and manually administered global suppression evidence without creating another recommendation or moderation engine.

## User report flow

The quiet overflow action appears only on an authenticated live recommendation. Before a report is submitted, the app waits for that displayed recommendation's persistence readiness signal. A failed or missing persisted recommendation stops the flow with safe copy; the app never creates an unlinked report.

The client sends only `recommendation_id`, one bounded reason enum, and optional notes of at most 500 characters. A PostgreSQL before-insert trigger verifies the recommendation belongs to `auth.uid()` and derives `user_id`, `provider`, `provider_id`, and `candidate_kind` from the persisted recommendation. Client-supplied identity or moderation state is overwritten. One user can create only one report for a displayed recommendation.

A successful report excludes that identity from the current decision session. It does not create a personal block or global suppression.

## Personal blocks

“Don't show me this again” writes a user-scoped `candidate_suppressions` row with exactly:

```text
user_id = auth.uid()
status = SUPPRESSED
reason = USER_BLOCK
```

The block is also added to the in-memory session snapshot immediately, then existing replacement behavior advances to another recommendation. The service includes a matching unblock operation, but 4D.1 intentionally has no blocked-places management screen.

## Global moderation

Rows with `user_id IS NULL` are global moderation evidence. Private-beta moderators review `recommendation_reports` in Supabase, verify the facts independently, and then use a database-admin or service-role operation to create or update a global `candidate_suppressions` row with `REVIEW_REQUIRED` or `SUPPRESSED` and an approved bounded reason.

There is no admin UI and no automatic report threshold in this milestone. A single report, including an `UNSAFE` report reason, never creates global suppression and never mutates candidate safety attributes.

## RLS boundaries

Authenticated users can insert and select only their own reports. They cannot update review status, set `reviewed_at`, delete moderation history, read another user's report, or report a recommendation they do not own.

Authenticated users can read their personal suppression rows plus global rows. They can insert or delete only their own `SUPPRESSED` / `USER_BLOCK` row. They cannot create global rows, `REVIEW_REQUIRED` rows, moderator reasons, blocks for another user, or update/delete global moderation evidence. Explicit grants expose only the necessary operations; service-role/database administration remains the manual moderator path.

## Suppression snapshot and Result Controls

Suppression reads happen before Result Controls and are bounded to 50 deduplicated provider identities from the active candidate pool. The in-memory snapshot combines evidence with this precedence:

```text
SUPPRESSED > REVIEW_REQUIRED > NONE
```

Result Controls remains synchronous and receives the snapshot through its existing `CandidateSuppressionProvider`. Replacements reuse the session snapshot without a database read. A bounded Surprise diversity expansion loads coverage only for new identities before rebuilding the controlled pool.

Read failures produce `DEGRADED` or `UNAVAILABLE` snapshot health with unknown coverage diagnostics. Discovery may continue under the existing eligibility and structured-safety protections, but diagnostics do not claim moderation was successfully checked.

## Data minimisation and moderation limits

The new tables store only user/recommendation references, canonical provider identity, candidate kind, bounded states/reasons, bounded notes, and timestamps. They do not duplicate coordinates, address, description, imagery, opening hours, route evidence, Brave data, or provider payloads.

No title, description, report note, or web snippet is keyword-scanned. No AI moderation classifier is present.

A REPORT IS A SIGNAL.

A REPORT IS NOT A SAFETY VERDICT.

MODERATION CREATES STRUCTURED SUPPRESSION EVIDENCE.

RESULT CONTROLS ENFORCE THAT EVIDENCE.
