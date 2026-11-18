# CHG-0002: CSV-Based Location Selection

## Status

Implemented

## Summary

AgriFresh will replace manually entered locations, travel times, and temperatures with selections and route records loaded from `agrifresh_master_dataset.csv`. The existing permutation and recursive freshness algorithms remain in place.

## Previous Behavior

- Users typed a starting location and 2–6 destination names.
- Users manually completed a directed travel-time matrix.
- Users entered one temperature or a directed temperature matrix.
- The sample plan used travel values embedded in application code.
- Route calculations used the manually entered matrices.

## New Behavior

- Users select one farm loaded from the CSV.
- Users select 2–6 markets loaded from the CSV.
- Travel distance, estimated hours, and temperature are looked up by `from_id` and `to_id`.
- The selected farm remains the fixed starting point.
- Each selected market is visited once and there is no return trip.
- Optimization is unavailable until one farm and at least two markets are selected.
- Missing connection records stop optimization and produce a specific error. Missing temperature
  values follow the route-level behavior defined in CHG-0003.

## Dataset Review

The attached dataset contains:

- 4 farms: `F0`–`F3`
- 6 markets: `M0`–`M5`
- 78 unique directed connection records
- 48 directed farm/market records
- 30 directed market/market records
- No duplicate or self-referential connections
- Valid nonnegative numeric values for `distance_km`, `estimated_hours`, and `temperature_c`

The application uses these required columns:

- `from_id`
- `from_name`
- `from_type`
- `to_id`
- `to_name`
- `to_type`
- `distance_km`
- `estimated_hours`
- `temperature_c`

## Affected Screens

### Delivery Planner

The existing three-step flow changes to:

1. **Select Delivery Locations**
   - Farm dropdown
   - Market selection cards
   - Selected count and permutation count
2. **Freshness Settings**
   - Fixed starting freshness
   - Editable threshold
   - Fixed internal coefficients under CHG-0004
3. **Review and Optimize**
   - Selected farm and markets
   - Route count
   - Dataset status
   - Find Best Route action

The manual travel-time and temperature screens are removed.

### Results

Results add total distance, routes evaluated, and dataset-derived leg details. The route, freshness breakdown, pass/fail state, tie handling, and expandable formulas remain.

### Route Comparison

The table continues to show every generated permutation and adds dataset-derived distance where useful. Details show distance, time, temperature, losses, and remaining freshness for each leg.

### Home and How It Works

Copy is updated to explain that users select locations and AgriFresh retrieves route conditions from the included dataset.

## CSV Integration Logic

1. Include the CSV as a static project asset.
2. Fetch and parse it once when the application loads.
3. Validate the header, distance, and travel-time fields. Temperature availability is retained per
   connection for route-level handling.
4. Extract unique locations from both `from_*` and `to_*` columns.
5. Classify farms and markets by the CSV type fields.
6. Build a lookup keyed by `${from_id}:${to_id}`.
7. Resolve each generated journey leg using IDs, never display names.
8. Refuse to optimize when a required connection record is absent. Continue with complete routes
   when only some connection temperatures are unavailable.

No fallback, random, or fabricated travel value is permitted.

## Validation Requirements

- A farm must be selected.
- Between 2 and 6 unique markets must be selected.
- Threshold must be between 0 and 100.
- Alpha and beta are fixed internally under CHG-0004 and require no user validation.
- Required dataset headers must exist.
- IDs and names must be present.
- Distance and time must be finite and nonnegative.
- Valid temperatures must be finite and nonnegative; missing or invalid temperatures mark affected
  routes unavailable as specified in CHG-0003.
- Every farm-to-selected-market and selected-market-to-selected-market connection required by generated routes must exist.
- Dataset loading and parsing failures must be visible to the user.

## Mathematical Impact

The formulas do not change.

For `n` selected markets:

```text
P(n,n) = n!
```

For each journey leg:

```text
Q(0) = 100
Q(k) = Q(k−1) − [α × TravelHours(k) + β × Temperature(k)]
```

