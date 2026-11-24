# CHG-0011: Spring Boot Backend Integration

## Status

Implemented

## Summary

The frontend no longer reads its own CSV or calculates routes in the browser. The Spring Boot backend
(`src/main/resources/data/locations.csv` and `paths.csv`) is now the single source of data and
does the freshness math.

- `public/data/agrifresh_master_dataset.csv` is deleted.
- Farms, markets and connections load from `GET /api/dataset`.
- Every stop order is scored by `GET /api/routes?start=F0&stops=M0&stops=M1&threshold=75`
  (`RouteEvaluator.java`, using the backend's `DataLoader` and `FreshnessCalculator`).
- OSRM is used only to draw the road line on the map. It no longer supplies distance or time.
- `locations.csv` gained `latitude` and `longitude` columns for the map.

## Calculation changes

- Distance is the CSV `distance_km`. Travel time is distance / 50 km/h (the backend's `SPEED_KMH`).
- Temperature is the CSV `temp_c`. It is the same for both directions of a connection.
- A stop passes when freshness is **at or above** the threshold (the backend's single-best
  `/api/route` still uses strictly above 75).
- `/api/routes` accepts 2–6 markets. The existing `/api/route` still accepts 2–5.

## Development

Run the backend (`./mvnw spring-boot:run`, port 8080) and the frontend (`npm run dev`).
Vite proxies `/api` to `http://localhost:8080` (override with `BACKEND_URL`).
