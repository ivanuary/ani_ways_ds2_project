import { lazy, Suspense, useMemo } from "react";
import type { AgriFreshDataset } from "../dataset";
import type { RoutingMatrix } from "../osrm";
import {
  STARTING_FRESHNESS,
  TEMPERATURE_DECAY_COEFFICIENT,
  TIME_DECAY_COEFFICIENT,
  calculateRoutes,
  factorial,
  formatNumber,
  rankRoutes,
  type Plan,
  type Route,
} from "../planner";
import { Kicker } from "../components/Shared";

// The map library is large, so it only loads when the map is shown.
const RouteMap = lazy(() => import("../RouteMap"));

type ResultsProps = {
  plan: Plan;
  routing: RoutingMatrix;
  dataset: AgriFreshDataset;
  onEdit: () => void;
  onCompare: () => void;
  onNew: () => void;
};

export default function Results({ plan, routing, dataset, onEdit, onCompare, onNew }: ResultsProps) {
  const routes = useMemo(() => calculateRoutes(plan, dataset, routing), [plan, dataset, routing]);
  const ranked = rankRoutes(routes);
  const best = ranked[0];
  const hasPassing = Boolean(best?.passing);
  const threshold = Number(plan.threshold);
  const farm = dataset.farms.find((item) => item.id === plan.farmId);

  // How many routes tie with the best one
  const tiedCount = ranked.filter(
    (route) =>
      route.passing === best?.passing &&
      route.finalQuality === best.finalQuality &&
      route.totalHours === best.totalHours,
  ).length;

  // Case 1: no route has complete road and temperature data
  if (!best) {
    const leg = routes.find((route) => route.missingLeg)?.missingLeg;
    return (
      <div className="page">
        <div className="container">
          <div className="page-header">
            <div>
              <Kicker>Dataset incomplete</Kicker>
              <h1>Delivery Results</h1>
              <p className="page-subtitle">No complete route can be evaluated.</p>
            </div>
            <button className="button secondary small no-print" onClick={onEdit}>
              Edit Inputs
            </button>
          </div>

          <div className="notice">
            <span className="notice-icon">!</span>
            <div>
              <h2>No route has complete road and temperature data.</h2>
              <p>
                The affected connection {leg ? `is ${leg.from} → ${leg.to}` : "could not be identified"}.
                No fallback {leg?.reason === "routing" ? "road data" : "temperature"} was used.
              </p>
              <span className="status unavailable">Unavailable</span>
            </div>
          </div>

          <div className="stats">
            <Stat label="Routes evaluated" value={routes.length} />
            <Stat label="Unavailable routes" value={routes.length} />
          </div>

          <div className="button-row no-print">
            <button className="button primary" onClick={onCompare}>
              Inspect All Routes
            </button>
            <button className="button secondary" onClick={onNew}>
              Start New Plan
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Case 2: at least one route can be evaluated
  return (
    <div className="page">
      <div className="container">
        <div className="page-header">
          <div>
            <h1>Delivery Results</h1>
            <p className="page-subtitle">OSRM road estimates with CSV temperature data</p>
          </div>
          <div className="button-row no-print">
            <button className="button secondary small" onClick={onEdit}>
              Edit Inputs
            </button>
          </div>
        </div>

        {!hasPassing && (
          <div className="notice">
            <span className="notice-icon">!</span>
            <div>
              <h2>No route meets the selected requirement.</h2>
              <p>
                The best-scoring route finishes at <strong>{formatNumber(best.finalQuality)}%</strong>{" "}
                and first falls below {threshold}% at <strong>{best.firstFailing?.name}</strong>.
              </p>
              <p>Try fewer stops, separate trips, or improved cooling.</p>
              <span className="status rejected">Best available · Rejected</span>
            </div>
          </div>
        )}

        <section className={hasPassing ? "recommendation" : "recommendation failing"}>
          <div className="recommendation-top">
            <h2>{hasPassing ? "Recommended route" : "Best-scoring route"}</h2>
            <span className={hasPassing ? "status passing" : "status rejected"}>
              {hasPassing ? "Passing" : "Rejected"}
            </span>
          </div>

          <div className="route-line">
            <span className="route-node origin">{farm?.name}</span>
            {best.order.map((market) => (
              <span className="route-step" key={market.id}>
                → <span className="route-node">{market.name}</span>
              </span>
            ))}
          </div>
          {tiedCount > 1 && <p className="small-note">{tiedCount} routes are equally recommended.</p>}

          <div className="stats">
            <Stat label="Total road distance" value={`${formatNumber(best.totalDistance)} km`} />
            <Stat label="Estimated road time" value={`${formatNumber(best.totalHours)} hours`} />
            <Stat label="Estimated final freshness" value={`${formatNumber(best.finalQuality)}%`} />
            <Stat label="Routes evaluated" value={routes.length} />
          </div>
        </section>

        {farm && (
          <section className="card">
            <div className="card-heading">
              <div>
                <h2>{hasPassing ? "Recommended route map" : "Best available route map"}</h2>
              </div>
              <span className="badge neutral">OSRM route</span>
            </div>
            <Suspense fallback={<div className="map-loading">Loading road map…</div>}>
              <RouteMap farm={farm} stops={best.stops} />
            </Suspense>
          </section>
        )}

        <section className="card">
          <div className="card-heading">
            <div>
              <h2>Quality by stop</h2>
            </div>
            <span className="small-note">Threshold: {threshold}%</span>
          </div>
          <QualityChart route={best} threshold={threshold} />
        </section>

        <section className="card">
          <div className="card-heading">
            <div>
              <h2>Stop details</h2>
            </div>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Stop</th>
                  <th>Road distance</th>
                  <th>Road time</th>
                  <th>Temperature</th>
                  <th>Quality loss</th>
                  <th>Remaining</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {best.stops.map((stop) => (
                  <tr key={stop.market.id}>
                    <td>
                      <strong>{stop.market.name}</strong>
                    </td>
                    <td>{formatNumber(stop.distanceKm)} km</td>
                    <td>{formatNumber(stop.hours)} h</td>
                    <td>{formatNumber(stop.temperature)}°C</td>
                    <td>−{formatNumber(stop.loss)} points</td>
                    <td>
                      <strong>{formatNumber(stop.quality)}%</strong>
                    </td>
                    <td>
                      <span className={stop.passing ? "status passing" : "status rejected"}>
                        {stop.passing ? "Pass" : "Below threshold"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <Calculations route={best} marketCount={plan.marketIds.length} />

        <div className="button-row no-print">
          <button className="button primary" onClick={onCompare}>
            Compare All {routes.length} Routes
          </button>
          <button className="button secondary" onClick={onNew}>
            Start New Plan
          </button>
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="stat">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

// A bar for each stop, with a dashed line at the minimum freshness
function QualityChart({ route, threshold }: { route: Route; threshold: number }) {
  const bars = [
    { name: "Departure", quality: STARTING_FRESHNESS },
    ...route.stops.map((stop) => ({ name: stop.market.name, quality: stop.quality })),
  ];

  return (
    <div className="chart">
      {bars.map((bar, index) => (
        <div className="chart-row" key={index}>
          <div className="chart-label">
            <strong>{bar.name}</strong>
            <span>{formatNumber(bar.quality)}%</span>
          </div>
          <div className="chart-track">
            <div className="chart-bar" style={{ width: `${Math.max(0, bar.quality)}%` }} />
            <div className="chart-threshold" style={{ left: `${threshold}%` }} />
          </div>
        </div>
      ))}
    </div>
  );
}

// The "View Calculations" section: formulas and the numbers plugged into them
function Calculations({ route, marketCount }: { route: Route; marketCount: number }) {
  return (
    <details className="card calculations">
      <summary>View Calculations</summary>

      <div className="grid two">
        <div className="formula-box">
          <span>Permutations</span>
          <code>P(n,n) = n!</code>
          <code>
            P({marketCount},{marketCount}) = {marketCount}! = {factorial(marketCount)}
          </code>
        </div>
        <div className="formula-box">
          <span>Recursive definition</span>
          <code>Q(0) = {STARTING_FRESHNESS}</code>
          <code>Q(k) = Q(k−1) − [α × travel hours(k) + β × temperature(k)]</code>
          <code>
            α = {TIME_DECAY_COEFFICIENT} · β = {TEMPERATURE_DECAY_COEFFICIENT}
          </code>
        </div>
      </div>

      <div className="grid two" style={{ marginTop: 18 }}>
        {route.stops.map((stop, index) => (
          <div className="formula-box" key={stop.market.id}>
            <strong>
              {index + 1}. {stop.market.name}
            </strong>
            <code>
              Q({index + 1}) = {formatNumber(stop.previous)} − [({TIME_DECAY_COEFFICIENT} ×{" "}
              {formatNumber(stop.hours)}) + ({TEMPERATURE_DECAY_COEFFICIENT} ×{" "}
              {formatNumber(stop.temperature)})]
            </code>
            <code>
              = {formatNumber(stop.previous)} − [{formatNumber(stop.timeLoss)} +{" "}
              {formatNumber(stop.temperatureLoss)}] = {formatNumber(stop.quality)}%
            </code>
          </div>
        ))}
      </div>
    </details>
  );
}
