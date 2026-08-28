# Repository governance

This document describes the desired technical governance state. It is not a legal document and does not transfer ownership or create a company.

## Desired future state

- Keep the source repository private and proprietary.
- Move it to a SponSays-owned GitHub organisation when corporate structure and account ownership are ready.
- Protect `main`; require pull requests, review and passing quality checks.
- Do not merge without review or bypass branch protections for convenience.
- Never commit production secrets, provider keys, passwords, private signing material or service-role credentials.
- Record deployment provenance: reviewed commit SHA, environment, actor/service account and release result.
- Use organisation-controlled service accounts and recovery methods for GitHub, Expo, Supabase and providers.
- Require third-party contributor IP assignment or licensing review as a future business/legal gate before accepting proprietary work.

## Pull-request quality gate

At minimum, changes should pass tests, TypeScript, lint, Expo Doctor where relevant and whitespace validation. Edge changes should pass Deno checks and receive explicit deployment review. Database changes require migration/RLS/grant review and live history alignment; migrations are never applied merely because a feature branch exists.

## Configuration and access

Public client configuration is distinct from server secrets. Provider keys and elevated Supabase credentials remain in controlled server/deployment environments. Platform policy belongs in reviewed proprietary source or future server configuration, not public client environment variables.

Access should follow least privilege, use named roles or service accounts where the platform supports them, and be removable during staff/vendor changes. Personal filesystem paths, personal email IDs and personal cloud project identifiers must not become production-domain configuration.

## Transfer readiness

A future ownership transfer should include repository administration, branch rules, CI variables, release signing, Expo project access, Supabase organisation/project access, provider accounts, domains, observability, backups and recovery procedures. Secret values should be rotated or reissued—not copied into source or this register.

No repository transfer, GitHub organisation creation or visibility change is performed by Task 4F.1C.3.
