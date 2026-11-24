# CHG-0005: Offline Route Map

## Status

Superseded by CHG-0006

## Summary

Add an interactive Leaflet map to Delivery Results using coordinates already present in `agrifresh_master_dataset.csv`. The map is visualization-only and does not change route generation, route weights, freshness calculations, filtering, or ranking.

No API, API key, online tile server, or external routing endpoint is used.

## Visualization

The Results screen will show:

- The selected starting farm with a green marker
- Recommended markets with numbered markers in delivery order
- A straight polyline from the farm through each market
- Clickable markers with location names
- Automatic bounds fitting
- A caption identifying the route line as schematic

The map remains interactive for local pan and zoom.

## Offline Background

The application will use `public/map/offline-grid.svg`, a locally authored schematic latitude/longitude grid created specifically for AgriFresh.

- Source: AgriFresh project asset
- License: CC0 1.0
- Runtime network requests: none
- OpenStreetMap data or tiles: not included

The grid is intentionally not a street map. If the local image cannot be displayed, the Leaflet container retains a clear cream grid fallback and an offline-background notice. The application never attempts to request online tiles.

### Licensing

- Leaflet 1.9.4: BSD-2-Clause
- `offline-grid.svg`: CC0 1.0 Universal
- OpenStreetMap data or tiles: not used
- Provider attribution: not required because no third-party map data is displayed

## Coordinate Mapping

The dataset parser will add these required location fields:

- `from_latitude`
- `from_longitude`
- `to_latitude`
- `to_longitude`

Every unique farm or market stores:

- ID
- Display name
- Type
- Latitude
- Longitude

Conflicting coordinates for the same location ID are treated as a dataset error.

## Algorithm Boundary

The map consumes the already selected route:

```text
selected farm → recommended market 1 → recommended market 2 → ...
```

It does not:

- Generate routes
- Reorder stops
- Calculate travel distance
- Calculate travel time
- Calculate freshness
- Request road geometry

Straight lines are acceptable because the CSV remains the only source for optimization weights.

## Affected Areas

- `src/dataset.ts`: parse and validate location coordinates
- New `src/RouteMap.tsx`: Leaflet lifecycle and route rendering
- Results: insert the map after the recommended-route summary
- CSS: responsive map container and custom markers
- Static map background and license documentation
- Functional specification and changelog

## Validation

- Coordinates must be finite numbers.
- Latitude must be between -90 and 90.
- Longitude must be between -180 and 180.
- Duplicate location IDs must have consistent names, types, and coordinates.
- Missing or invalid coordinates cause a clear dataset error.
- No remote tile URL may appear in source.

## Test Cases

| ID     | Scenario             | Expected Result                                          |
| ------ | -------------------- | -------------------------------------------------------- |
| MAP-01 | Dataset loads        | All 10 locations have valid coordinates                  |
| MAP-02 | Results render       | Leaflet map receives farm and recommended order          |
| MAP-03 | Farm marker          | Green marker appears at CSV farm coordinates             |
| MAP-04 | Market markers       | Markets are numbered 1 through n in route order          |
| MAP-05 | Marker click         | Popup displays the CSV location name                     |
| MAP-06 | Route line           | Straight polyline follows the recommended sequence       |
| MAP-07 | Bounds               | All selected locations are visible after fit             |
| MAP-08 | Offline audit        | No HTTP tile, map, or routing endpoint exists            |
| MAP-09 | Background missing   | Local fallback remains visible; no online request occurs |
| MAP-10 | Algorithm regression | Recommended route and calculations are unchanged         |
| MAP-11 | Mobile layout        | Map remains usable without horizontal overflow           |

## Implementation Steps

1. Add and document the local schematic background.
2. Add Leaflet and its TypeScript definitions.
3. Extend CSV location parsing with coordinates.
4. Create a custom-marker Leaflet component.
5. Add the component to Results.
6. Add responsive styles.
7. Run coordinate, offline-network, route-regression, and production-build checks.

## Completion Notes

Implemented as a Results-only visualization. The map receives the already calculated farm and
recommended order and does not participate in route evaluation.

Completed changes:

- Added Leaflet 1.9.4 and TypeScript definitions.
- Added CSV latitude and longitude parsing for all locations.
- Added strict coordinate range and consistency validation.
- Added the local CC0 `offline-grid.svg` background.
- Added a CSS grid fallback and explicit offline-background status.
- Added a green farm marker and numbered market markers.
- Added location-name popups.
- Added a dashed schematic polyline and route disclaimer.
- Added automatic bounds fitting.
- Added responsive mobile map sizing.
- Lazy-loaded the map on Results to keep the main planner bundle smaller.
- Removed the existing Google Fonts network import so the application has no external runtime
  request.

Verification completed:

- Production build passes.
- Leaflet is emitted as a separate Results-only chunk.
- All 10 CSV locations parse finite coordinates.
- `F0` parses as `16.4465857417151, 120.637295450734`.
- `M0` parses as `14.6573921565847, 121.003976426112`.
- An out-of-range latitude is rejected with a row-specific error.
- Source audit found no external tile, map, font, or routing URL.
- Source audit confirmed the map consumes `best.order`.
- Source audit confirmed local image overlay, markers, popups, polyline, and `fitBounds`.
- The route optimization and freshness calculation functions were not modified by this change.

## Limitations

- The background is a schematic grid, not a road map.
- Straight lines do not represent road geometry or actual driving paths.
- Map position is based on CSV coordinates, while route weights remain based on CSV distance and
  time fields.
- No live traffic, road condition, or turn-by-turn information is available.

## Supersession

CHG-0006 replaces the local schematic background and straight line with OpenStreetMap tiles and
OSRM road geometry. This record remains as historical documentation only.
