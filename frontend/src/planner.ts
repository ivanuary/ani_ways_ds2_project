// Shared types and helpers for delivery plans. The route math itself (every stop order and the
// freshness at each stop) runs on the Spring Boot backend; see api.ts.
import { connectionKey, type AgriFreshDataset, type DatasetLocation } from "./dataset";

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
  available: boolean; // always true now: the backend dataset has every connection
  passing: boolean; // true when every stop stays at or above the threshold
  firstFailing?: DatasetLocation;
  missingLeg?: { from: string; to: string; reason: "temperature" | "routing" };
};

export const STARTING_FRESHNESS = 100; // matches Q(0) on the backend
// Shown on the static "How It Works" page only. They must match ALPHA and BETA in the backend's
// FreshnessCalculator.java. Results use the values the backend sends back.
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
