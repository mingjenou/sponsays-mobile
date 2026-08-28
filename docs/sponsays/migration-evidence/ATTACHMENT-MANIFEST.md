# SponSays migration attachment manifest

Generated: 2026-08-28 (Australia/Adelaide)

This manifest originated in the external preservation staging area and was
copied into the repository on the dedicated migration-documentation branch.
Nothing in `migration-evidence/` is authoritative implementation state.
Verified Git history and the canonical migration documents remain authoritative.

## Imported ChatGPT conversation references

| Conversation | ID | Transcript access | Attachment result |
| --- | --- | --- | --- |
| SponSays Explore | `6a771aa4-6ec0-83ec-b3d4-abaff2685084` | Referenced and readable | No uploaded files exposed; generated guide/playbook artifacts require separate recovery if still downloadable |
| Whats On | `6a73db3e-5f78-83ec-87d8-924637d8eb64` | Referenced and readable | No uploaded files exposed |
| SponSays Build - Active | `6a90e912-ae44-83ec-a691-bc6520612b4d` | Referenced and readable | One handoff text file recovered |
| SponSays Build | `6a86fee6-3700-83ec-befc-4ae40bf6908b` | Referenced and readable | Two markdown specifications and eight screenshots recovered |
| SponSays BuildReview/CompetitorWatch | `6a88e2c3-cd18-83ec-a652-750c9e6cb0b1` | Referenced and readable | No uploaded files exposed |
| SponSays Explanation Update | `6a885e79-40e0-83ec-867d-0ba3f55f798d` | Referenced and readable | No uploaded files exposed |
| Branch - SponSays Build | `6a9076b0-b4d4-83ec-83ed-94e575b962af` | Referenced and readable | Same ten Build attachments; treated as duplicate references |
| Branch - SponSays Build | `6a906de5-c180-83ec-8fe7-9e962e4d6a8f` | Cached preview only; full thread could not be reopened | Attachment state unverified |
| Apps for Local Activities | `6a7012d2-5474-83ec-9556-11301f0dd5a7` | Referenced and readable | No uploaded files exposed |
| SponSays Research | `6a771a52-2d74-83ec-8f04-3eb7aa6dc015` | Referenced and readable | No uploaded files exposed |
| Adelaide Events Now | `6a8aca3f-e7d4-83ec-b754-c22e83d94fce` | Referenced and readable | No uploaded files exposed |

The earlier inventory also identified `Export Memory Data` and `Business
Qualities Assessment` as contextual SponSays conversations. They were not part
of the conversation-reference batch that initiated this recovery step.

## Recovered ChatGPT attachments

### SponSays Build - Active

- `chat-attachments/sponsays-build-active/active-build-handoff.txt`
  - SHA-256: `e5023ad6cd804910619e4f9ceb6c0cf50449052e5ff44c070a0c04f95ed98416`
  - Active-build startup and repository handoff specification.

### SponSays Build specifications

- `chat-attachments/sponsays-build/specifications/missing-live-discovery-intelligence.md`
  - SHA-256: `47da05bb77b9602fc0e4545bc31a48b07f6e91d686fcc91619e253ab4fb39db8`
  - Search planning, temporal/geographic resolution, live web search and evidence-aware ranking requirements.
- `chat-attachments/sponsays-build/specifications/multi-source-discovery-requirements.md`
  - SHA-256: `e790ab17e8b665b2012f8bb73c89f63548e01d01bd476496a12aac29ae910276`
  - Multi-source ingestion and ActivityCandidate requirements.

These documents are historical specifications. They must be reconciled against
the implemented Search Intelligence, discovery and ActivityCandidate contracts
before any content is promoted into canonical repository documentation.

### SponSays Build screenshots

| File | SHA-256 | Evidence represented |
| --- | --- | --- |
| `IMG_9331.png` | `c4d73cf991cc67a1daabf324bda869abf8597af497670cfc5511dd7e5779c215` | No-result state and Adjust Search action |
| `IMG_9330.png` | `7b8008f81bbfcffaa89df98c640f833a66bec30970984f1e93d3cf736d17e2db` | Time-specific event recommendation card |
| `IMG_9329.png` | `7fa53e8555adb09735e0dbe6653a917d81f62e62f4da799b9e73a0bb979f71cb` | Melbourne destination context on the Do screen |
| `IMG_9321.png` | `20f44c2c806d3ccc916fa87faed50ac000dbab8f7d0371f1234f56c8ea09a612` | Filter modal and current-location selection |
| `IMG_9325.png` | `940b13d45650c215c2ad400db88c8eea66944486e8b849e88e6ad85e07976c35` | Poor supermarket recommendation example |
| `IMG_9328.jpeg` | `a123954072e63fd6640bcc6994ddce40dd2a18670320c0059c41724117fce00c` | Around Me live-location dot, selected pin and provider failure retention |
| `IMG_9326.png` | `9bf0d9802e435bc189c3d0ed4472438f380817d1e1ac637e0a1dfdf6e4493685` | Art-gallery recommendation example |
| `IMG_9320.png` | `4c04c9784f591273dfe1455a3756bc7b5828064df49425604df04b505517650a` | Incorrect raw-coordinate map handoff example |

## Recovered Codex task specifications

`codex-task-specifications.tar.gz` contains 71 hash-verified text attachments
plus their original checksum file:

- 68 Task 1-4G and repository/reconciliation specifications from `SponSays Task Build`;
- two archived master build prompts;
- the conversation-migration execution plan supplied during this Migration Control task.

`codex-task-specifications.SHA256SUMS.txt` records one checksum for each of the
71 source files. Source-to-staging verification found zero hash mismatches. The
archive SHA-256 at repository import was:

`a0b17e7634731d35c6f01a4a7abbf3cdb5c5c6b4aad4ea887042ed02fd5c1a67`

## Security review

The recovered text files were scanned for common OpenAI, Google, JSON Web Token
and long credential-assignment patterns. No credential values matched. Secret
names and warnings are retained where they form part of the requirements.

## Outstanding recovery work

1. Reopen or reattach conversation `6a906de5-c180-83ec-8fe7-9e962e4d6a8f`
   so its full transcript and attachment metadata can be verified.
2. Recover the generated SponSays Create & Launch Guide, Master Founder
   Playbook, graphs and generated UX images if they remain downloadable. The
   Explore transcript exposes only `chatgpt-content-reference` indexes, not
   downloadable paths. No matching DOCX or PDF was found in the user's
   Downloads, Desktop or Documents folders during this recovery pass.
3. Decide whether the two contextual conversations should be formally linked:
   `Export Memory Data` and `Business Qualities Assessment`.
4. Completed: selected evidence was moved to `codex/chat-migration-pack`, based
   on the reviewed reconciliation SHA, without modifying the correction branch.
