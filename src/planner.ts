// The delivery math: try every stop order and estimate freshness at each stop.
import { connectionKey, type AgriFreshDataset, type DatasetLocation } from "./dataset";
import type { RoutingMatrix } from "./osrm";

export type Plan = {
  farmId: string;
  marketIds: string[];
  threshold: number | ""; // minimum freshness (%). "" while the user is typing.
};

// One stop on a route, with the numbers behind its freshness score.
export type Stop = {
  market: DatasetLocation;
  previous: number; // freshness before this leg
  distanceKm: number;
  hours: number;
  temperature: number;
  timeLoss: number;
  temperatureLoss: number;
  loss: number;
  quality: number; // freshness after this leg
  passing: boolean;
};

// One possible stop order.
export type Route = {
  order: DatasetLocation[];
  stops: Stop[];
  totalDistance: number;
  totalHours: number;
  finalQuality: number;
  available: boolean; // false when road or temperature data is missing
  passing: boolean; // true when every stop stays at or above the threshold
  firstFailing?: DatasetLocation;
  missingLeg?: { from: string; to: string; reason: "temperature" | "routing" };
};

export const STARTING_FRESHNESS = 100;
export const TIME_DECAY_COEFFICIENT = 1.5; // points lost per travel hour
export const TEMPERATURE_DECAY_COEFFICIENT = 0.1; // points lost per °C on each leg

export const MIN_MARKETS = 2;
export const MAX_MARKETS = 6;

export const emptyPlan = (): Plan => ({ farmId: "", marketIds: [], threshold: 75 });

// ---------- Small helpers ----------

export function factorial(n: number): number {
  return n <= 1 ? 1 : n * factorial(n - 1);
}

const round = (value: number) => Math.round(value * 100) / 100;

// 12 -> "12", 12.3456 -> "12.35"
export const formatNumber = (value: number) => String(round(value));

// Every possible ordering of a list. [A, B] -> [[A, B], [B, A]]
function permutations<T>(items: T[]): T[][] {
  if (items.length <= 1) return [items];
  const result: T[][] = [];
  items.forEach((item, index) => {
    const others = items.filter((_, i) => i !== index);
    permutations(others).forEach((rest) => result.push([item, ...rest]));
  });
  return result;
}

export function findLocation(dataset: AgriFreshDataset, id: string) {
  return [...dataset.farms, ...dataset.markets].find((location) => location.id === id);
}

export function getSelectedMarkets(plan: Plan, dataset: AgriFreshDataset) {
  return dataset.markets.filter((market) => plan.marketIds.includes(market.id));
}

// Lists farm/market pairs the CSV has no connection for (e.g. "Farm → Market").
export function getMissingConnections(plan: Plan, dataset: AgriFreshDataset) {
  const missing: string[] = [];
  for (const fromId of [plan.farmId, ...plan.marketIds]) {
    for (const toId of plan.marketIds) {
      if (fromId !== toId && !dataset.connections.has(connectionKey(fromId, toId))) {
        const from = findLocation(dataset, fromId)?.name ?? fromId;
        const to = findLocation(dataset, toId)?.name ?? toId;
        missing.push(`${from} → ${to}`);
      }
    }
  }
  return missing;
}

// ---------- Main calculation ----------

// Q(k) = Q(k-1) - [ α × travel hours + β × temperature ]
export function calculateRoutes(
  plan: Plan,
  dataset: AgriFreshDataset,
  routing: RoutingMatrix,
): Route[] {
  const threshold = Number(plan.threshold);
  const markets = getSelectedMarkets(plan, dataset);

  return permutations(markets).map((order) => {
    const stops: Stop[] = [];
    let missingLeg: Route["missingLeg"];
    let quality = STARTING_FRESHNESS;
    let totalDistance = 0;
    let totalHours = 0;
    let fromId = plan.farmId;

    for (const market of order) {
      const key = connectionKey(fromId, market.id);
      const temperature = dataset.connections.get(key)?.temperatureC ?? null;
      const road = routing.legs[key];

      // Without both numbers the route cannot be scored, so stop here.
      if (temperature === null || !road) {
        missingLeg = {
          from: findLocation(dataset, fromId)?.name ?? fromId,
          to: market.name,
          reason: temperature === null ? "temperature" : "routing",
        };
        break;
      }

      const previous = quality;
      const timeLoss = TIME_DECAY_COEFFICIENT * road.hours;
      const temperatureLoss = TEMPERATURE_DECAY_COEFFICIENT * temperature;
      const loss = timeLoss + temperatureLoss;
      quality = previous - loss;
      totalDistance += road.distanceKm;
      totalHours += road.hours;

      stops.push({
        market,
        previous,
        distanceKm: road.distanceKm,
        hours: road.hours,
        temperature,
        timeLoss,
        temperatureLoss,
        loss,
        quality,
        passing: quality >= threshold,
      });
      fromId = market.id;
    }

    const firstFailing = stops.find((stop) => !stop.passing)?.market;
    return {
      order,
      stops,
      totalDistance: round(totalDistance),
      totalHours: round(totalHours),
      finalQuality: round(quality),
      available: !missingLeg,
      passing: !missingLeg && !firstFailing,
      firstFailing,
      missingLeg,
    };
  });
}

// Best route first: passing routes, then higher freshness, then shorter time.
export function rankRoutes(routes: Route[]) {
  return routes
    .filter((route) => route.available)
    .sort(
      (a, b) =>
        Number(b.passing) - Number(a.passing) ||
        b.finalQuality - a.finalQuality ||
        a.totalHours - b.totalHours,
    );
}
