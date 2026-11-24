# CHG-0008: Shadowless Interface

## Status

Implemented

## Summary

Remove every visual shadow and elevation effect from AgriFresh while preserving the existing borderless layout, colors, rounded corners, spacing, typography, responsiveness, and application behavior.

## Removed Effects

- Box shadows
- Inset shadows
- Drop shadows
- Text shadows
- Glow effects
- Focus halos
- Hover elevation
- Active-state elevation
- Disabled-state elevation
- Leaflet control, popup, attribution, shell, and marker shadows

## Flat Component States

Components remain understandable through existing surface colors:

- White raised surfaces become flat white surfaces.
- Pale-green inputs and secondary controls remain filled.
- Hover states use background changes only.
- Selected states use pale-green background changes only.
- Error and warning states retain their existing filled backgrounds and text colors.
- Focus-visible states use a stronger pale-green background, not a border, outline, shadow, or glow.

## Accessibility

Default focus outlines remain removed under the borderless system. Keyboard focus remains visible through a clear background-color change on focusable controls.

No focus border, outline, ring, halo, glow, or elevation is introduced.

## Non-Goals

- No layout or spacing changes
- No component repositioning
- No color-palette replacement
- No border restoration
- No routing, map, dataset, permutation, or freshness changes

## Test Cases

| ID      | Scenario              | Expected Result                                           |
| ------- | --------------------- | --------------------------------------------------------- |
| FLAT-01 | Global style audit    | Final global rule sets box and text shadow to none        |
| FLAT-02 | Buttons               | No default, hover, active, focus, or disabled shadow      |
| FLAT-03 | Cards and panels      | No elevation effect                                       |
| FLAT-04 | Inputs and selects    | No inset, focus, or hover shadow                          |
| FLAT-05 | Market selection      | No default, selected, or hover shadow                     |
| FLAT-06 | Keyboard focus        | Background change remains visible without a halo          |
| FLAT-07 | Leaflet UI            | Controls, popups, attribution, and markers have no shadow |
| FLAT-08 | Text and icons        | No text or drop shadow                                    |
| FLAT-09 | Responsive pages      | Existing layout and stacking remain unchanged             |
| FLAT-10 | Functional regression | Production build and application logic remain unchanged   |

## Implementation Steps

1. Add final flat-design tokens.
2. Apply global `box-shadow: none`, `text-shadow: none`, and `filter: none`.
3. Override focus-visible with background-only feedback.
4. Neutralize Leaflet shadows with important declarations.
5. Update prior borderless documentation and changelog.
6. Run build and final-style audits.

## Completion Notes

Implemented through a final shared stylesheet layer. No component structure or application logic was
changed.

Completed changes:

- Set shared low-shadow, medium-shadow, and focus-halo tokens to `none`.
- Applied global important overrides for box shadow, WebKit box shadow, text shadow, and filter.
- Removed the button hover lift transform.
- Removed shadows from normal, hover, active, focus, and disabled states.
- Removed Leaflet control, popup, attribution, marker, and map-shell shadows.
- Replaced focus halos with pale-green background changes.
- Added a background-only keyboard focus state for the Leaflet map note.
- Preserved the borderless surfaces, colors, rounded corners, spacing, and responsive rules.

Verification completed:

- Production build passes.
- Final cascade audit confirmed the shadowless layer occurs after all legacy shadow declarations.
- Final cascade audit confirmed global box/text/filter overrides.
- Final cascade audit confirmed Leaflet-specific shadow overrides.
- Source audit found no inline or logic-level shadow effects.
- No functionality or application logic file was modified.
