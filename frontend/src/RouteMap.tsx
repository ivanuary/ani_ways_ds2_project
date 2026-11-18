import { useEffect, useRef, useState } from "react";
import * as L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { DatasetLocation } from "./dataset";
import { getRouteGeometry } from "./osrm";

type MapStop = {
  market: DatasetLocation;
  quality: number;
  passing: boolean;
};

type RouteMapProps = {
  farm: DatasetLocation;
  stops: MapStop[];
};

function markerIcon(label: string, kind: "farm" | "passing" | "failing") {
  return L.divIcon({
    className: "route-map-leaflet-icon",
    html: `<span class="route-map-marker ${kind}">${label}</span>`,
    iconSize: [34, 34],
    iconAnchor: [17, 17],
    popupAnchor: [0, -18],
  });
}

function popupContent(location: DatasetLocation, prefix: string, freshness?: number) {
  const wrapper = document.createElement("div");
  const label = document.createElement("strong");
  const name = document.createElement("span");
  label.textContent = prefix;
  name.textContent = `${location.id} — ${location.name}`;
  wrapper.className = "route-map-popup";
  wrapper.append(label, name);
  if (freshness !== undefined) {
    const quality = document.createElement("span");
    quality.textContent = `Estimated freshness: ${Math.round(freshness * 100) / 100}%`;
    wrapper.append(quality);
  }
  return wrapper;
}

export default function RouteMap({ farm, stops }: RouteMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [geometryStatus, setGeometryStatus] = useState<"loading" | "ready" | "error">("loading");
  const [geometryError, setGeometryError] = useState("");
  const [tileError, setTileError] = useState(false);

  useEffect(() => {
    if (!containerRef.current) return;
    let cancelled = false;

    const map = L.map(containerRef.current, {
      attributionControl: true,
      scrollWheelZoom: false,
      minZoom: 5,
      zoomControl: true,
    });

    const tiles = L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    });
    tiles.on("tileerror", () => setTileError(true));
    tiles.addTo(map);

    const locations = [farm, ...stops.map((stop) => stop.market)];
    const points = locations.map(
      (location) => [location.latitude, location.longitude] as L.LatLngTuple,
    );

    L.marker(points[0], { icon: markerIcon("F", "farm") })
      .bindPopup(popupContent(farm, "Starting farm"))
      .addTo(map);

    stops.forEach((stop, index) => {
      L.marker(points[index + 1], {
        icon: markerIcon(String(index + 1), stop.passing ? "passing" : "failing"),
      })
        .bindPopup(popupContent(stop.market, `Stop ${index + 1}`, stop.quality))
        .addTo(map);
    });

    map.fitBounds(L.latLngBounds(points), {
      padding: [34, 34],
      maxZoom: 11,
    });

    setGeometryStatus("loading");
    setGeometryError("");
    getRouteGeometry(locations)
      .then((geometry) => {
        if (cancelled) return;
        const roadPoints = geometry.coordinates.map(
          ([longitude, latitude]) => [latitude, longitude] as L.LatLngTuple,
        );
        L.polyline(roadPoints, {
          color: "#526F2B",
          weight: 4,
          opacity: 0.9,
          lineCap: "round",
          lineJoin: "round",
        }).addTo(map);
        map.fitBounds(L.latLngBounds(roadPoints), {
          padding: [28, 28],
          maxZoom: 12,
        });
        setGeometryStatus("ready");
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setGeometryStatus("error");
        setGeometryError(
          error instanceof Error ? error.message : "Road geometry could not be loaded.",
        );
      });

    window.setTimeout(() => map.invalidateSize(), 0);

    return () => {
      cancelled = true;
      map.remove();
    };
  }, [farm, stops]);

  return (
    <div className="route-map-shell">
      <div
        ref={containerRef}
        className="route-map-canvas"
        role="region"
        aria-label="Interactive recommended road route map"
      />
      <div className={`route-map-note ${geometryStatus === "error" ? "error" : ""}`}>
        <span>
          {geometryStatus === "loading" && "Loading road geometry…"}
          {geometryStatus === "ready" && "Road route from OSRM"}
          {geometryStatus === "error" && geometryError}
        </span>
        <span>
          {tileError ? "OpenStreetMap tiles unavailable" : "Travel estimates · not live traffic"}
        </span>
      </div>
    </div>
  );
}
