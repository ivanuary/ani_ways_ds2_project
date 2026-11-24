// Loads farms, markets and connections from the Spring Boot backend (GET /api/dataset).
// The backend reads them from src/main/resources/data/locations.csv and paths.csv.

export type DatasetLocation = {
  id: string;
  name: string;
  type: "Farm" | "Market";
  latitude: number;
  longitude: number;
};

export type AgriFreshDataset = {
  farms: DatasetLocation[];
  markets: DatasetLocation[];
  // Key is "fromId:toId". Both directions are included.
  connections: Map<string, { distanceKm: number; temperatureC: number }>;
};

type DatasetResponse = {
  locations: { id: string; name: string; type: string; latitude: number; longitude: number }[];
  paths: { from: string; to: string; distanceKm: number; temperatureC: number }[];
};

export function connectionKey(fromId: string, toId: string) {
  return `${fromId}:${toId}`;
}

// The backend writes types as "farm" / "market"; the app shows "Farm" / "Market".
function toType(type: string): DatasetLocation["type"] {
  if (type === "farm") return "Farm";
  if (type === "market") return "Market";
  throw new Error(`Unknown location type "${type}" from the server.`);
}

export async function loadAgriFreshDataset(): Promise<AgriFreshDataset> {
  let response: Response;
  try {
    response = await fetch("/api/dataset");
  } catch {
    throw new Error("The backend could not be reached. Is the Spring Boot server running?");
  }
  if (!response.ok) throw new Error(`Dataset request failed (${response.status}).`);

  const data: DatasetResponse = await response.json();
  const locations = data.locations
    .map((location) => ({ ...location, type: toType(location.type) }))
    .sort((a, b) => a.id.localeCompare(b.id));

  const farms = locations.filter((location) => location.type === "Farm");
  const markets = locations.filter((location) => location.type === "Market");
  if (!farms.length || !markets.length) {
    throw new Error("The dataset must include at least one farm and one market.");
  }

  const connections: AgriFreshDataset["connections"] = new Map();
  data.paths.forEach((path) =>
    connections.set(connectionKey(path.from, path.to), {
      distanceKm: path.distanceKm,
      temperatureC: path.temperatureC,
    }),
  );

  return { farms, markets, connections };
}
