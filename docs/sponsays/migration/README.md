# SponSays conversation migration

Migration date: 2026-08-28

This directory is the staging area for moving SponSays knowledge from ChatGPT conversations into durable, reviewable project documentation.

The migration is intentionally not a verbatim transcript archive. It separates four kinds of information:

1. current engineering truth, which must be verified from Git and the live systems;
2. approved founder and product decisions;
3. research, hypotheses and commercial planning;
4. historical or superseded implementation instructions.

Read in this order:

1. `chat-inventory.md` — every discovered SponSays or adjacent source and its migration status;
2. `canonical-brief.md` — the concise product, architecture and operating model;
3. `decision-register.md` — decisions, status and authority;
4. `gap-register.md` — missing files, unverified claims and follow-up work.

## Authority rule

For implementation state, current remote Git and current live-system evidence outrank every conversation. Historical chats can preserve intent and rationale, but they cannot override the repository.

The current repository authority order is:

1. current remote Git;
2. current verified branch HEAD;
3. repository `AGENTS.md`;
4. `docs/build-state.md`;
5. `docs/task-ledger.md`;
6. `docs/chat-handoff.md`;
7. task-specific repository documents;
8. this migration pack and historical chats.

## Migration status

The source inventory and canonical synthesis are complete for all SponSays conversations visible through the Codex thread index on 2026-08-28. A gap is recorded where a chat claimed to create a file but the file is no longer attached or retrievable.

Repository adoption is deliberately pending. The repository currently has an active sole write owner on `codex/gate-2-ux-remediation`, so these staged documents must not be copied into it until that task finishes and a new clean baseline is approved.
