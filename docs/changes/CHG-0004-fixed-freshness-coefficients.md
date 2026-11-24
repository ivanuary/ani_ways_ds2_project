# CHG-0004: Fixed Freshness Coefficients

## Status

Implemented

## Summary

Simplify Freshness Settings so users configure only the minimum acceptable freshness. Starting freshness remains fixed at 100%, while the model coefficients remain internal constants:

- Time decay coefficient `α = 1.5`
- Temperature decay coefficient `β = 0.1`

Travel hours and temperature continue to come from each directed CSV connection.

## Previous Behavior

- Starting freshness was fixed at 100%.
- Minimum acceptable freshness was editable.
- Advanced Settings exposed editable alpha and beta inputs.
- Alpha and beta were stored inside each plan.
- Results substituted the plan's coefficient values into the recursive formula.

## New Behavior

- Starting freshness remains fixed at 100%.
- Minimum acceptable freshness remains editable and defaults to 75%.
- Advanced Settings is removed from the planner.
- Alpha and beta are defined as application constants.
- Plans no longer store coefficient values.
- Route calculations always use `α = 1.5` and `β = 0.1`.
- Results show the fixed values and identify them as illustrative rather than scientifically validated.

## Freshness Settings UI

```text
Starting Freshness: 100% (Fixed)
Minimum Acceptable Freshness: 75% (Editable)

[Back] [Continue]
```

No temperature or coefficient input appears.

## Data and Formula

For each directed route leg:

- `TravelHours(k)` comes from OSRM Table duration under CHG-0006.
- `Temperature(k)` comes from `temperature_c`.
- The leg is matched by `from_id` and `to_id`.

The formula remains:

```text
Q(0) = 100
Q(k) = Q(k−1) − [1.5 × TravelHours(k) + 0.1 × Temperature(k)]
```

## Affected Areas

- Plan type and default plans
- Freshness Settings validation
- Route evaluator
- Review summary
- Results calculation substitutions
- Mathematical explanation
- Functional specification and changelog

The CSV parser, location selection, permutations, ranking, unavailable-temperature behavior, and visual design do not change.

## Validation

- Threshold must be present and between 0 and 100.
- No coefficient validation is needed because users cannot change the constants.
- No temperature validation is requested from users.
- Missing CSV temperatures continue to mark affected routes unavailable under CHG-0003.

## Test Cases

| ID      | Scenario                | Expected Result                                     |
| ------- | ----------------------- | --------------------------------------------------- |
| COEF-01 | Open Freshness Settings | Only starting and minimum freshness are shown       |
| COEF-02 | Inspect source/UI       | No alpha, beta, or temperature input exists         |
| COEF-03 | New plan                | Threshold defaults to 75%                           |
| COEF-04 | Route calculation       | Time loss equals `1.5 × OSRM travel hours`          |
| COEF-05 | Route calculation       | Temperature loss equals `0.1 × temperature_c`       |
| COEF-06 | Results calculation     | Substitution displays 1.5 and 0.1                   |
| COEF-07 | Results explanation     | Illustrative-coefficient notice is visible          |
| COEF-08 | Invalid threshold       | Continue is blocked with a threshold-specific error |
| COEF-09 | Edit and return         | Threshold remains preserved                         |

## Implementation Steps

1. Add internal alpha and beta constants.
2. Remove alpha and beta from `Plan`.
3. Remove Advanced Settings from the planner.
4. Reduce settings validation to the threshold.
5. Remove coefficient values from the review summary.
6. Use constants in route calculations and result substitutions.
7. Add the illustrative model notice to Results.
8. Run formatting, production build, and source/calculation checks.

## Completion Notes

Implemented without changing the visual design, planner steps, CSV integration, permutations, route ranking, or recursive formula.

Completed changes:

- Removed alpha and beta from the plan data structure.
- Removed the entire Advanced Settings section from Freshness Settings.
- Kept starting freshness fixed at 100%.
- Kept minimum acceptable freshness editable with a 75% default.
- Added internal constants for `α = 1.5` and `β = 0.1`.
- Updated every route calculation to use the internal constants.
- Removed coefficient validation and review fields.
- Updated result substitutions to display 1.5 and 0.1.
- Added an illustrative, non-scientifically-validated coefficient notice to Results.
- Updated How It Works to identify both coefficients as fixed.

Verification completed:

- Production build passes.
- Source audit found no alpha, beta, or temperature input.
- Source audit found no plan-level alpha or beta state.
- The default threshold remains 75%.
- The F0 → M0 test leg uses `1.5 × 4.704 + 0.1 × 23.5`.
- The tested F0 → M0 quality is `90.594%` from a 100% start.
- Results expose the fixed values and illustrative-model notice.
