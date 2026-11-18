import type { DatasetLocation } from "./dataset";

export type RoutingLeg = {
  distanceKm: number;
  hours: number;
};

export type RoutingMatrix = {
  locationIds: string[];
  legs: Record<string, RoutingLeg | null>;
  fetchedAt: number;
};

export type RouteGeometry = {
  coordinates: [number, number][];
  distanceKm: number;
  hours: number;
  fetchedAt: number;
};

type CachedValue<T> = {
  expiresAt: number;
  value: T;
};

type OsrmTableResponse = {
  code?: string;
  message?: string;
  durations?: (number | null)[][];
  distances?: (number | null)[][];
};

type OsrmRouteResponse = {
  code?: string;
  message?: string;
  routes?: Array<{
    distance?: number;
    duration?: number;
    geometry?: {
      type?: string;
      coordinates?: [number, number][];
    };
  }>;
};

export const OSRM_BASE_URL = "https://router.project-osrm.org";
const CACHE_PREFIX = "agrifresh:osrm:v1:";
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const REQUEST_INTERVAL_MS = 1_000;

const memoryCache = new Map<string, CachedValue<unknown>>();
const pendingRequests = new Map<string, Promise<unknown>>();
let requestQueue: Promise<unknown> = Promise.resolve();
let nextRequestAt = 0;

function wait(milliseconds: number) {
  return new Promise((resolve) => window.setTimeout(resolve, milliseconds));
}

function readCache<T>(key: string): T | null {
  const now = Date.now();
  const memoryValue = memoryCache.get(key) as CachedValue<T> | undefined;
  if (memoryValue && memoryValue.expiresAt > now) return memoryValue.value;
  if (memoryValue) memoryCache.delete(key);

  try {
    const stored = window.localStorage.getItem(`${CACHE_PREFIX}${key}`);
    if (!stored) return null;
    const parsed = JSON.parse(stored) as CachedValue<T>;
    if (parsed.expiresAt <= now) {
      window.localStorage.removeItem(`${CACHE_PREFIX}${key}`);
      return null;
    }
    memoryCache.set(key, parsed);
    return parsed.value;
  } catch {
    return null;
  }
}

function writeCache<T>(key: string, value: T) {
  const cached: CachedValue<T> = {
    expiresAt: Date.now() + CACHE_TTL_MS,
    value,
  };
  memoryCache.set(key, cached);
  try {
    window.localStorage.setItem(`${CACHE_PREFIX}${key}`, JSON.stringify(cached));
  } catch {
    // Memory caching remains available when storage is blocked or full.
  }
}

function deduplicate<T>(key: string, factory: () => Promise<T>): Promise<T> {
  const existing = pendingRequests.get(key) as Promise<T> | undefined;
  if (existing) return existing;
  const request = factory().finally(() => pendingRequests.delete(key));
  pendingRequests.set(key, request);
  return request;
}

async function queuedRequest<T>(url: string): Promise<T> {
  const request = requestQueue.then(async () => {
    const delay = Math.max(0, nextRequestAt - Date.now());
    if (delay) await wait(delay);
    nextRequestAt = Date.now() + REQUEST_INTERVAL_MS;

    let response: Response;
    try {
      response = await fetch(url, {
        headers: { Accept: "application/json" },
      });
    } catch {
      throw new Error("The road routing service could not be reached. Check your connection.");
    }

    if (!response.ok) {
      throw new Error(`The road routing service returned HTTP ${response.status}.`);
    }

    try {
      return (await response.json()) as T;
    } catch {
      throw new Error("The road routing service returned an unreadable response.");
    }
  });

  requestQueue = request.catch(() => undefined);
  return request;
}

function coordinateList(locations: DatasetLocation[]) {
  return locations.map((location) => `${location.longitude},${location.latitude}`).join(";");
}

function locationKey(locations: DatasetLocation[]) {
  return locations.map((location) => location.id).join("-");
}

export async function getRoutingMatrix(locations: DatasetLocation[]): Promise<RoutingMatrix> {
  if (locations.length < 2) throw new Error("At least two locations are required for routing.");

  const cacheKey = `table:${locationKey(locations)}`;
  const cached = readCache<RoutingMatrix>(cacheKey);
  if (cached) return cached;

  return deduplicate(cacheKey, async () => {
    const url = `${OSRM_BASE_URL}/table/v1/driving/${coordinateList(
      locations,
    )}?annotations=duration,distance`;
    const response = await queuedRequest<OsrmTableResponse>(url);

    if (
      response.code !== "Ok" ||
      !response.durations ||
      !response.distances ||
      response.durations.length !== locations.length ||
      response.distances.length !== locations.length
    ) {
      throw new Error(response.message || "Road distance and duration data are unavailable.");
    }

    const legs: Record<string, RoutingLeg | null> = {};
    locations.forEach((from, fromIndex) => {
      if (
        response.durations?.[fromIndex]?.length !== locations.length ||
        response.distances?.[fromIndex]?.length !== locations.length
      ) {
        throw new Error("The road routing matrix has an unexpected shape.");
      }

      locations.forEach((to, toIndex) => {
        if (from.id === to.id) return;
        const duration = response.durations?.[fromIndex]?.[toIndex];
        const distance = response.distances?.[fromIndex]?.[toIndex];
        const key = `${from.id}:${to.id}`;
        legs[key] =
          duration === null ||
          distance === null ||
          !Number.isFinite(duration) ||
          !Number.isFinite(distance)
            ? null
            : {
                hours: duration / 3_600,
                distanceKm: distance / 1_000,
              };
      });
    });

    const matrix: RoutingMatrix = {
      locationIds: locations.map((location) => location.id),
      legs,
      fetchedAt: Date.now(),
    };
    writeCache(cacheKey, matrix);
    return matrix;
  });
}

export async function getRouteGeometry(locations: DatasetLocation[]): Promise<RouteGeometry> {
  if (locations.length < 2) throw new Error("At least two locations are required for routing.");

  const cacheKey = `route:${locationKey(locations)}`;
  const cached = readCache<RouteGeometry>(cacheKey);
  if (cached) return cached;

  return deduplicate(cacheKey, async () => {
    const url = `${OSRM_BASE_URL}/route/v1/driving/${coordinateList(
      locations,
    )}?overview=full&geometries=geojson&steps=false`;
    const response = await queuedRequest<OsrmRouteResponse>(url);
    const route = response.routes?.[0];
    const coordinates = route?.geometry?.coordinates;

    if (
      response.code !== "Ok" ||
      route?.geometry?.type !== "LineString" ||
      !coordinates ||
      coordinates.length < 2 ||
      !Number.isFinite(route.distance) ||
      !Number.isFinite(route.duration)
    ) {
      throw new Error(response.message || "Road geometry is unavailable for this route.");
    }

    const geometry: RouteGeometry = {
      coordinates,
      distanceKm: Number(route.distance) / 1_000,
      hours: Number(route.duration) / 3_600,
      fetchedAt: Date.now(),
    };
    writeCache(cacheKey, geometry);
    return geometry;
  });
}
