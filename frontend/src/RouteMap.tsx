// Interactive map (Leaflet + OpenStreetMap) showing the recommended route.
import { useEffect, useRef, useState } from "react";
import * as L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { DatasetLocation } from "./dataset";
import { getRouteLine } from "./osrm";

type Props = {
  farm: DatasetLocation;
  stops: { market: DatasetLocation; quality: number; passing: boolean }[];
};

// A round numbered marker. kind is "farm", "passing" or "failing" (it sets the color).
function makeMarker(label: string, kind: string) {
  return L.divIcon({
    className: "map-marker-wrapper",
    html: `<span class="map-marker ${kind}">${label}</span>`,
    iconSize: [34, 34],
    iconAnchor: [17, 17],
    popupAnchor: [0, -18],
  });
}

// Popup text. Built with textContent so names from the CSV can never inject HTML.
function makePopup(title: string, place: DatasetLocation, quality?: number) {
  const popup = document.createElement("div");
  popup.className = "map-popup";
  const lines = [title, `${place.id} — ${place.name}`];
  if (quality !== undefined) lines.push(`Estimated freshness: ${Math.round(quality * 100) / 100}%`);
  lines.forEach((line, index) => {
    const element = document.createElement(index === 0 ? "strong" : "span");
    element.textContent = line;
    popup.append(element);
  });
  return popup;
}

export default function RouteMap({ farm, stops }: Props) {
  const mapElement = useRef<HTMLDivElement>(null);
  const [lineStatus, setLineStatus] = useState<"loading" | "ready" | string>("loading");
  const [tilesFailed, setTilesFailed] = useState(false);

  useEffect(() => {
    if (!mapElement.current) return;
    let cancelled = false;

    const map = L.map(mapElement.current, { scrollWheelZoom: false, minZoom: 5 });
    const tiles = L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    });
    tiles.on("tileerror", () => setTilesFailed(true));
    tiles.addTo(map);

    // Markers: farm first, then each stop in order
    const places = [farm, ...stops.map((stop) => stop.market)];
    const points = places.map((place) => L.latLng(place.latitude, place.longitude));

    L.marker(points[0], { icon: makeMarker("F", "farm") })
      .bindPopup(makePopup("Starting farm", farm))
      .addTo(map);
    stops.forEach((stop, index) => {
      L.marker(points[index + 1], {
        icon: makeMarker(String(index + 1), stop.passing ? "passing" : "failing"),
      })
        .bindPopup(makePopup(`Stop ${index + 1}`, stop.market, stop.quality))
        .addTo(map);
    });
    map.fitBounds(L.latLngBounds(points), { padding: [34, 34], maxZoom: 11 });

    // Draw the real road line once OSRM sends it
    setLineStatus("loading");
    getRouteLine(places)
      .then((line) => {
        if (cancelled) return;
        const roadPoints = line.map(([longitude, latitude]) => L.latLng(latitude, longitude));
        L.polyline(roadPoints, { color: "#526F2B", weight: 4, opacity: 0.9 }).addTo(map);
        map.fitBounds(L.latLngBounds(roadPoints), { padding: [28, 28], maxZoom: 12 });
        setLineStatus("ready");
      })
      .catch((error) => {
        if (cancelled) return;
        setLineStatus(error instanceof Error ? error.message : "Road geometry could not be loaded.");
      });

    setTimeout(() => map.invalidateSize(), 0);

    // Clean up when the map is removed from the page
    return () => {
      cancelled = true;
      map.remove();
    };
  }, [farm, stops]);

  const hasError = lineStatus !== "loading" && lineStatus !== "ready";

  return (
    <div className="map">
      <div
        ref={mapElement}
        className="map-canvas"
        role="region"
        aria-label="Interactive recommended road route map"
      />
      <div className={hasError ? "map-note error" : "map-note"}>
        <span>
          {lineStatus === "loading" && "Loading road geometry…"}
          {lineStatus === "ready" && "Road route from OSRM"}
          {hasError && lineStatus}
        </span>
        <span>{tilesFailed ? "OpenStreetMap tiles unavailable" : "Travel estimates · not live traffic"}</span>
      </div>
    </div>
  );
}
