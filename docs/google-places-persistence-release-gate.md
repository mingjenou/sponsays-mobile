# Google Places persistence release gate

Status: **GOOGLE PLACES PERSISTENCE COMPLIANCE REVIEW REQUIRED BEFORE PRIVATE BETA**.

This document is an inventory and release gate, not a policy conclusion. Google Maps Platform terms and Places API storage rules must be reviewed by the product owner before private beta. Task 4C.2A adds no database migration and no new persisted Google media fields.

## Current durable persistence surface

Authenticated Supabase writes can contain normalized Google-sourced content in the following tables:

| Table | Potential Google-sourced fields | SponSays/user-owned state in the same row |
| --- | --- | --- |
| `recommendation_sessions` | Search latitude/longitude, search location label and timezone | User ID, requested time, budget, duration, radius and session timestamps |
| `recommendations` | Place ID in `external_place_id`, provider/source, place name, category, coordinates, distance, duration, price, source URL/name/type | SponSays score/reason/rank and user acceptance/rejection state |
| `planned_experiences` | Place ID, provider, place name, description, source URL/name/type, address, coordinates, category and provider event timing | User plan time/status, calendar/reminder identifiers and completion state |
| `favourites` | Place ID and place name | User favourite ownership and timestamp |

`recommendation_feedback` references a SponSays recommendation UUID and stores user-owned feedback; it does not directly add Places content. Profiles and preferences do not store Places results.

The app also keeps short-lived recommendation/provider objects in process memory and demo plans in device-local storage. Those paths must be included in the beta compliance review where they can contain normalized provider content.

## Prohibited media persistence in this milestone

Do not durably persist:

- Google photo resource names;
- resolved Google photo URLs;
- Google photo author attribution records;
- raw Places API payloads.

Photo resource names and resolved media URLs remain live, ephemeral provider metadata. The authenticated photo resolver returns a live URL for display and does not add a database write.

## Required beta architecture review

Before private beta, review every field above against the then-current Google Maps Platform terms and document an approved retention/rehydration design. The likely target is to durably retain permitted provider identity (notably Place ID) plus SponSays/user-owned state, then rehydrate live Google Places content when it is displayed or otherwise required.

Release is blocked until that compliance review explicitly resolves existing persisted names, coordinates, descriptions, source links and other provider-derived fields. A future schema or data-retention change must be handled as a separately reviewed migration; Task 4C.2A does not attempt one.
