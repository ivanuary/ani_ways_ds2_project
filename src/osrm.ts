// Talks to the free OSRM routing service to get real road distance, travel time
// and the road line drawn on the map. Results are cached for 24 hours.
import { connectionKey, type DatasetLocation } from "./dataset";

export type RoutingLeg = { distanceKm: number; hours: number };

export type RoutingMatrix = {
  // Key is "fromId:toId". null means OSRM found no road between the two places.
  legs: Record<string, RoutingLeg | null>;
};

type Coordinate = [number, number]; // [longitude, latitude]

const OSRM_URL = "https://router.project-osrm.org";
const CACHE_PREFIX = "agrifresh:osrm:v2:";
const CACHE_HOURS = 24;
const SECONDS_BETWEEN_REQUESTS = 1; // the public OSRM server asks us to go slowly

// ---------- Cache ----------

const memoryCache = new Map<string, unknown>();
const pendingRequests = new Map<string, Promise<unknown>>();

function readCache<T>(key: string): T | null {
  if (memoryCache.has(key)) return memoryCache.get(key) as T;
  try {
    const saved = localStorage.getItem(CACHE_PREFIX + key);
    if (!saved) return null;
    const { expiresAt, value } = JSON.parse(saved);
    if (expiresAt < Date.now()) {
      localStorage.removeItem(CACHE_PREFIX + key);
      return null;
    }
    memoryCache.set(key, value);
    return value as T;
  } catch {
    return null; // storage blocked or unreadable, so just skip the cache
  }
}

function writeCache(key: string, value: unknown) {
  memoryCache.set(key, value);
  try {
    const expiresAt = Date.now() + CACHE_HOURS * 60 * 60 * 1000;
    localStorage.setItem(CACHE_PREFIX + key, JSON.stringify({ expiresAt, value }));
  } catch {
    // The memory cache still works if localStorage is full or blocked.
  }
}

// Returns the cached value, or calls load() once even if asked twice at the same time.
function cached<T>(key: string, load: () => Promise<T>): Promise<T> {
  const hit = readCache<T>(key);
  if (hit) return Promise.resolve(hit);

  let request = pendingRequests.get(key) as Promise<T> | undefined;
  if (!request) {
    request = load()
      .then((value) => {
        writeCache(key, value);
        return value;
      })
      .finally(() => pendingRequests.delete(key));
    pendingRequests.set(key, request);
  }
  return request;
}

// ---------- Requests (sent one at a time, 1 second apart) ----------

let lastRequest: Promise<unknown> = Promise.resolve();
let nextRequestTime = 0;

function fetchJson<T>(url: string): Promise<T> {
  const request = lastRequest.then(async () => {
    const delay = nextRequestTime - Date.now();
    if (delay > 0) await new Promise((resolve) => setTimeout(resolve, delay));
    nextRequestTime = Date.now() + SECONDS_BETWEEN_REQUESTS * 1000;

    let response: Response;
    try {
      response = await fetch(url);
    } catch {
      throw new Error("The road routing service could not be reached. Check your connection.");
    }
    if (!response.ok) throw new Error(`The road routing service returned HTTP ${response.status}.`);
    return response.json() as Promise<T>;
  });
  lastRequest = request.catch(() => undefined); // one failure should not block the next request
  return request;
}

const toCoordinates = (places: DatasetLocation[]) =>
  places.map((place) => `${place.longitude},${place.latitude}`).join(";");

const toKey = (places: DatasetLocation[]) => places.map((place) => place.id).join("-");

// ---------- Public functions ----------

// Road distance and travel time between every pair of places.
export function getRoutingMatrix(places: DatasetLocation[]): Promise<RoutingMatrix> {
  if (places.length < 2) throw new Error("At least two locations are required for routing.");

  return cached(`table:${toKey(places)}`, async () => {
    const url = `${OSRM_URL}/table/v1/driving/${toCoordinates(places)}?annotations=duration,distance`;
    const data = await fetchJson<{
      code?: string;
      message?: string;
      durations?: (number | null)[][];
      distances?: (number | null)[][];
    }>(url);

    const { durations, distances } = data;
    if (data.code !== "Ok" || !durations || !distances) {
      throw new Error(data.message || "Road distance and duration data are unavailable.");
    }

    const legs: RoutingMatrix["legs"] = {};
    places.forEach((from, i) => {
      places.forEach((to, j) => {
        if (i === j) return;
        const seconds = durations[i]?.[j];
        const meters = distances[i]?.[j];
        legs[connectionKey(from.id, to.id)] =
          typeof seconds === "number" && typeof meters === "number"
            ? { hours: seconds / 3600, distanceKm: meters / 1000 }
            : null;
      });
    });
    return { legs };
  });
}

// The road line (list of coordinates) that goes through all the places in order.
export function getRouteLine(places: DatasetLocation[]): Promise<Coordinate[]> {
  if (places.length < 2) throw new Error("At least two locations are required for routing.");

  return cached(`route:${toKey(places)}`, async () => {
    const url = `${OSRM_URL}/route/v1/driving/${toCoordinates(places)}?overview=full&geometries=geojson`;
    const data = await fetchJson<{
      code?: string;
      message?: string;
      routes?: { geometry?: { coordinates?: Coordinate[] } }[];
    }>(url);

    const line = data.routes?.[0]?.geometry?.coordinates;
    if (data.code !== "Ok" || !line || line.length < 2) {
      throw new Error(data.message || "Road geometry is unavailable for this route.");
    }
    return line;
  });
}