The implementation additionally sums `distance_km` and `estimated_hours` for each complete route. Passing routes are ranked by:

1. Highest final freshness
2. Shortest total travel time
3. Equal recommendation when both values remain tied

## Implementation Steps

1. Add the CSV to `public/data/`.
2. Add typed CSV parsing and dataset validation.
3. Replace the plan's text locations and matrices with farm and market IDs.
4. Replace the planner screens with selection, settings, and review.
5. Update route calculation to use the CSV connection lookup.
6. Add distance and dataset status to results.
7. Update comparison and calculation details.
8. Update Home and How It Works copy.
9. Run formatting and production build checks.
10. Execute the test cases below.

## Test Cases

| ID    | Scenario                 | Expected Result                                         |
| ----- | ------------------------ | ------------------------------------------------------- |
| TC-01 | Dataset loads            | Four farms and six markets are available                |
| TC-02 | No farm selected         | Continue is disabled and a specific message is shown    |
| TC-03 | One market selected      | Continue/optimization remains disabled                  |
| TC-04 | Two markets selected     | `2! = 2` routes are evaluated                           |
| TC-05 | Six markets selected     | `6! = 720` routes are evaluated                         |
| TC-06 | Market selected twice    | Duplicate selection is impossible                       |
| TC-07 | Navigate backward        | Farm, markets, and settings remain selected             |
| TC-08 | Valid route              | Every leg uses CSV distance, hours, and temperature     |
| TC-09 | Missing connection       | Optimization stops and names the unavailable connection |
| TC-10 | Invalid distance/time    | Dataset status reports an error                         |
| TC-11 | Route crosses threshold  | Route is marked rejected                                |
| TC-12 | No passing routes        | No-route state is shown without lowering the threshold  |
| TC-13 | Tied routes              | Equally recommended routes are identified               |
| TC-14 | Results change selection | Route count and calculations update                     |

## Before and After

| Area            | Before                        | After                                 |
| --------------- | ----------------------------- | ------------------------------------- |
| Starting point  | Free-text input               | CSV farm dropdown                     |
| Destinations    | Repeated text fields          | CSV market selection cards            |
| Travel time     | Manual matrix                 | CSV lookup                            |
| Temperature     | Manual value or matrix        | CSV lookup                            |
| Distance        | Not calculated                | CSV-based total                       |
| Planner         | Details, conditions, settings | Locations, settings, review           |
| Data matching   | User-entered names            | Stable location IDs                   |
| Missing records | Manual validation only        | Explicit unavailable-connection error |

## Completion Notes

Implemented on the existing React/Vite prototype without changing the established visual identity.

Completed changes:

- Added the exact attached CSV to `public/data/agrifresh_master_dataset.csv`.
- Added a typed CSV parser and validator in `src/dataset.ts`.
- Replaced text-based locations with a farm dropdown and market selection cards.
- Removed the travel-time and temperature matrices from the user flow.
- Changed the planner to Locations, Settings, and Review.
- Updated the route evaluator to use directed CSV connections by ID.
- Added total distance and dataset status to results.
- Added CSV leg distance, time, and temperature to route details.
- Preserved all permutation, recursive freshness, filtering, ranking, tie, and no-route behavior.

Verification completed:

- Production build passes.
- CSV parser reports 4 farms, 6 markets, 78 records, and 78 unique connections.
- Exact source and static asset SHA-256 hashes match.
- All four farms were checked with 2–6 selected markets.
- Route counts were confirmed as 2, 6, 24, 120, and 720.
- Every generated route leg resolved to a CSV connection.
- All route distance, time, and freshness totals remained finite.
- A 99% threshold confirmed the no-passing-route path.
- Source audit confirmed that no manual travel or temperature matrix remains.

The application does not infer or substitute values when a connection is absent. The Review step
lists unavailable connections and disables optimization. Missing or invalid temperature values are
handled per route under CHG-0003 without fabricated values.

## Routing Source Update

CHG-0006 supersedes CSV distance and travel time for optimization with OSRM Table road estimates.
CSV locations, coordinates, and temperatures remain in use.
