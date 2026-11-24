# CHG-0006: OSRM Road Routing

## Status

Implemented

## Summary

Replace schematic route weights and geometry with limited API-based road routing:

- Leaflet displays OpenStreetMap tiles.
- OSRM Table API supplies road distances and estimated durations between the selected farm and markets.
- The AgriFresh permutation algorithm continues to generate and evaluate every delivery order.
- OSRM Route API supplies GeoJSON geometry only for the selected recommended order.
- CSV `temperature_c` remains the sole temperature source.

The public OSRM demo endpoint is used only for limited academic development and testing.

## Endpoint

```text
https://router.project-osrm.org
```

No API key is required. The client enforces at least one second between uncached OSRM requests.

## Request Strategy

### Table API

One Table request is made for the selected farm and 2–6 markets:

```text
/table/v1/driving/{coordinates}?annotations=duration,distance
```

The response is converted into a directed lookup keyed by `${from_id}:${to_id}`.

### Route API

After AgriFresh selects a route, one Route request is made:

```text
/route/v1/driving/{ordered_coordinates}?overview=full&geometries=geojson&steps=false
```

The returned LineString is drawn on the map. Route geometry does not affect ranking.

## Algorithm Boundary

AgriFresh continues to:

1. Generate destination permutations locally.
2. Retrieve each candidate leg from the OSRM Table result.
3. Retrieve each leg temperature from the CSV.
4. Calculate recursive freshness locally.
5. Reject routes below the threshold.
6. Rank valid routes by final freshness.
7. Use OSRM total duration as the tie-breaker.

OSRM Trip API is not used.

## Data Sources

| Value                     | Source         |
| ------------------------- | -------------- |
| Farm and market IDs       | CSV            |
| Coordinates               | CSV            |
| Temperature               | CSV            |
| Road distance             | OSRM Table API |
| Estimated road duration   | OSRM Table API |
| Recommended road geometry | OSRM Route API |
| Permutations              | AgriFresh      |
| Freshness calculations    | AgriFresh      |

## Caching and Rate Limiting

- Cache Table responses by selected location IDs.
- Cache Route geometry by ordered route IDs.
- Use memory and `localStorage` caches.
- Use a 24-hour cache lifetime for this academic prototype.
- Queue uncached OSRM requests.
- Start requests at least 1,000 milliseconds apart.
- Never request geometry for every permutation.

## Loading and Errors

### Planner

- Find Best Route shows a routing loading state.
- Optimization starts only after the Table response is valid.
- API, network, malformed response, and unroutable-leg errors are shown near the action.

### Results Map

- Show a road-geometry loading state.
- If Route API geometry fails, keep markers visible and show a clear map error.
- Do not draw a fabricated road route.

### Candidate Routes

- Null OSRM Table legs are marked unavailable.
- Other complete permutations continue to be evaluated.
- If no complete route remains, no recommendation is produced.

## OpenStreetMap Map Layer

Leaflet uses the standard OpenStreetMap tile URL:

```text
https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png
```

The map includes:

```text
© OpenStreetMap contributors
```

OpenStreetMap tiles are visualization only and are not used to calculate weights.

## Affected Areas

- New OSRM client, cache, and request queue
- App optimization state
- Route evaluator road distance/time source
- Results and comparison route data
- Leaflet tile layer and route geometry
- Planner loading/error messages
- Specifications and changelog

The existing color palette, page structure, marker styling, permutation algorithm, freshness formula, fixed coefficients, and CSV temperature handling remain.

## Test Cases

| ID      | Scenario           | Expected Result                                          |
| ------- | ------------------ | -------------------------------------------------------- |
| OSRM-01 | Selected locations | One Table request includes farm and markets              |
| OSRM-02 | Table response     | Directed duration/distance lookup is created             |
| OSRM-03 | Permutations       | Count remains `n!` and is generated locally              |
| OSRM-04 | Temperature        | Every leg still uses CSV `temperature_c`                 |
| OSRM-05 | Freshness          | Formula uses OSRM hours and CSV temperature              |
| OSRM-06 | Table cache hit    | No network request is made                               |
| OSRM-07 | Route cache hit    | No network request is made                               |
| OSRM-08 | Rate limit         | Uncached requests start at least one second apart        |
| OSRM-09 | Null Table leg     | Affected routes are unavailable                          |
| OSRM-10 | Table failure      | Planner shows an error and remains editable              |
| OSRM-11 | Route geometry     | Recommended ordered coordinates request GeoJSON          |
| OSRM-12 | Route failure      | Markers remain and map shows a geometry error            |
| OSRM-13 | Attribution        | OpenStreetMap attribution is visible                     |
| OSRM-14 | Trip API audit     | No OSRM Trip request exists                              |
| OSRM-15 | Alternative orders | Comparison uses Table durations and calculated freshness |

## Superseded Behavior

CHG-0005's local background and straight schematic polyline are replaced by OpenStreetMap tiles and OSRM road geometry. CSV coordinates and custom markers remain.

## Implementation Steps

1. Add typed OSRM Table and Route response handling.
2. Add cache and one-request-per-second queue.
3. Fetch the Table matrix before opening Results.
4. Store the matrix with the completed plan.
5. Use OSRM distance/duration in candidate evaluation.
6. Fetch only recommended-route geometry in the map.
7. Replace the local image overlay with an attributed OSM tile layer.
8. Add loading and error states.
9. Update documentation and run mock/API-boundary tests.

## Completion Notes

Implemented with direct browser requests to the public OSRM demo endpoint for this limited academic
prototype.

Completed changes:

- Added a typed OSRM client for Table and Route responses.
- Added a shared queue that starts uncached OSRM requests at least 1,000 ms apart.
- Added memory and `localStorage` caching with a 24-hour lifetime.
- Added in-flight request deduplication.
- Added one Table request before optimization for the selected farm and markets.
- Changed candidate distance and travel time to OSRM Table values.
- Kept candidate temperature on the CSV connection lookup.
- Preserved local permutation generation and recursive freshness calculations.
- Marked null OSRM Table legs unavailable without blocking unrelated permutations.
- Stored the Table matrix with the completed plan for Results and Comparison.
- Replaced the schematic line with OSRM Route GeoJSON for the recommended order.
- Replaced the local background with attributed OpenStreetMap tiles.
- Added numbered markers with pass/fail freshness color and freshness popups.
- Added routing, geometry, and tile loading/error states.
- Removed superseded local map assets.

Verification completed:

- Production build passes.
- Mock Table response converted seconds to hours and meters to kilometers.
- Mock null Table leg remained unavailable.
- Repeated Table calls used cache without an additional request.
- Mock Route GeoJSON produced the expected coordinate count, distance, and duration.
- Repeated Route calls used cache without an additional request.
- The measured delay between uncached Table and Route requests was 1,006 ms.
- HTTP 503 and OSRM error messages were surfaced.
- Source audit confirmed no OSRM Trip API usage.
- Source audit confirmed OSRM duration/distance and CSV temperature remain separate.
- Source audit confirmed OpenStreetMap attribution.

The public demo endpoint was not load-tested. This implementation intentionally makes at most one
Table request per location selection and one Route request per recommended order when caches are
empty.

## Limitations

- The public OSRM demo endpoint is not suitable for production workloads.
- OpenStreetMap tiles and OSRM routing require an internet connection.
- Travel durations are estimates and do not represent live traffic.
- Cache entries may remain stale for up to 24 hours.
- If road geometry fails, markers remain visible but no fabricated route line is drawn.
