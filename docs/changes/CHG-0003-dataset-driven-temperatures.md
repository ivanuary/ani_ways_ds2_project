# CHG-0003: Dataset-Driven Temperatures

## Status

Implemented

## Summary

Temperature remains completely dataset-driven throughout AgriFresh. Users never enter, select, or confirm a transport temperature. Each journey leg retrieves its own `temperature_c` value by `from_id` and `to_id`.

This change also isolates missing-temperature failures. A missing or invalid temperature makes only route sequences containing that leg unavailable; other complete routes continue to be evaluated.

## Existing Behavior

- The planner contains no editable temperature controls.
- `temperature_c` and `estimated_hours` are loaded from the CSV.
- Route calculations use the directed connection key `${from_id}:${to_id}`.
- Results display temperatures as read-only values.
- The CSV parser currently rejects the entire dataset when any `temperature_c` value is missing or invalid.

## Required Behavior

- Keep all temperature entry removed from the user interface.
- Retrieve temperature independently for every route leg.
- Keep the existing recursive formula unchanged.
- Display dataset temperatures as read-only route details.
- Represent missing or invalid temperature as unavailable data, not as zero or a default.
- Mark routes using unavailable-temperature legs as unavailable.
- Continue evaluating routes whose legs all have valid temperature data.
- If no complete route remains, show a clear no-complete-route message.

## CSV Field Mapping

| Application value | CSV field         |
| ----------------- | ----------------- |
| Leg origin        | `from_id`         |
| Leg destination   | `to_id`           |
| Travel duration   | `estimated_hours` |
| Temperature       | `temperature_c`   |

The lookup key is `${from_id}:${to_id}`. Display names are not used for matching.

## Recursive Calculation

For every available leg:

```text
Q(0) = 100
Q(k) = Q(k−1) − [α × estimated_hours(k) + β × temperature_c(k)]
```

The temperature term is recalculated from the CSV record for each leg. It is not shared between connections unless the CSV values happen to be equal.

## Missing-Data Handling

### Missing or Invalid Temperature

- Preserve the connection record.
- Store the temperature as unavailable.
- Do not calculate freshness for the incomplete route.
- Mark the route as `Unavailable`.
- Record the first unavailable leg for display.
- Continue evaluating other permutations.

### No Complete Routes

If every permutation contains an unavailable leg:

- Do not recommend a route.
- Show that no complete route can be evaluated.
- List or identify an unavailable connection.
- Do not request manual input or create a fallback value.

## Affected Areas

- `src/dataset.ts`: allow unavailable temperature values without fabricating a number.
- Route evaluation: return available and unavailable route results.
- Results: recommend only complete routes and handle the no-complete-route state.
- Route Comparison: show `Unavailable` status and the affected leg.
- Documentation and tests.

The planner layout, permutation algorithm, formula, and visual design do not change. Coefficient
editing is subsequently removed by CHG-0004 while retaining the same values.

## Test Cases

| ID      | Scenario                | Expected Result                                              |
| ------- | ----------------------- | ------------------------------------------------------------ |
| TEMP-01 | Normal planning flow    | Optimization completes without any temperature input         |
| TEMP-02 | F0 → M0                 | Uses the exact CSV temperature for F0 → M0                   |
| TEMP-03 | M0 → M2                 | Uses the exact CSV temperature for M0 → M2                   |
| TEMP-04 | Two route orders        | Each sequence uses the temperature for each directed leg     |
| TEMP-05 | Recursive calculation   | Every temperature loss equals `β × temperature_c`            |
| TEMP-06 | One missing temperature | Routes using that leg are unavailable; other routes continue |
| TEMP-07 | All routes incomplete   | No recommendation is produced                                |
| TEMP-08 | Results details         | Temperature values are rendered as read-only text            |
| TEMP-09 | Source audit            | No temperature input element exists                          |
| TEMP-10 | Fallback audit          | No constant, random, or default leg temperature is used      |

## Implementation Steps

1. Update the dataset connection type to allow unavailable temperature.
2. Parse missing or invalid `temperature_c` as unavailable while retaining the row.
3. Extend route results with availability and unavailable-leg information.
4. Stop evaluating a route when an unavailable leg is reached.
5. Rank and recommend only complete routes.
6. Add unavailable routes to comparison output.
7. Add a no-complete-route state.
8. Run source, parser, calculation, and production-build checks.

## Completion Notes

Implemented without changing the planner layout, visual design, coefficient values, permutation
algorithm, or recursive formula. CHG-0004 later makes those coefficient values internal constants.

Completed changes:

- Kept temperature absent from all user input forms.
- Changed `temperatureC` to a nullable data-boundary value.
- Preserved CSV rows with missing or invalid temperature instead of rejecting unrelated data.
- Added route-level `available` status and unavailable-leg details.
- Stopped only the affected route calculation when a temperature is unavailable.
- Continued evaluating complete permutations.
- Restricted recommendations to complete routes.
- Added an explicit no-complete-route result state.
- Added an `Unavailable` route-comparison filter and status.
- Kept valid temperatures visible only as read-only result values.

Verification completed:

- Production build passes.
- Source audit found no editable temperature control.
- `F0 → M0` resolves to `23.5°C`.
- `M0 → M2` resolves to `27.4°C`.
- Two different route sequences used the directed temperature records for each leg.
- Every tested recursive step matched `Q(k−1) − [α × hours + β × temperature]`.
- A blank temperature parsed as unavailable rather than zero.
- An invalid temperature parsed as unavailable rather than a default.
- With one unavailable starting leg, one two-market permutation remained available and one became unavailable.
- With both starting legs unavailable, no complete route was produced.

No constant, random, inferred, or user-entered route temperature is used.

## Routing Source Update

CHG-0006 replaces `estimated_hours` with OSRM Table duration in the active freshness calculation.
CSV `temperature_c` remains unchanged and separate from routing data.
