import { Fragment, useMemo, useState } from "react";
import type { AgriFreshDataset } from "../dataset";
import type { RoutingMatrix } from "../osrm";
import { calculateRoutes, formatNumber, type Plan, type Route } from "../planner";

type Filter = "all" | "passing" | "rejected" | "unavailable";

// Each route is either passing, rejected (below the threshold) or unavailable (missing data)
function getStatus(route: Route): "passing" | "rejected" | "unavailable" {
  if (!route.available) return "unavailable";
  return route.passing ? "passing" : "rejected";
}

// Best freshness first (shorter travel time breaks a tie)
function sortRoutes(routes: Route[]) {
  return [...routes].sort((a, b) => {
    // Unavailable routes always go to the bottom
    if (a.available !== b.available) return Number(b.available) - Number(a.available);
    return b.finalQuality - a.finalQuality || a.totalHours - b.totalHours;
  });
}

// Short sentence explaining why a route did not pass
function getProblem(route: Route) {
  if (route.missingLeg) {
    const { reason, from, to } = route.missingLeg;
    return `${reason === "routing" ? "Road data unavailable" : "Missing temperature"}: ${from} → ${to}`;
  }
  return `First below threshold: ${route.firstFailing?.name}`;
}

type ComparisonProps = {
  plan: Plan;
  routing: RoutingMatrix;
  dataset: AgriFreshDataset;
  onBack: () => void;
};

export default function Comparison({ plan, routing, dataset, onBack }: ComparisonProps) {
  const routes = useMemo(() => calculateRoutes(plan, dataset, routing), [plan, dataset, routing]);
  const [filter, setFilter] = useState<Filter>("all");
  const [openRow, setOpenRow] = useState<number | null>(0);

  const count = (status: string) => routes.filter((route) => getStatus(route) === status).length;
  const shown = sortRoutes(routes.filter((route) => filter === "all" || getStatus(route) === filter));

  return (
    <div className="page">
      <div className="container">
        <button className="text-link" onClick={onBack}>
          ← Back to Results
        </button>
        <h1>Route Comparison</h1>
        <p className="page-subtitle">Inspect each evaluated stop order.</p>

        <div className="stats">
          <div className="stat">
            <span>Routes evaluated</span>
            <strong>{routes.length}</strong>
          </div>
          <div className="stat">
            <span>Passing routes</span>
            <strong>{count("passing")}</strong>
          </div>
          <div className="stat">
            <span>Rejected routes</span>
            <strong>{count("rejected")}</strong>
          </div>
          <div className="stat">
            <span>Unavailable routes</span>
            <strong>{count("unavailable")}</strong>
          </div>
        </div>

        <div className="card">
          <div className="table-controls">
            <div className="filter-buttons">
              {(["all", "passing", "rejected", "unavailable"] as Filter[]).map((value) => (
                <button
                  className={filter === value ? "active" : ""}
                  onClick={() => setFilter(value)}
                  key={value}
                >
                  {value[0].toUpperCase() + value.slice(1)}
                </button>
              ))}
            </div>
          </div>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>#</th>
                  <th>Route order</th>
                  <th>Total time</th>
                  <th>Final freshness</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {shown.map((route, index) => {
                  const status = getStatus(route);
                  const isOpen = openRow === index;
                  return (
                    <Fragment key={route.order.map((market) => market.id).join("-")}>
                      <tr>
                        <td>{index + 1}</td>
                        <td>
                          <strong>{route.order.map((market) => market.name).join(" → ")}</strong>
                        </td>
                        <td>{route.available ? `${formatNumber(route.totalHours)} hours` : "—"}</td>
                        <td>
                          <strong>{route.available ? `${formatNumber(route.finalQuality)}%` : "—"}</strong>
                        </td>
                        <td>
                          <span className={`status ${status}`}>
                            {status[0].toUpperCase() + status.slice(1)}
                          </span>
                        </td>
                        <td>
                          <button className="text-link" onClick={() => setOpenRow(isOpen ? null : index)}>
                            {isOpen ? "Hide Details" : "View Details"}
                          </button>
                        </td>
                      </tr>

                      {isOpen && (
                        <tr className="details-row">
                          <td colSpan={6}>
                            <p className="small-note">
                              <strong>Calculation details</strong>
                              {!route.passing && ` · ${getProblem(route)}`}
                            </p>
                            <table>
                              <thead>
                                <tr>
                                  <th>Stop</th>
                                  <th>Distance</th>
                                  <th>Travel time</th>
                                  <th>Temperature</th>
                                  <th>Previous</th>
                                  <th>Time loss</th>
                                  <th>Temp. loss</th>
                                  <th>New score</th>
                                </tr>
                              </thead>
                              <tbody>
                                {route.stops.map((stop) => (
                                  <tr key={stop.market.id}>
                                    <td>{stop.market.name}</td>
                                    <td>{formatNumber(stop.distanceKm)} km</td>
                                    <td>{formatNumber(stop.hours)} h</td>
                                    <td>{formatNumber(stop.temperature)}°C</td>
                                    <td>{formatNumber(stop.previous)}%</td>
                                    <td>−{formatNumber(stop.timeLoss)}</td>
                                    <td>−{formatNumber(stop.temperatureLoss)}</td>
                                    <td>
                                      <strong>{formatNumber(stop.quality)}%</strong>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
          {shown.length === 0 && <p className="empty">No routes match this filter.</p>}
        </div>
      </div>
    </div>
  );
}
