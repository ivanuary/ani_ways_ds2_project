# CHG-0007: Borderless Interface

## Status

Implemented

## Summary

Update the existing AgriFresh interface to remove visible borders, outlines, dividers, and strokes from UI containers and controls. Preserve layout, spacing, rounded corners, pastel-green colors, responsiveness, routing, calculations, and all application behavior.

## Design Direction

Components are separated with:

- Soft surface color differences
- Existing spacing and padding
- Rounded corners
- Low-contrast shadows
- Typography and state color

Permanent visible borders are not used.

## Global Tokens

The shared stylesheet will define:

- Raised white surface
- Soft pale-green surface
- Input surface
- Low and medium shadows
- Accessible green focus halo

These tokens apply consistently across every page.

## Affected Components

- Header, navigation, and footer
- Primary and secondary buttons
- Inputs, selects, and checkbox controls
- Planner cards and review panels
- Market selection cards
- Result and summary cards
- Tables and filters
- Expandable calculation panels
- Status and warning panels
- Leaflet map shell, controls, popups, and markers
- How It Works sections

## Focus and Accessibility

- Remove default browser outlines.
- Use `:focus-visible` rather than persistent borders.
- Show a soft green halo with sufficient visual contrast.
- Keep keyboard focus visible on buttons, inputs, selects, summaries, links, and Leaflet controls.
- Preserve existing labels, status text, responsive behavior, and touch targets.

## Non-Goals

- No layout changes
- No component repositioning
- No routing API changes
- No permutation or freshness changes
- No new decorative elements
- No color-palette replacement

## Supersession

CHG-0008 removes the shadows and focus halo introduced by this change while retaining the
borderless surfaces, colors, and rounded corners.

## Test Cases

| ID    | Scenario              | Expected Result                                                          |
| ----- | --------------------- | ------------------------------------------------------------------------ |
| UI-01 | Cards and panels      | No visible border; surface and shadow remain clear                       |
| UI-02 | Inputs and selects    | No browser border; soft input background remains recognizable            |
| UI-03 | Secondary buttons     | No border; pale-green background communicates affordance                 |
| UI-04 | Keyboard navigation   | Focus-visible halo appears without a permanent outline                   |
| UI-05 | Market selection      | Selected state uses background and shadow only                           |
| UI-06 | Tables                | No cell or row borders; headers and alternating surfaces remain readable |
| UI-07 | Navigation            | Active state uses a soft background rather than an underline             |
| UI-08 | Map                   | Shell, controls, popup, and markers have no visible border               |
| UI-09 | Errors and warnings   | Meaning remains clear through background and text color                  |
| UI-10 | Responsive layout     | Existing mobile stacking and scrolling remain unchanged                  |
| UI-11 | Functional regression | Build and routing/calculation source remain unchanged                    |

## Implementation Steps

1. Add shared borderless surface, shadow, and focus tokens.
2. Make all existing borders transparent through a global application-shell rule.
3. Add surface and shadow treatments to shared containers.
4. Restyle secondary controls and form fields without borders.
5. Replace nav underline and table dividers with backgrounds.
6. Restyle checkbox, map, and Leaflet controls.
7. Preserve the chart threshold as a data indicator using a filled element rather than a border.
8. Run build, source, and visual-style audits.

## Completion Notes

Implemented entirely through the shared stylesheet. No JSX structure, routing client, dataset parser,
permutation logic, freshness calculation, or page flow was changed.

Completed changes:

- Added shared raised, soft, selected, and muted surface tokens.
- Added shared low and medium shadow tokens.
- Added a shared accessible focus-visible halo.
- Made existing borders and outlines transparent throughout the application shell.
- Replaced active navigation underlines with pale-green backgrounds.
- Restyled secondary buttons with pale-green surfaces.
- Restyled inputs and selects with soft filled backgrounds.
- Added a custom borderless checkbox state.
- Added soft elevation to shared cards, panels, summaries, and expandable sections.
- Removed visible table and filter dividers.
- Preserved table readability with header and alternating-row surfaces.
- Removed visible Leaflet shell, control, popup, attribution, and marker borders.
- Preserved the chart threshold as a data indicator using a filled element rather than a border.
- Kept error and warning meaning through existing text and background colors.

Verification completed:

- Production build passes.
- Shared-style audit confirmed the global transparent-border rule occurs after legacy component
  styles.
- Shared-style audit confirmed focus-visible, button, field, market, table, and Leaflet overrides.
- Existing responsive media rules remain in place.
- No application logic file was modified for this visual change.
