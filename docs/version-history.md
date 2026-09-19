# SponSays version history

This register maps founder-reviewable product versions to immutable Git evidence. `VERSION` contains the current human-readable label. A published version also has an annotated Git tag named `sponsays-mvp-v<major>.<minor>.<patch>`.

## Version rules

- Every build published for founder review receives a new version. Never reuse, move or delete a published version tag.
- Increment the patch number for a correction or UX/UI iteration, the minor number for a coherent new milestone, and the major number only for an explicitly approved foundational product change.
- Documentation-only evidence commits belong to the product version they describe and do not independently increment the version.
- Every handoff must state the version, implementation SHA, evidence/publication SHA and physical-acceptance state.
- A request to return to a prior version means start controlled work from that immutable tag or create a new forward revert commit. Never reset, rewrite or force-push shared history.
- Before changing the repository, verify the current label against `VERSION`, this register, the Git tag and the clean remote-equal branch SHA. Stop on any mismatch.

## Published versions

| Version | Immutable tag | Product implementation | Evidence baseline | Founder acceptance | Summary |
| --- | --- | --- | --- | --- | --- |
| `MVP-1.0.0` | `sponsays-mvp-v1.0.0` | `d83c7e9045254d552522bdddc7c97446024a2ebc` | `e8a0b9efa7cbaebca95146c9b1b282a86c773dc7` | Physical iPhone **NOT TESTED** | First numbered map-reference Explore build: fixed cream header, map-edge search, live selectable pins, over-map filters and coral SponSays action. |
| `MVP-1.1.0` | `sponsays-mvp-v1.1.0` | `43fda6ee3675ca741785e5b17e312b1cd101cd16` | `43fda6ee3675ca741785e5b17e312b1cd101cd16` | Physical iPhone **NOT TESTED** | Picks becomes a read-only list of chosen activities; the recommendation engine is hidden from tabs; moved maps expose a centered explicit area-refresh action. |
| `MVP-1.1.1` | `sponsays-mvp-v1.1.1` | `c39312a85b0bfb9c1bf965bcf038e723acd62f0c` | `c39312a85b0bfb9c1bf965bcf038e723acd62f0c` | Physical iPhone **NOT TESTED** | Coral primary actions use white text, indicators and icons on an accessible darker action-coral fill; product behavior is unchanged. |
| `MVP-1.1.2` | `sponsays-mvp-v1.1.2` | `fb7fe204a78fd30c82eef1fb9183fdfa0d8f81f7` | `fb7fe204a78fd30c82eef1fb9183fdfa0d8f81f7` | Physical iPhone **NOT TESTED** | Explore SponSays enters deciding immediately and reveals one governed result with I’M IN and Not this one, without a second action tap. |
| `MVP-1.1.3` | `sponsays-mvp-v1.1.3` | `3680ea13fd3ec435d58c5cf4fd42fc24116479fa` | `3680ea13fd3ec435d58c5cf4fd42fc24116479fa` | Physical iPhone **NOT TESTED** | Restores the exact reference coral #FF6B57 with white primary-action content and removes the unrequested darker substitute. |
| `MVP-1.1.4` | `sponsays-mvp-v1.1.4` | `58ac3876d25dcd6b1ffe8b9ac1e3f52a1ae9a4e2` | `58ac3876d25dcd6b1ffe8b9ac1e3f52a1ae9a4e2` | Physical iPhone **NOT TESTED** | Simplifies the platform-native Explore basemap to match the warm, quiet reference while leaving the working blue/coral pin layer unchanged. |
| `MVP-1.1.5` | `sponsays-mvp-v1.1.5` | `6c2c75def228d0ec9498ff830843927bcc2df254` | `6c2c75def228d0ec9498ff830843927bcc2df254` | Physical iPhone **NOT TESTED** | Holds the calm loading surface until device location resolves, then mounts Explore directly at the current-location viewport instead of exposing a zoomed-out Earth. Pins remain byte-identical. |
| `MVP-1.1.6` | `sponsays-mvp-v1.1.6` | `5a1e2e239bf7308960fda82c4d3cc02524002a53` | `5a1e2e239bf7308960fda82c4d3cc02524002a53` | Physical iPhone **NOT TESTED** | Makes every solid blue, coral and charcoal button use white labels and loading content without changing the approved fills or pale supporting controls. |
| `MVP-1.1.7` | `sponsays-mvp-v1.1.7` | `0fc73c7d3399a986edfd586ffac6c73a024ba181` | `0fc73c7d3399a986edfd586ffac6c73a024ba181` | Physical iPhone **NOT TESTED** | Aligns the one-result reveal with the reference: View Experience is primary and Show me another is secondary, with existing action and replacement behavior preserved. |
| `MVP-1.1.8` | `sponsays-mvp-v1.1.8` | `8e5e004929f31a999f19b85e9be6ca2cde252a1d` | `8e5e004929f31a999f19b85e9be6ca2cde252a1d` | Physical iPhone **NOT TESTED** | Keeps selected pins at their native size, changes only blue to coral, and recenters the selected pin at the current zoom above its preview. |
| `MVP-1.1.9` | `sponsays-mvp-v1.1.9` | `69652137afec9490ffb93aabd03998603a790d2e` | `69652137afec9490ffb93aabd03998603a790d2e` | Physical iPhone **NOT TESTED** | Gives Picks the sparkle tab and empty-state icon and removes its redundant instructional sentence while retaining the title and Explore action. |
| `MVP-1.1.10` | `sponsays-mvp-v1.1.10` | `95d40b5b69ca73004ecf4fd035c9e2742388abae` | `95d40b5b69ca73004ecf4fd035c9e2742388abae` | Physical iPhone **NOT TESTED** | Makes the current-location control frame an approximately 3 km radius while preserving startup zoom, selected-pin centering, manual map movement and live provider boundaries. |
| `MVP-1.1.11` | `sponsays-mvp-v1.1.11` | `ba40106d086f3e25bec96c8b433fde3c991caffb` | `ba40106d086f3e25bec96c8b433fde3c991caffb` | Physical iPhone **NOT TESTED** | Replaces Custom Budget's relative labels with a $10–$200 wheel in $10 steps and makes Budget selection use the same visible blue state as other filters. |
| `MVP-1.1.12` | `sponsays-mvp-v1.1.12` | `b8557ec9946c821706167d48057eefbb3ba7c207` | `b8557ec9946c821706167d48057eefbb3ba7c207` | Physical iPhone **NOT TESTED** | Reveals the one SponSays result in a dismissible window over the preserved, blurred Explore map; closing returns to the unchanged map state. |
| `MVP-1.1.13` | `sponsays-mvp-v1.1.13` | `d566f33d7810a61b033f583a755e2eedc78a074e` | `d566f33d7810a61b033f583a755e2eedc78a074e` | Physical iPhone **NOT TESTED** | Keeps selected map pins static by disabling MapKit's modern selected-marker growth while preserving blue-to-coral colour change and current-zoom centering. |
| `MVP-1.1.14` | `sponsays-mvp-v1.1.14` | `5f4c4021031627326c3bef9e843c1d2dcd0b42b4` | `5f4c4021031627326c3bef9e843c1d2dcd0b42b4` | Physical iPhone **NOT TESTED** | Reacquires device location, reloads eligible live supply and frames the result at an approximately 2 km radius while preserving startup, manual-map, selected-pin and provider behavior. |
| `MVP-1.1.15` | `sponsays-mvp-v1.1.15` | `1c279fdf37e043e038cdac0b9c49f3b818952881` | `1c279fdf37e043e038cdac0b9c49f3b818952881` | Physical iPhone **NOT TESTED** | Restores the prior modern native pin artwork and immediately clears iPhone's native annotation selection while preserving SponSays colour selection, centering and preview behavior. |
| `MVP-1.2.0` | `sponsays-mvp-v1.2.0` | `1579a92019b820c5e7f814368fc9a80970ab442c` | `1579a92019b820c5e7f814368fc9a80970ab442c` | Physical iPhone **NOT TESTED** | Adds an Age filter after Who with Any as the default, age-aware live intent and conservative provider-evidence eligibility for Kids, Teens and Adults. |
| `MVP-1.2.1` | `sponsays-mvp-v1.2.1` | `929541877275c24eb331bd2bdcb4c2927cbfbd8f` | `929541877275c24eb331bd2bdcb4c2927cbfbd8f` | Physical iPhone **NOT TESTED** | Places each neutral default first: Flexible for Available For and Budget, and Any for Who and Age. |

The immutable tag resolves the complete version record, including this file. The implementation and evidence columns retain the exact product and validation commits that preceded the version-label publication.
