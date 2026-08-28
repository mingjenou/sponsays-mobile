# SponSays multi-agent operating rules

## Delegation

The parent agent owns requirements, authority, sequencing, decisions and the final response. It may delegate bounded evidence gathering to project agents under `.codex/agents`.

Use the smallest relevant team. For a bounded mobile UI review, start with
`repo_mapper`, `mobile_ux_reviewer`, and `qa_validation_reviewer`; add
`product_architecture_reviewer` only when an authority or architecture boundary
is genuinely in dispute.

| Need | Agent |
|---|---|
| Trace current code and tests | `repo_mapper` |
| Product and architecture gate | `product_architecture_reviewer` |
| Expo/React Native UX and accessibility | `mobile_ux_reviewer` |
| Discovery, eligibility and recommendation policy | `discovery_reviewer` |
| Supabase, persistence, privacy and security | `supabase_security_reviewer` |
| Test coverage and physical validation | `qa_validation_reviewer` |
| One approved implementation | `scoped_implementer` |
| Final independent gate | `release_gatekeeper` |

Read-only agents may run in parallel when their scopes do not depend on one another. Only one `scoped_implementer` may own repository writes on a branch. Never ask multiple agents to edit overlapping production paths.

## Required task envelope

Every delegated task must state:

- objective and non-objectives;
- current branch and exact baseline SHA when code state matters;
- read-only or write authority;
- allowed and prohibited paths/actions;
- repository documents to read;
- acceptance criteria and validation commands;
- evidence and final status expected;
- gate type: architecture, implementation, release, or live-system;
- whether the parent must wait for all agents before deciding.

## Handoff contract

Every agent returns:

1. scope actually inspected or changed;
2. evidence with file/symbol/test references;
3. findings ordered by severity;
4. assumptions and unavailable evidence;
5. tests or checks run and exact results;
6. remaining risk;
7. one recommended next action;
8. explicit confirmation that prohibited actions did not occur.

The parent must reconcile contradictions rather than forwarding raw subagent
output. It must refresh and compare the remote baseline again after a long
review and immediately before any write or commit. No subagent may authorize
its own scope expansion, deployment, migration, merge or release.
