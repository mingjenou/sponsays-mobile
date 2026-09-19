# Testing

## Automated checks available now

```bash
npx --yes npm@10.9.3 ci
npm run typecheck -- --pretty false
npm run lint
npx --no-install tsx --test
npx expo-doctor@latest
npx expo config --type public
npx expo export --platform ios --output-dir .expo/mvp-smoke-ios
npx expo export --platform android --output-dir .expo/mvp-smoke-android
npm audit --omit=dev
git diff --check
```

Quality CI pins Node 22 and npm 10.9.3, then gates test, typecheck and lint. Audit output is disclosure only; do not run `npm audit fix`. Smoke output is temporary and only `.expo/mvp-smoke-ios` and `.expo/mvp-smoke-android` may be removed after validation.

## SDK 57 authenticated live founder-journey acceptance

Acceptance belongs to one exact committed SHA. Historical PR #13/SDK 54 results do not transfer, and an emulator does not satisfy physical Android acceptance. If the candidate is uncommitted, the steps may guide an exploratory check but cannot close either physical gate.

1. Confirm the checkout is the clean, remote-equal `codex/mvp-controlled-rebuild` SHA, then run `npx expo start --clear` and confirm a QR code appears.
2. Open the QR code in Expo Go on a physical iPhone or Android phone.
3. Confirm the splash and tagline appear.
4. Confirm there is no demo or continue-without-account action. Sign in with a founder-controlled test account, or create and confirm one, and verify Explore opens directly.
5. Confirm the live map fills the home surface beneath the compact Explore header, search field and Filters action. The coral **SponSays** CTA must remain above the tabs.
6. Confirm map PLACE/ACTIVITY pins represent confirmed-open candidates and current/near-now events only. Confirm the modern native pin artwork matches the pre-`MVP-1.1.13` appearance. Tap a blue pin and confirm it has no enlargement, bounce or wiggle, stays the same size, becomes coral, and moves to the map centre at the same zoom while the sourced preview opens below it. Confirm this programmatic movement does not create a new **Refresh this area** prompt; dismiss the preview and confirm normal pin state returns.
7. Enter **Hike** in the map search field and open Filters. Confirm Available For begins with selected **Flexible**, Budget begins with selected **Flexible**, Who begins with selected **Any**, and Age appears immediately after Who with **Any**, **0–12**, **13–17** and **18+** in that order and Any selected. Use the paired vertical wheels to choose a future local date/time, then choose Custom Budget and confirm its three-row wheel runs from `$10` to `$200` in $10 increments. Select `$80`, confirm the Custom chip has the same blue selected treatment as other filters and the pill reads **Up to $80**, choose 2 people, choose **0–12**, and confirm current/city location selection. Tap the coral **SponSays** action inside the sheet.
8. Confirm the deciding state is followed by exactly one sourced live recommendation in a cream window over the visibly blurred Explore map, with no numeric match score; the decision screen must not be directly selectable as a tab. Tap **×** and confirm the prior map viewport, query, filters, pins and selection are unchanged, then run SponSays again.
9. Tap **Show me another** and confirm the rejected place is not immediately repeated.
10. Continue rejecting and confirm up to eight replacements are distinct; if the pool runs out earlier, confirm the app shows calm context-change guidance.
11. Tap **View Experience**, confirm **YOU’RE GOING.**, then open the planned-detail view.
12. Confirm **GET DIRECTIONS**, use **MARK AS DONE**, submit feedback and see the thank-you state. The directions action intentionally opens the phone’s external maps app.
13. Visit Explore, Picks, Saved and Me. Confirm Picks uses the sparkle tab icon and is a list of chosen upcoming activities with no search field or filters. With no Picks, confirm the empty state has no “Choose I’M IN” or replacement instructional sentence. Restart Expo and confirm the authenticated session and chosen activity restore without a fatal error.
14. Confirm every solid coral, blue or charcoal button uses white text and white inline/loading content. Pale tinted selection chips and white/cream or outline-only controls should retain their darker semantic text.

Repeat the Explore-to-recommendation test with **Vegetarian Food** and **Live Music**.

The checked-in Maestro flows are authenticated live-flow descriptions, not credential-free demo flows. Supply founder-controlled test credentials at invocation time as `SPONSAYS_TEST_EMAIL` and `SPONSAYS_TEST_PASSWORD`; never commit them. Passing either flow does not replace physical-device acceptance.

## Live provider and Around Me acceptance

Complete [Google Places setup](google-places-setup.md), sign in, and then:

1. Confirm successful sign-in opens Explore directly, with no onboarding selection screen. During the initial location fix, confirm the calm loading surface remains visible and no zoomed-out Earth or `(0,0)` map appears; the first rendered map view must already be centered on the phone's current location at an approximately 1 km radius.
2. Search **Hike** from Explore and verify one real hiking/trail/nature recommendation on the decision screen. Reject it and verify a different relevant provider ID where the pool allows.
3. Search **Vegetarian Food**, then repeat with a future local date/time / $$ / 2 people. Confirm the exact datetime reaches the request pipeline without unsupported future-opening guarantee copy.
   - In Filters, confirm the paired date/time wheel is always visible with exactly three rows, the selected date/time stays on the centre row, and the full-width selected-location card can switch between Current location and a resolved city.
4. Search **Live Music** and verify a relevant venue. The app must not claim a live performance is happening at that moment.
5. On a real recommendation, tap **View Experience**, confirm **YOU’RE GOING.**, and open directions to the real coordinates.
6. While signed in, test Save for Later, feedback and Memories.
7. Deny foreground location once and confirm the app explains that permission is off, offers retry and never substitutes Adelaide or claims a current location.
8. Restore permission and retry. Confirm real base-map tiles render (MapKit on iPhone, Google Maps on Android), the map reaches the device area, shows `CURRENT LOCATION`, retains the device marker through pin selection and map movement, and loads live pins or an honest empty/provider error.
   - Select multiple live pins. Confirm each selected pin changes only from blue to coral, recentres at the current zoom and remains visibly above the compact description card with a clear gap; the previously selected pin must return to blue.
   - Pan or zoom away, move the phone if practical, then tap the current-location control. Confirm Explore reacquires the device position, reloads the live pins and returns to the same approximately 1 km radius used at startup; it must not retain the wider prior view.
   - With blank Explore input and the same current location/time, confirm at least one visible opportunity can participate in repeated one-at-a-time recommendations when it passes the shared hard filters. The decision route must never expose a multi-result list or numeric match score.
   - Move the map materially and confirm a centered **Refresh this area** button appears below search. Confirm no new area request starts until it is tapped.
9. Move the map materially and refresh. Confirm map interaction does not bypass the one-recommendation engine and a recoverable provider failure retains existing pins.
10. Sign out and confirm protected tabs and stack routes return to Welcome rather than exposing cached account data or a demo.

Development logs identify provider health and source identity without exposing secrets. Normal consumer UI does not display raw IDs. Automated tests use fixtures and never call Google.

## Scope note

The two checked-in Maestro flows describe the actual **configured sign-in → SponSays → one result → Show me another or View Experience → YOU’RE GOING. action → Planned → GET DIRECTIONS → MARK AS DONE → feedback** journey for the `com.sponsays.preview` development-build identifier. Passing Maestro or a simulator remains automated evidence, not physical iPhone or Android evidence.
