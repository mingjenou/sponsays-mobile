# Product rules

## Product promise

SponSays makes a decision instead of asking users to browse. The default flow is context → decision → action.

## Non-negotiable UX

- Present one primary recommendation.
- Keep the **SponSays** decision CTA visually dominant.
- Treat spontaneity as the product behaviour, not a level the user configures.
- Use search intent and compact session filters to shape one recommendation without creating a result list.
- Use a short deciding moment before revealing the result.
- Offer **View Experience** as the primary recommendation-reveal action and **Show me another** as the bounded replacement action.
- Limit easy replacements; after repeated rejection, ask for a context change.
- Around Me supports the decision engine and must not become the dominant browsing surface.
- Memories remain private and lightweight in the MVP.

## Brand

Use the founder-selected Option 1 palette implemented in `src/theme/`: Location Blue `#5BA7FF`, Warm Cream `#FFF6E6`, Ink `#1F1F23`, Action Coral `#FF6B57`, and Mist `#E6E9EE`. The temporary brand mark is a blue location shape with an Ink spark and coral accent so its foreground meets accessible contrast. Colour carries meaning, so do not make every element colourful. The supplied map-first reference now governs the Explore home hierarchy: live map, compact search/filter controls, selected-pin emphasis and the coral SponSays action. It does not authorize numeric match scores or multi-result recommendation browsing.

The map is contextual, not a browsing surface: users still press **SponSays** and receive one recommendation.

Selected map pins keep the same native size and geometry, change only from blue to coral, and recenter at the current zoom so the sourced preview remains below the pin.

## Exclusions

No social network, bookings, ads dashboard, points economy, turn-by-turn navigation, broad travel planner or generic marketplace in the initial MVP.
