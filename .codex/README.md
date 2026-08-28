# SponSays Codex configuration

This trusted-project layer keeps normal Codex work inside the repository and asks
for approval when an action requires broader authority. User-selected runtime
permissions may be stricter and always remain authoritative.

The project defines three optional read-only specialists:

- `sponsays_explorer` maps relevant repository paths and evidence;
- `sponsays_reviewer` reviews implementation risk and missing validation;
- `sponsays_release_auditor` reconciles Git, CI, Supabase, deployment, and release
  evidence.

The primary task remains the only repository write owner. Custom agents may be
used for bounded independent review when helpful; they must not be used to create
parallel write tasks.

`AGENTS.md` contains the durable product, engineering, review, approval, and
release rules. The project configuration intentionally does not select a model,
provider, credential, telemetry destination, MCP server, or secret.
