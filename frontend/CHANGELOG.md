# Changelog

## Unreleased

### Backend integration

- Replaced the frontend CSV and in-browser route calculation with the Spring Boot backend (`/api/dataset`, `/api/routes`). See CHG-0011.
- Deleted `public/data/agrifresh_master_dataset.csv`; the backend's `locations.csv` and `paths.csv` are the only data source.
- OSRM now only draws the map's road line; distance, travel time and temperature come from the backend dataset.
- Added a Vite `/api` proxy to `http://localhost:8080`.

### Added

- Added `agrifresh_master_dataset.csv` as the application's static route dataset.
- Added validated CSV parsing for locations and directed route connections.
- Added CSV-based farm and market selection.
- Added total road distance and route-leg details to results.
- Added explicit dataset status and unavailable-connection handling.
- Added route-level unavailable status for missing or invalid CSV temperatures.
- Added an unavailable-route comparison filter and no-complete-route results state.
- Added fixed internal freshness coefficients: alpha 1.5 and beta 0.1.
- Added an interactive Leaflet route map to Delivery Results.
- Added CSV latitude and longitude validation for farms and markets.
- Added OSRM Table and Route API integration for road estimates and geometry.
- Added 24-hour OSRM memory/localStorage caching, request deduplication, and rate limiting.
- Added OpenStreetMap tiles with contributor attribution.
- Added shared borderless surface and flat focus-state tokens.

### Changed

- Alternated Home page section backgrounds (warm white, sage, warm white, sage) from the hero down.
- Replaced manual location, travel-time, and temperature entry with a three-step selection flow.
- Updated permutation and recursive freshness calculations to use CSV records matched by location ID.
- Updated route comparison details to show road distance/time and CSV temperature values.
- Changed temperature validation so incomplete legs do not invalidate unrelated routes.
- Confirmed all displayed temperatures are read-only and retrieved per directed CSV connection.
- Removed Advanced Settings and all user-editable coefficient inputs.
- Simplified Freshness Settings to fixed starting freshness and an editable minimum threshold.
- Updated result calculations to show the fixed coefficients and illustrative-model notice.
- Lazy-loaded the Results map and removed the remote Google Fonts request.
- Replaced CSV travel distance/time with OSRM Table road estimates while retaining CSV temperature.
- Replaced the schematic map line with OSRM Route GeoJSON.
- Replaced visible component borders and default outlines with soft surfaces and accessible
  background-based focus states across the full interface.
- Removed all shadows, glows, focus halos, and elevation transforms for a completely flat interface.
- Updated the full interface to the AgriFresh warm-white, olive, fresh-green, sage, and yellow brand
  palette, including navigation, forms, results, comparison states, and the route map.
