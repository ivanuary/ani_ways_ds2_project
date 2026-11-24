# AgriFresh Functional Specification

## Purpose

AgriFresh compares all complete visiting orders for a small set of market destinations and estimates produce freshness at every stop.

## Data Source

The application uses the Spring Boot backend's `locations.csv` and `paths.csv` (loaded by
`DataLoader`) as the source of:

- Farms and markets, with coordinates for the map
- Distance and journey temperature for each connection

The frontend reads them through `GET /api/dataset`. Locations are matched by ID. Display names are never used as lookup keys.
Travel time is distance / 50 km/h. OSRM is used only to draw the road line on the map.

## Planner

### Step 1: Locations

- Select exactly one farm from CSV locations classified as `Farm`.
- Select 2–6 unique CSV locations classified as `Market`.
- Show selected count and `n!` route count.

### Step 2: Freshness

- Starting freshness: 100%, fixed
- Minimum acceptable freshness: 75%, editable
- Alpha: 1.5, fixed internally
- Beta: 0.1, fixed internally
- No temperature or coefficient input is shown

### Step 3: Review

- Show farm, markets, route count, and dataset readiness.
- Enable optimization only when the plan and dataset are valid.

## Route Evaluation

1. Generate every permutation of selected markets.
2. Start each route at the selected farm.
3. Look up each directed leg by `from_id:to_id`.
4. Retrieve distance and travel time (distance / 50 km/h) from the dataset for every leg.
5. Retrieve the leg's temperature from the dataset.
6. The backend scores every order (`GET /api/routes`); the frontend only displays the result.
7. Sum distance and travel time for complete routes.
8. Recursively calculate freshness using the leg's travel hours and temperature.
9. Reject a complete route if freshness falls below the threshold at any stop.
10. Rank passing routes by final freshness, then travel time.
11. Do not add a return leg.

Users never enter, select, or confirm a route temperature.
Users also never enter or adjust the model coefficients.

## Results

Results show:

- Recommended or best-scoring route
- Total distance
- Total travel time
- Final freshness
- Routes evaluated
- Feasibility
- Stop-by-stop freshness
- Expandable calculations
- Full route comparison
- Read-only CSV temperature for each leg
- Fixed coefficient values and an illustrative-model notice
- An interactive Leaflet road map of the recommended sequence

## Road Route Map

- Leaflet uses CSV latitude and longitude values.
- The farm marker is green.
- Market markers are numbered in recommended delivery order.
- OpenStreetMap provides the visual tile layer with attribution.
- OSRM Route API provides the recommended route's GeoJSON road geometry.
- Geometry is requested only for the recommended order.
- Geometry never affects route optimization or freshness calculations.

## Routing API

- OSRM Table API supplies directed road distances and durations for selected locations.
- AgriFresh generates permutations and performs freshness calculations locally.
- OSRM Trip API is not used.
- Table and Route responses are cached for 24 hours.
- Uncached requests are queued at least one second apart.
- CSV temperature remains separate from routing data.

## Failure Handling

The application must show a clear error and stop optimization when:

- The CSV cannot be loaded.
- Required columns are absent.
- A required directed connection is absent.

No travel value may be inferred, fabricated, or substituted.

A missing or invalid `temperature_c` value does not create a fallback and does not invalidate unrelated routes. Routes containing that leg are marked unavailable. If every permutation is unavailable, no route is recommended.

## Interface Style

- The application uses a borderless pastel-green visual system.
- Cards, controls, panels, tables, navigation, and map elements use flat surface colors without
  visible borders or shadows.
- Rounded corners, spacing, layout, and responsive behavior remain consistent.
- Keyboard focus uses a pale-green `:focus-visible` background change without an outline, border,
  shadow, or glow.
