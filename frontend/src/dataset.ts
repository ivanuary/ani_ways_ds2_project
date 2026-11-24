// Loads the CSV file (public/data/agrifresh_master_dataset.csv) and turns it
// into farms, markets and a lookup of temperatures for each connection.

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
  // Key is "fromId:toId". temperatureC is null when the CSV has no valid temperature.
  connections: Map<string, { temperatureC: number | null }>;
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
];

export function connectionKey(fromId: string, toId: string) {
  return `${fromId}:${toId}`;
}

// Splits CSV text into rows of cells. Handles "quoted, values" and "" escapes.
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let insideQuotes = false;

  const endCell = () => {
    row.push(cell.trim());
    cell = "";
  };
  const endRow = () => {
    endCell();
    if (row.some((value) => value !== "")) rows.push(row);
    row = [];
  };

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (char === '"' && insideQuotes && text[i + 1] === '"') {
      cell += '"';
      i++;
    } else if (char === '"') {
      insideQuotes = !insideQuotes;
    } else if (char === "," && !insideQuotes) {
      endCell();
    } else if ((char === "\n" || char === "\r") && !insideQuotes) {
      if (char === "\r" && text[i + 1] === "\n") i++;
      endRow();
    } else {
      cell += char;
    }
  }
  endRow();
  return rows;
}

// Reads a number from a CSV cell and throws a helpful error if it is not valid.
function readNumber(value: string, column: string, rowNumber: number, min: number, max = Infinity) {
  const number = Number(value);
  if (value === "" || !Number.isFinite(number) || number < min || number > max) {
    throw new Error(`Invalid ${column} value on CSV row ${rowNumber}.`);
  }
  return number;
}

export function parseAgriFreshDataset(text: string): AgriFreshDataset {
  const rows = parseCsv(text.replace(/^﻿/, ""));
  if (rows.length < 2) throw new Error("The CSV dataset is empty.");

  const headers = rows[0];
  const missing = REQUIRED_COLUMNS.filter((column) => !headers.includes(column));
  if (missing.length) throw new Error(`CSV is missing required columns: ${missing.join(", ")}.`);

  const locations = new Map<string, DatasetLocation>();
  const connections: AgriFreshDataset["connections"] = new Map();

  // Adds a location, or checks that a repeated location has the same details.
  const addLocation = (location: DatasetLocation, rowNumber: number) => {
    if (!location.id || !location.name) {
      throw new Error(`Missing location ID or name on CSV row ${rowNumber}.`);
    }
    const saved = locations.get(location.id);
    if (saved && JSON.stringify(saved) !== JSON.stringify(location)) {
      throw new Error(`Conflicting details for location ${location.id} on CSV row ${rowNumber}.`);
    }
    locations.set(location.id, location);
  };

  rows.slice(1).forEach((cells, index) => {
    const rowNumber = index + 2;
    const row: Record<string, string> = {};
    headers.forEach((header, i) => (row[header] = cells[i] ?? ""));

    // Read the "from" and "to" locations
    const [from, to] = (["from", "to"] as const).map((side) => {
      const type = row[`${side}_type`];
      if (type !== "Farm" && type !== "Market") {
        throw new Error(`Invalid location type "${type}" on CSV row ${rowNumber}.`);
      }
      const location: DatasetLocation = {
        id: row[`${side}_id`],
        name: row[`${side}_name`],
        type,
        latitude: readNumber(row[`${side}_latitude`], `${side}_latitude`, rowNumber, -90, 90),
        longitude: readNumber(row[`${side}_longitude`], `${side}_longitude`, rowNumber, -180, 180),
      };
      addLocation(location, rowNumber);
      return location;
    });

    // Road numbers are checked here, but the app gets real ones from OSRM.
    readNumber(row.distance_km, "distance_km", rowNumber, 0);
    readNumber(row.estimated_hours, "estimated_hours", rowNumber, 0);

    const key = connectionKey(from.id, to.id);
    if (from.id === to.id) throw new Error(`Self-connection ${key} is not allowed.`);
    if (connections.has(key)) throw new Error(`Duplicate connection ${key} in the CSV.`);

    // A missing or invalid temperature is allowed. That route is shown as "Unavailable".
    const temperature = Number(row.temperature_c);
    const validTemperature = row.temperature_c !== "" && Number.isFinite(temperature) && temperature >= 0;
    connections.set(key, { temperatureC: validTemperature ? temperature : null });
  });

  const all = [...locations.values()].sort((a, b) => a.id.localeCompare(b.id));
  const farms = all.filter((location) => location.type === "Farm");
  const markets = all.filter((location) => location.type === "Market");
  if (!farms.length || !markets.length) {
    throw new Error("The CSV must include at least one farm and one market.");
  }

  return { farms, markets, connections };
}

export async function loadAgriFreshDataset(): Promise<AgriFreshDataset> {
  const response = await fetch(`${import.meta.env.BASE_URL}data/agrifresh_master_dataset.csv`);
  if (!response.ok) throw new Error(`Dataset request failed (${response.status}).`);
  return parseAgriFreshDataset(await response.text());
}
