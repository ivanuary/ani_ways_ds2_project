export type LocationType = "Farm" | "Market";

export type DatasetLocation = {
  id: string;
  name: string;
  type: LocationType;
  latitude: number;
  longitude: number;
};

export type RouteConnection = {
  fromId: string;
  toId: string;
  distanceKm: number;
  estimatedHours: number;
  temperatureC: number | null;
};

export type AgriFreshDataset = {
  farms: DatasetLocation[];
  markets: DatasetLocation[];
  connections: Map<string, RouteConnection>;
  recordCount: number;
};

const REQUIRED_COLUMNS = [
  "from_id",
  "from_name",
  "from_type",
  "from_latitude",
  "from_longitude",
  "to_id",
  "to_name",
  "to_type",
  "to_latitude",
  "to_longitude",
  "distance_km",
  "estimated_hours",
  "temperature_c",
] as const;

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    const next = text[index + 1];

    if (character === '"') {
      if (quoted && next === '"') {
        field += '"';
        index += 1;
      } else {
        quoted = !quoted;
      }
    } else if (character === "," && !quoted) {
      row.push(field.trim());
      field = "";
    } else if ((character === "\n" || character === "\r") && !quoted) {
      if (character === "\r" && next === "\n") index += 1;
      row.push(field.trim());
      if (row.some((value) => value !== "")) rows.push(row);
      row = [];
      field = "";
    } else {
      field += character;
    }
  }

  row.push(field.trim());
  if (row.some((value) => value !== "")) rows.push(row);
  return rows;
}

function parseLocationType(value: string, rowNumber: number): LocationType {
  if (value === "Farm" || value === "Market") return value;
  throw new Error(`Invalid location type "${value}" on CSV row ${rowNumber}.`);
}

function parseNonnegative(value: string, field: string, rowNumber: number): number {
  const number = Number(value);
  if (!Number.isFinite(number) || number < 0) {
    throw new Error(`Invalid ${field} value on CSV row ${rowNumber}.`);
  }
  return number;
}

function parseOptionalTemperature(value: string): number | null {
  if (value.trim() === "") return null;
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? number : null;
}

function parseCoordinate(
  value: string,
  field: string,
  rowNumber: number,
  minimum: number,
  maximum: number,
): number {
  const number = Number(value);
  if (!Number.isFinite(number) || number < minimum || number > maximum) {
    throw new Error(`Invalid ${field} value on CSV row ${rowNumber}.`);
  }
  return number;
}

export function parseAgriFreshDataset(text: string): AgriFreshDataset {
  const rows = parseCsv(text.replace(/^\uFEFF/, ""));
  if (rows.length < 2) throw new Error("The CSV dataset is empty.");

  const headers = rows[0];
  const missingHeaders = REQUIRED_COLUMNS.filter((column) => !headers.includes(column));
  if (missingHeaders.length) {
    throw new Error(`CSV is missing required columns: ${missingHeaders.join(", ")}.`);
  }

  const indexOf = (column: (typeof REQUIRED_COLUMNS)[number]) => headers.indexOf(column);
  const locations = new Map<string, DatasetLocation>();
  const connections = new Map<string, RouteConnection>();

  const addLocation = (
    id: string,
    name: string,
    type: LocationType,
    latitude: number,
    longitude: number,
    rowNumber: number,
  ) => {
    if (!id || !name) throw new Error(`Missing location ID or name on CSV row ${rowNumber}.`);
    const existing = locations.get(id);
    if (
      existing &&
      (existing.name !== name ||
        existing.type !== type ||
        existing.latitude !== latitude ||
        existing.longitude !== longitude)
    ) {
      throw new Error(`Conflicting details for location ${id} on CSV row ${rowNumber}.`);
    }
    locations.set(id, { id, name, type, latitude, longitude });
  };

  rows.slice(1).forEach((values, rowIndex) => {
    const rowNumber = rowIndex + 2;
    const fromId = values[indexOf("from_id")] ?? "";
    const toId = values[indexOf("to_id")] ?? "";
    const fromName = values[indexOf("from_name")] ?? "";
    const toName = values[indexOf("to_name")] ?? "";
    const fromType = parseLocationType(values[indexOf("from_type")] ?? "", rowNumber);
    const toType = parseLocationType(values[indexOf("to_type")] ?? "", rowNumber);
    const fromLatitude = parseCoordinate(
      values[indexOf("from_latitude")] ?? "",
      "from_latitude",
      rowNumber,
      -90,
      90,
    );
    const fromLongitude = parseCoordinate(
      values[indexOf("from_longitude")] ?? "",
      "from_longitude",
      rowNumber,
      -180,
      180,
    );
    const toLatitude = parseCoordinate(
      values[indexOf("to_latitude")] ?? "",
      "to_latitude",
      rowNumber,
      -90,
      90,
    );
    const toLongitude = parseCoordinate(
      values[indexOf("to_longitude")] ?? "",
      "to_longitude",
      rowNumber,
      -180,
      180,
    );

    addLocation(fromId, fromName, fromType, fromLatitude, fromLongitude, rowNumber);
    addLocation(toId, toName, toType, toLatitude, toLongitude, rowNumber);

    const key = `${fromId}:${toId}`;
    if (fromId === toId) throw new Error(`Self-connection ${key} is not allowed.`);
    if (connections.has(key)) throw new Error(`Duplicate connection ${key} in the CSV.`);

    connections.set(key, {
      fromId,
      toId,
      distanceKm: parseNonnegative(values[indexOf("distance_km")] ?? "", "distance_km", rowNumber),
      estimatedHours: parseNonnegative(
        values[indexOf("estimated_hours")] ?? "",
        "estimated_hours",
        rowNumber,
      ),
      temperatureC: parseOptionalTemperature(values[indexOf("temperature_c")] ?? ""),
    });
  });

  const allLocations = [...locations.values()];
  const farms = allLocations
    .filter((location) => location.type === "Farm")
    .sort((a, b) => a.id.localeCompare(b.id));
  const markets = allLocations
    .filter((location) => location.type === "Market")
    .sort((a, b) => a.id.localeCompare(b.id));

  if (!farms.length || !markets.length) {
    throw new Error("The CSV must include at least one farm and one market.");
  }

  return { farms, markets, connections, recordCount: rows.length - 1 };
}

export async function loadAgriFreshDataset(): Promise<AgriFreshDataset> {
  const response = await fetch(`${import.meta.env.BASE_URL}data/agrifresh_master_dataset.csv`);
  if (!response.ok) throw new Error(`Dataset request failed (${response.status}).`);
  return parseAgriFreshDataset(await response.text());
}

export function connectionKey(fromId: string, toId: string) {
  return `${fromId}:${toId}`;
}
