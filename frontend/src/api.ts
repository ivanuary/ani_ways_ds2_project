// Asks the Spring Boot backend (GET /api/routes) to score every stop order.
import { findLocation, type Plan, type Route } from "./planner";
import type { AgriFreshDataset } from "./dataset";

// What the backend sends back for one route.
type ServerRoute = {
  order: string[];
  stops: {
    id: string;
    distanceKm: number;
    hours: number;
    temperatureC: number;
    previous: number;
    timeLoss: number;
    temperatureLoss: number;
    quality: number;
    passing: boolean;
  }[];
  totalKm: number;
  totalHours: number;
  finalQuality: number;
  passing: boolean;
  firstFailing: string | null;
};

export type Coefficients = { alpha: number; beta: number };

const round = (value: number) => Math.round(value * 100) / 100;

export async function fetchRoutes(
  plan: Plan, //Contains the user's selected farm, markets, and threshold.
  dataset: AgriFreshDataset, //Contains the project's dataset information.
): Promise<{ routes: Route[]; coefficients: Coefficients }> {
  const query = new URLSearchParams({ start: plan.farmId, threshold: String(plan.threshold) });
  plan.marketIds.forEach((id) => query.append("stops", id));

  let response: Response;
  try {
    response = await fetch(`/api/routes?${query}`);
  } catch {
    throw new Error("The backend could not be reached. Is the Spring Boot server running?");
  }
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.message || `The route service returned HTTP ${response.status}.`);
  }

  const data: { alpha: number; beta: number; routes: ServerRoute[] } = await response.json();
  const locate = (id: string) => {
    const location = findLocation(dataset, id);
    if (!location) throw new Error(`The server returned an unknown location (${id}).`);
    return location;
  };

  const routes: Route[] = data.routes.map((route) => ({
    order: route.order.map(locate),
    stops: route.stops.map((stop) => ({
      market: locate(stop.id),
      previous: stop.previous,
      distanceKm: stop.distanceKm,
      hours: stop.hours,
      temperature: stop.temperatureC,
      timeLoss: stop.timeLoss,
      temperatureLoss: stop.temperatureLoss,
      loss: stop.timeLoss + stop.temperatureLoss,
      quality: stop.quality,
      passing: stop.passing,
    })),
    totalDistance: round(route.totalKm),
    totalHours: round(route.totalHours),
    finalQuality: round(route.finalQuality),
    available: true,
    passing: route.passing,
    firstFailing: route.firstFailing ? locate(route.firstFailing) : undefined,
  }));

  return { routes, coefficients: { alpha: data.alpha, beta: data.beta } };
}
