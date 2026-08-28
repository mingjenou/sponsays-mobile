# SponSays migration gap register

## G-001 — Historical master-guide files unavailable

`SponSays Explore` and `SponSays Research` report that downloadable Word/PDF master guides were generated, including a 52-page founder playbook. The current thread records contain no retrievable attachments for those outputs.

Treatment: reconstruct canonical content from the conversations and repository. Do not claim the original files were migrated.

## G-002 — Chat index visibility is bounded

The Codex active-thread index returned the 50 most recent non-pinned threads plus all pinned threads. The archived index returned all currently available archived Codex tasks. An older unpinned ChatGPT conversation that is absent from those indexes cannot be discovered automatically here.

Treatment: this migration covers every explicitly visible SponSays conversation. Any later surfaced conversation is added to the inventory and reconciled, not blindly appended.

## G-003 — Time-sensitive research

Historical chats include grants, investor terms, provider APIs, platform rankings, competitor features, funding targets, fees, product pricing and live deployment claims.

Treatment: preserve the topic and rationale, but refresh sources immediately before external or financial use.

## G-004 — Repository currently has an active write owner

`SponSays Task Build - Gate 2 Remediation` is actively modifying `codex/gate-2-ux-remediation`. The working tree contains changes owned by that task.

Treatment: do not copy migration files, edit `AGENTS.md`, create `.codex/agents`, switch branches or run write-capable repository commands until that owner finishes and the branch is reverified clean.

## G-005 — Existing `AGENTS.md` must be evolved, not replaced

The repository already has a detailed `AGENTS.md` containing product, architecture, security and Git governance rules.

Treatment: Stage 3 will produce the smallest compatible update and add project-specific agent files under `.codex/agents`. It must preserve current repository authority and scope boundaries.

## G-006 — Live system checkpoint is not yet refreshed

Historical review claims about active Supabase functions, migrations and security warnings are not current evidence. Source-controlled functions and migrations do not prove deployment state.

Treatment: Stage 2 will separately verify remote Git, GitHub PR/CI state and connected Supabase state. No deployment or migration is authorised by verification.

## G-007 — Pilot feature overlap

The requested pilot candidate, Around Me location/UX, overlaps the active Gate 2 remediation and existing location implementation.

Treatment: after the active task finishes, the pilot should be selected from an isolated, unowned gap. Prefer a read-only review first; only implement Around Me work if current code and tests show a specific remaining requirement.
