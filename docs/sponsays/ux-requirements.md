# SponSays UX requirements

Status: canonical migration summary, prepared 2026-08-28.

## Experience principle

**More intelligence underneath. Fewer decisions above.** SponSays should feel calm, warm, clear, and confident. It should help the user act, not maximise browsing or screen time.

## Visual direction

Option 1A is the selected interface direction.

| Token | Value | Purpose |
| --- | --- | --- |
| Location Blue | `#5BA7FF` | Brand, navigation, location, normal pins |
| Warm Cream | `#FFF6E6` | Supporting surface |
| Ink | `#1F1F23` | Primary text |
| Action Coral | `#FF6B57` | Primary action moments and selected pin |
| Mist | `#E6E9EE` | Neutral borders and controls |

- Use the shared Inter typography and compact 30/27/20 px heading hierarchy.
- Preserve 54 px primary controls unless accessibility evidence requires a change.
- Use shared theme tokens; do not scatter hard-coded design values through screens.
- The temporary `BrandMark` remains the blue location-star with coral accent until an approved production vector exists.

## Do screen

- Keep the screen minimal and decision-first.
- Show a compact idea field, optional filter entry, and dominant coral **SponSays** action.
- Do not add a user-facing behaviour or spontaneity selector.
- Do not make the Do screen map-first.
- The user can request a recommendation with minimal or no optional filter changes.
- A short deciding state may build anticipation, but it must not simulate unsupported intelligence or create unnecessary delay.

## Filters

- Common presets are one tap.
- Only one custom editor expands at a time.
- Draft edits remain isolated until Apply.
- Cancel discards the draft.
- Apply commits the complete filter state once and invalidates the existing discovery session safely.
- Category-owned custom values appear as removable pills with accessible 44 px targets.
- Future date remains compact text; an explicitly selected time may be a removable When pill.
- Removing custom time safely restores Now.
- Duration supports exact 15-minute increments from 15 minutes to 12 hours.
- Party supports exact values from 1 to 20 while mapping to compatibility buckets.
- Budget is semantic/relative (Free through Very high), not an invented currency amount.
- Hidden or unmounted destination editors must not continue visible loading, apply stale results, or allow duplicate Apply actions.

## Recommendation reveal and card

- Present one recommendation at a time.
- Never display a numeric match score.
- Show factual hierarchy: activity/place, why it fits, time/availability context, source attribution, and useful action information.
- Do not claim unsupported live performance, availability, pricing, travel duration, or opening certainty.
- **I'M IN** is visually primary.
- **Not this one** is secondary and bounded.
- Read More and Show Location have distinct purposes.
- Show Location uses the recommendation's verified coordinates; it must not pass raw search or user coordinates as the destination.
- If replacements are exhausted or no result is safe, show calm context-change guidance such as Adjust Search.

## Around Me

- Use native map pins and a separate native device-location point.
- Normal SponSays pins use blue; selected pins use coral.
- Never implement a custom fake user marker.
- The live point appears only for authoritative foreground device location.
- Panning or zooming does not hide the live point or continuously recenter the camera.
- The native recenter control may be used explicitly.
- Recommendation selection, refresh, and provider health do not control the live dot.
- Stable old pins may remain visible during a recoverable refresh failure.
- Pin presentation must avoid clipping and remain selectable through repeated interactions.

## Error, loading, and degraded states

- Do not leave the app indefinitely loading.
- Do not erase useful stable state solely because a refresh failed.
- Distinguish provider failure, permission denial, no eligible candidates, and demo fallback.
- Label Adelaide demo/fallback explicitly; never call it the user's current location.
- Database persistence failure must not block the primary action journey.
- Avoid raw provider IDs, coordinates, stack traces, or technical error messages in consumer UI.

## Accessibility

- Maintain meaningful accessibility labels for controls, pins, images, and actions.
- Preserve sufficient contrast and accessible touch targets.
- Do not rely on colour alone for state.
- Dynamic or translated text must not be clipped by rigid layouts.
- Motion and deciding states should respect platform accessibility settings when implemented.

## Historical visual evidence

Recovered screenshots under `migration-evidence/chat-attachments/sponsays-build/screenshots/` document:

- no-result and Adjust Search state;
- time-specific event result;
- Melbourne destination context;
- filter modal and current-location selection;
- an unsuitable supermarket result that should be excluded;
- Around Me live dot, selected pin, and failure retention;
- gallery recommendation presentation;
- an incorrect raw-coordinate map handoff.

These screenshots are test evidence and problem records, not automatically approved final designs.
