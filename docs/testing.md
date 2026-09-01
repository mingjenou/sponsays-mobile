# Testing

## Automated checks available now

```bash
npm run typecheck
npm run lint
npm test
```

The CI workflow runs the same commands after `npm ci`.

Rules-v2 tests additionally cover unsupported-query no results without constraint mutation, Adelaide framing, broad discovery, explicit live-music evidence, negative intent, fail-closed unknown mock fields, deterministic score weights, review-count confidence, bounded top-pool selection, truthful provider request semantics, reveal projection, unique rejected places and atomic enforcement of exactly three replacements.

## Milestone 1 manual acceptance

1. Run `npx expo start` and confirm a QR code appears.
2. Open the QR code in Expo Go on a physical iPhone or Android phone.
3. Confirm the splash and tagline appear.
4. Complete or skip onboarding.
5. Confirm Do shows the idea field, Filters button and **SPONSAY ME ✦**, with no behaviour selector.
6. Enter **Hike**, set Tonight / $$ / 2 people, apply, and request a recommendation.
7. Confirm the deciding state is followed by one mock-backed recommendation.
8. Tap **Not this one** and confirm the rejected place is not immediately repeated.
9. Continue rejecting and confirm the replacement limit leads to context-change guidance.
10. Tap **I’M IN**, open the action view, and test feedback.
11. Test the directions deep link. It intentionally opens the phone’s external maps app.
12. Visit all four tabs.
13. Stop Expo, restart it, scan again and confirm there is no fatal error.

Repeat the Do test with **Vegetarian Food** and confirm a relevant result. Enter **Live Music** and confirm the current fixtures return no result because none contains explicit live-music evidence. These are mock-metadata intent checks, not live provider searches.

Also enter an unsupported idea such as **Tattoo studio** and confirm SponSays asks for a broader idea rather than returning an unrelated place. Enter **Not outdoors** and confirm an outdoor-tagged place is not selected.

## Scope note

The checked-in Maestro flows describe the future development-build journey. Expo Go itself is not identified as `com.sponsays.preview`, so those flows are not part of this QR milestone’s acceptance gate.
