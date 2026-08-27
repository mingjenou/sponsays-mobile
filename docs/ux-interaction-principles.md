# UX interaction principles

SponSays keeps normal decisions low-friction: **more intelligence underneath; fewer decisions above**. Filters are optional precision, not a prerequisite for asking SponSays to decide.

## Filter customization

- **Preset → one tap.** Common When, Where, Available For, Budget and Who values remain compact controls. Presets do not create duplicate pills.
- **Custom → focused editor.** Only one custom editor expands at a time. When reuses the verified destination-timezone date/time wheel; Where reuses resolved Google destination identity; duration, party and relative budget use the shared bounded value wheel.
- **Custom value → removable pill.** A committed draft custom value appears directly below its owning category. Its accessible 44 px remove target clears only that value, without closing the sheet or resetting another category.
- **Date → no pill.** A future date remains compact selected text. Only its deliberately selected time is represented as the removable When pill; removing that time safely restores Now.
- **Draft → Apply.** Sheet edits remain isolated until Apply. Cancel discards the draft, while Apply commits the complete filter state and uses the existing discovery-session invalidation path.

Custom duration is an exact 15-minute value from 15 minutes through 12 hours. Custom party count is an exact value from 1 through 20 while retaining the existing solo/two/small-group/large-group compatibility bucket. Custom budget is relative provider price level only—Free through Very high. It does not infer or display a currency.

## Around Me physical-location authority

Around Me uses the native map location point and native my-location/recenter control only when the authoritative location source is `device`. Candidate selection, refresh state, provider health and map movement do not control that point.

The Adelaide demo, a destination, viewport centre and fallback coordinates never represent the physical user. There is no custom user marker, manual location polling loop or extra persistence for the live dot. Panning does not snap the camera back; the user may explicitly use the native recenter control.
