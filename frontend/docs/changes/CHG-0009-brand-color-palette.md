# CHG-0009: AgriFresh Brand Color Palette

## Status

Implemented

## Summary

Apply the AgriFresh agricultural brand palette consistently across every page while preserving the
existing flat, borderless, shadowless interface, typography, spacing, layouts, and application
behavior.

## Palette

- Golden Yellow: `#F9C43B`
- Soft Yellow: `#F0E260`
- Fresh Green: `#72951D`
- Deep Olive Green: `#526F2B`
- Warm White: `#FAF9F2`
- Pale Sage: `#EEF3E2`
- Light Green: `#DCE9BC`
- Dark Olive: `#28351E`

## Application

- Warm White provides the global page canvas.
- White, Pale Sage, and Light Green distinguish cards, inputs, selected states, and containers.
- Deep Olive is used for primary actions and the “Agri” wordmark.
- Fresh Green is used for the “Fresh” wordmark, active states, and successful indicators.
- Golden Yellow is reserved for high-priority indicators.
- Soft Yellow identifies informational and warning surfaces.
- Dark Olive is used for headings and high-contrast interface text.
- Muted dark-neutral text supports accessible long-form reading.
- The route line and map controls use the same olive and green roles as the rest of the interface.

## Preserved Behavior

- Route permutations and freshness calculations are unchanged.
- CSV loading, temperatures, and validation are unchanged.
- OSRM Table and Route API integrations and caching are unchanged.
- Existing page structure, responsive layouts, typography, rounded corners, and spacing are
  unchanged.

## Verification

- Production build passes.
- Source color audit confirms the primary interface colors use the supplied palette.
- Existing error red is retained as a semantic safety color.
