import { Fragment, lazy, Suspense, useEffect, useMemo, useState } from "react";
import {
  type AgriFreshDataset,
  type DatasetLocation,
  connectionKey,
  loadAgriFreshDataset,
} from "./dataset";
import { getRoutingMatrix, type RoutingMatrix } from "./osrm";
import carabaoMascot from "./assets/carabao-mascot.png";

const RouteMap = lazy(() => import("./RouteMap"));

type Page = "home" | "planner" | "results" | "comparison" | "how";
type Plan = {
  farmId: string;
  marketIds: string[];
  threshold: number | "";
};
type CompletedPlan = {
  plan: Plan;
  routing: RoutingMatrix;
};
type StopResult = {
  market: DatasetLocation;
  previous: number;
  distanceKm: number;
  hours: number;
  temperature: number;
  timeLoss: number;
  temperatureLoss: number;
  loss: number;
  quality: number;
  passing: boolean;
};
type RouteResult = {
  order: DatasetLocation[];
  stops: StopResult[];
  totalDistance: number;
  totalHours: number;
  finalQuality: number;
  available: boolean;
  passing: boolean;
  firstFailing?: DatasetLocation;
  unavailableLeg?: {
    fromId: string;
    toId: string;
    fromName: string;
    toName: string;
    reason: "temperature" | "routing";
  };
};

const emptyPlan = (): Plan => ({
  farmId: "",
  marketIds: [],
  threshold: 75,
});

const samplePlan = (): Plan => ({
  farmId: "F0",
  marketIds: ["M0", "M1", "M2", "M3"],
  threshold: 75,
});

const STARTING_FRESHNESS = 100;
const TIME_DECAY_COEFFICIENT = 1.5;
const TEMPERATURE_DECAY_COEFFICIENT = 0.1;

const factorial = (n: number) => (n <= 1 ? 1 : n * factorial(n - 1));
const round = (value: number) => Math.round(value * 100) / 100;
const formatNumber = (value: number) =>
  Number.isInteger(value) ? String(value) : String(round(value));

function permutations<T>(items: T[]): T[][] {
  if (items.length <= 1) return [items];
  return items.flatMap((item, index) =>
    permutations([...items.slice(0, index), ...items.slice(index + 1)]).map((rest) => [
      item,
      ...rest,
    ]),
  );
}

function getSelectedMarkets(plan: Plan, dataset: AgriFreshDataset) {
  return plan.marketIds
    .map((id) => dataset.markets.find((market) => market.id === id))
    .filter((market): market is DatasetLocation => Boolean(market));
}

function getMissingConnections(plan: Plan, dataset: AgriFreshDataset) {
  const missing: string[] = [];
  const markets = getSelectedMarkets(plan, dataset);
  const origins = [plan.farmId, ...plan.marketIds];
  origins.forEach((fromId) => {
    plan.marketIds.forEach((toId) => {
      if (fromId !== toId && !dataset.connections.has(connectionKey(fromId, toId))) {
        const from = [...dataset.farms, ...dataset.markets].find((item) => item.id === fromId);
        const to = markets.find((item) => item.id === toId);
        missing.push(`${from?.name || fromId} → ${to?.name || toId}`);
      }
    });
  });
  return missing;
}

function calculateRoutes(
  plan: Plan,
  dataset: AgriFreshDataset,
  routing: RoutingMatrix,
): RouteResult[] {
  const markets = getSelectedMarkets(plan, dataset);

  return permutations(markets).map((order) => {
    let quality = STARTING_FRESHNESS;
    let totalDistance = 0;
    let totalHours = 0;
    let originId = plan.farmId;
    const stops: StopResult[] = [];

    let unavailableLeg: RouteResult["unavailableLeg"];

    for (const market of order) {
      const connection = dataset.connections.get(connectionKey(originId, market.id));
      if (!connection) throw new Error(`Connection unavailable: ${originId} → ${market.id}.`);
      const routingLeg = routing.legs[connectionKey(originId, market.id)];
      if (connection.temperatureC === null || !routingLeg) {
        const origin = [...dataset.farms, ...dataset.markets].find(
          (location) => location.id === originId,
        );
        unavailableLeg = {
          fromId: originId,
          toId: market.id,
          fromName: origin?.name || originId,
          toName: market.name,
          reason: connection.temperatureC === null ? "temperature" : "routing",
        };
        break;
      }

      const previous = quality;
      const timeLoss = TIME_DECAY_COEFFICIENT * routingLeg.hours;
      const temperatureLoss = TEMPERATURE_DECAY_COEFFICIENT * connection.temperatureC;
      const loss = timeLoss + temperatureLoss;
      quality -= loss;
      totalDistance += routingLeg.distanceKm;
      totalHours += routingLeg.hours;
      stops.push({
        market,
        previous,
        distanceKm: routingLeg.distanceKm,
        hours: routingLeg.hours,
        temperature: connection.temperatureC,
        timeLoss,
        temperatureLoss,
        loss,
        quality,
        passing: quality >= Number(plan.threshold),
      });
      originId = market.id;
    }

    const firstFail = stops.find((stop) => !stop.passing);
    return {
      order,
      stops,
      totalDistance: round(totalDistance),
      totalHours: round(totalHours),
      finalQuality: round(quality),
      available: !unavailableLeg,
      passing: !unavailableLeg && !firstFail,
      firstFailing: firstFail?.market,
      unavailableLeg,
    };
  });
}

function Logo() {
  return (
    <div className="brand-mark" aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none">
        <path d="M12 20V9" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        <path
          d="M12 12C8.4 12 5.5 9.8 5 6.2c3.8-.5 6.4 1.2 7 5.8Z"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path
          d="M12 9.5c.7-3.5 3-5.2 6.5-5.5.2 3.5-2.3 5.7-6.5 5.5Z"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}

function ArrowIcon() {
  return (
    <svg className="button-icon" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="M4 10h11M11 6l4 4-4 4"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    </svg>
  );
}

function App() {
  const [page, setPage] = useState<Page>("home");
  const [plannerStep, setPlannerStep] = useState(1);
  const [plan, setPlan] = useState<Plan>(emptyPlan);
  const [resultsPlan, setResultsPlan] = useState<CompletedPlan | null>(null);
  const [processing, setProcessing] = useState(false);
  const [routingError, setRoutingError] = useState("");
  const [mobileNav, setMobileNav] = useState(false);
  const [dataset, setDataset] = useState<AgriFreshDataset | null>(null);
  const [datasetError, setDatasetError] = useState("");

  useEffect(() => {
    loadAgriFreshDataset()
      .then(setDataset)
      .catch((error: unknown) =>
        setDatasetError(
          error instanceof Error ? error.message : "The dataset could not be loaded.",
        ),
      );
  }, []);

  useEffect(() => {
    setRoutingError("");
  }, [plan]);

  const navigate = (next: Page) => {
    setPage(next);
    setMobileNav(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const beginPlan = (sample = false) => {
    if (
      (plan.farmId || plan.marketIds.length) &&
      !sample &&
      !window.confirm("Start a new plan and clear the current inputs?")
    )
      return;
    setPlan(sample ? samplePlan() : emptyPlan());
    setPlannerStep(1);
    navigate("planner");
  };

  const useSample = () => {
    if (
      (plan.farmId || plan.marketIds.length) &&
      !window.confirm("Replace the current plan with the editable sample data?")
    )
      return;
    setPlan(samplePlan());
    setPlannerStep(1);
    navigate("planner");
  };

  const runPlan = async () => {
    if (!dataset) return;
    setProcessing(true);
    setRoutingError("");
    try {
      const farm = dataset.farms.find((location) => location.id === plan.farmId);
      const markets = getSelectedMarkets(plan, dataset).sort((a, b) => a.id.localeCompare(b.id));
      if (!farm || markets.length < 2) throw new Error("Select a farm and at least two markets.");
      const routing = await getRoutingMatrix([farm, ...markets]);
      setResultsPlan({ plan: structuredClone(plan), routing });
      navigate("results");
    } catch (error) {
      setRoutingError(
        error instanceof Error ? error.message : "Road routing could not be completed.",
      );
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="app-shell">
      <header className="site-header">
        <div className="header-inner">
          <button className="brand" onClick={() => navigate("home")} aria-label="AgriFresh home">
            <Logo />
            <span className="brand-wordmark" aria-hidden="true">
              <span className="brand-wordmark-agri">Agri</span>
              <span className="brand-wordmark-fresh">Fresh</span>
            </span>
          </button>
          <button
            className="mobile-menu"
            onClick={() => setMobileNav(!mobileNav)}
            aria-expanded={mobileNav}
            aria-label="Toggle navigation"
          >
            <span />
            <span />
            <span />
          </button>
          <nav className={mobileNav ? "nav-links open" : "nav-links"} aria-label="Main navigation">
            <button className={page === "home" ? "active" : ""} onClick={() => navigate("home")}>
              Home
            </button>
            <button
              className={page === "planner" ? "active" : ""}
              onClick={() => {
                setPlannerStep(1);
                navigate("planner");
              }}
            >
              Plan Delivery
            </button>
            <button className={page === "how" ? "active" : ""} onClick={() => navigate("how")}>
              How It Works
            </button>
          </nav>
        </div>
      </header>

      <main>
        {page === "home" && (
          <Home onCreate={() => beginPlan(false)} onHow={() => navigate("how")} />
        )}
        {page === "planner" && (
          <Planner
            plan={plan}
            setPlan={setPlan}
            step={plannerStep}
            setStep={setPlannerStep}
            onHome={() => navigate("home")}
            onRun={runPlan}
            processing={processing}
            dataset={dataset}
            datasetError={datasetError}
            routingError={routingError}
          />
        )}
        {page === "results" && resultsPlan && dataset && (
          <Results
            plan={resultsPlan.plan}
            routing={resultsPlan.routing}
            dataset={dataset}
            onEdit={() => {
              setPlan(structuredClone(resultsPlan.plan));
              setPlannerStep(1);
              navigate("planner");
            }}
            onCompare={() => navigate("comparison")}
            onNew={() => beginPlan(false)}
          />
        )}
        {page === "comparison" && resultsPlan && dataset && (
          <Comparison
            plan={resultsPlan.plan}
            routing={resultsPlan.routing}
            dataset={dataset}
            onBack={() => navigate("results")}
          />
        )}
        {page === "how" && <HowItWorks onSample={useSample} />}
      </main>

      <footer>
        <div className="footer-inner">
          <div>
            <div className="footer-brand">
              <Logo />
              <strong className="brand-wordmark" aria-label="AgriFresh">
                <span className="brand-wordmark-agri">Agri</span>
                <span className="brand-wordmark-fresh">Fresh</span>
              </strong>
            </div>
            <p>Simple route planning for fresher deliveries.</p>
          </div>
          <p>Planning estimates based on your inputs.</p>
        </div>
      </footer>
    </div>
  );
}

function Home({ onCreate, onHow }: { onCreate: () => void; onHow: () => void }) {
  return (
    <>
      <section className="home-hero">
        <div className="container hero-content hero-layout">
          <div className="hero-text">
            <h1 className="hero-wordmark" aria-label="AgriFresh">
              <span className="hero-wordmark-agri">Agri</span>
              <span className="hero-wordmark-fresh">Fresh</span>
            </h1>
            <p className="hero-copy">Compare routes and estimate freshness at every stop.</p>
            <div className="button-row">
              <button className="button primary" onClick={onCreate}>
                Plan Delivery <ArrowIcon />
              </button>
            </div>
          </div>
          <img
            className="hero-mascot"
            src={carabaoMascot}
            alt="Friendly carabao mascot in a straw hat waving, carrying a basket of vegetables"
          />
        </div>
      </section>

      <section className="section container">
        <div className="section-heading">
          <span className="section-kicker">A simple process</span>
          <h2>Plan in three steps</h2>
        </div>
        <div className="steps-grid">
          {[
            ["01", "Select delivery locations", "Choose a farm and the markets to visit."],
            ["02", "Compare possible routes", "Use road estimates and CSV temperatures."],
            ["03", "Review estimated freshness", "See estimated quality at each stop."],
          ].map(([number, title, copy], index) => (
            <article className="step-card" key={number}>
              <div className="step-top">
                <span className="step-number">{number}</span>
                {index < 2 && <span className="step-line" />}
              </div>
              <h3>{title}</h3>
              <p>{copy}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="problem-section">
        <div className="container problem-grid">
          <div>
            <span className="section-kicker">The problem</span>
            <h2>Stop order affects freshness.</h2>
          </div>
          <div className="problem-copy">
            <p>
              The same markets can create different travel times when visited in a different order.
              Longer journeys may reduce quality at later stops.
            </p>
            <button className="text-link" onClick={onHow}>
              See the model <ArrowIcon />
            </button>
          </div>
        </div>
      </section>

      <section className="section container">
        <div className="section-heading">
          <span className="section-kicker">Built with discrete mathematics</span>
          <h2>How routes are compared</h2>
        </div>
        <div className="math-grid">
          <article className="math-card">
            <div className="math-symbol">n!</div>
            <div>
              <h3>Permutations</h3>
              <p>Generate every complete market order.</p>
            </div>
          </article>
          <article className="math-card">
            <div className="math-symbol">Q(k)</div>
            <div>
              <h3>Recursive calculations</h3>
              <p>Carry estimated quality from one leg to the next.</p>
            </div>
          </article>
        </div>
      </section>
    </>
  );
}

function Stepper({ step }: { step: number }) {
  const labels = ["Locations", "Settings", "Review"];
  return (
    <div className="stepper" aria-label={`Step ${step} of 3`}>
      {labels.map((label, index) => (
        <div className={`stepper-item ${step >= index + 1 ? "complete" : ""}`} key={label}>
          <span>{step > index + 1 ? "✓" : index + 1}</span>
          <strong>{label}</strong>
          {index < 2 && <i />}
        </div>
      ))}
    </div>
  );
}

function Planner({
  plan,
  setPlan,
  step,
  setStep,
  onHome,
  onRun,
  processing,
  dataset,
  datasetError,
  routingError,
}: {
  plan: Plan;
  setPlan: React.Dispatch<React.SetStateAction<Plan>>;
  step: number;
  setStep: (step: number) => void;
  onHome: () => void;
  onRun: () => void;
  processing: boolean;
  dataset: AgriFreshDataset | null;
  datasetError: string;
  routingError: string;
}) {
  const [attempted, setAttempted] = useState(false);
  const selectedMarkets = dataset ? getSelectedMarkets(plan, dataset) : [];
  const locationValid = Boolean(plan.farmId) && plan.marketIds.length >= 2;
  const settingsInvalid =
    plan.threshold === "" || Number(plan.threshold) < 0 || Number(plan.threshold) > 100;
  const missingConnections = dataset ? getMissingConnections(plan, dataset) : [];

  const toggleMarket = (marketId: string) => {
    if (plan.marketIds.includes(marketId)) {
      setPlan({ ...plan, marketIds: plan.marketIds.filter((id) => id !== marketId) });
    } else if (plan.marketIds.length < 6) {
      setPlan({ ...plan, marketIds: [...plan.marketIds, marketId] });
    }
  };

  const next = () => {
    setAttempted(true);
    if (step === 1 && (!locationValid || !dataset || datasetError)) return;
    if (step === 2 && settingsInvalid) return;
    setAttempted(false);
    setStep(step + 1);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const farm = dataset?.farms.find((item) => item.id === plan.farmId);

  return (
    <div className="planner-page">
      <div className="container narrow">
        <div className="page-intro compact">
          <span className="section-kicker">Delivery planner</span>
          <h1>
            {["Select delivery locations", "Freshness settings", "Review and optimize"][step - 1]}
          </h1>
          <p>Step {step} of 3</p>
        </div>
        <Stepper step={step} />

        {step === 1 && (
          <div className="form-card">
            <div className="card-heading">
              <div>
                <h2>Delivery locations</h2>
                <p>Locations are loaded from the AgriFresh dataset.</p>
              </div>
              <span className={`dataset-badge ${datasetError ? "error" : dataset ? "ready" : ""}`}>
                {datasetError ? "Dataset error" : dataset ? "Dataset ready" : "Loading dataset"}
              </span>
            </div>

            {datasetError && <div className="inline-error">{datasetError}</div>}

            <div className={`field ${attempted && !plan.farmId ? "has-error" : ""}`}>
              <label htmlFor="farm">Select Starting Farm</label>
              <select
                id="farm"
                value={plan.farmId}
                disabled={!dataset}
                onChange={(event) => setPlan({ ...plan, farmId: event.target.value })}
              >
                <option value="">Choose a farm</option>
                {dataset?.farms.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.id} — {item.name}
                  </option>
                ))}
              </select>
              {attempted && !plan.farmId && <small>Select a starting farm.</small>}
            </div>

            <div className="subsection-heading market-selection-heading">
              <div>
                <h3>Select Market Destinations</h3>
                <p>Select 2–6 markets.</p>
              </div>
              <span className="selected-count">{plan.marketIds.length} selected</span>
            </div>

            <div className="market-options">
              {dataset?.markets.map((market) => {
                const selected = plan.marketIds.includes(market.id);
                const disabled = !selected && plan.marketIds.length >= 6;
                return (
                  <label
                    className={`market-option ${selected ? "selected" : ""} ${disabled ? "disabled" : ""}`}
                    key={market.id}
                  >
                    <input
                      type="checkbox"
                      checked={selected}
                      disabled={disabled}
                      onChange={() => toggleMarket(market.id)}
                    />
                    <span>
                      <strong>{market.name}</strong>
                      <small>{market.id}</small>
                    </span>
                  </label>
                );
              })}
            </div>
            {attempted && plan.marketIds.length < 2 && (
              <div className="inline-error">Select at least two market destinations.</div>
            )}

            <div className="calculation-callout">
              <span className="callout-icon">n!</span>
              <div>
                <strong>
                  {plan.marketIds.length} markets = {plan.marketIds.length}! ={" "}
                  {factorial(plan.marketIds.length)} possible stop orders
                </strong>
              </div>
            </div>

            <FormActions
              backLabel="Back to Home"
              nextLabel="Continue"
              onBack={onHome}
              onNext={next}
              disabled={!dataset || Boolean(datasetError) || !locationValid}
            />
          </div>
        )}

        {step === 2 && (
          <div className="form-card">
            <div className="card-heading">
              <div>
                <h2>Freshness settings</h2>
                <p>Set the minimum freshness required at every market.</p>
              </div>
            </div>
            <div className="two-fields">
              <div className="field">
                <label>Starting freshness</label>
                <div className="fixed-value">
                  <strong>{STARTING_FRESHNESS}%</strong>
                  <span>Fixed</span>
                </div>
              </div>
              <div className="field">
                <label htmlFor="threshold">Minimum acceptable freshness</label>
                <div className="input-suffix">
                  <input
                    id="threshold"
                    type="number"
                    min="0"
                    max="100"
                    value={plan.threshold}
                    onChange={(event) =>
                      setPlan({
                        ...plan,
                        threshold: event.target.value === "" ? "" : Number(event.target.value),
                      })
                    }
                  />
                  <span>%</span>
                </div>
              </div>
            </div>

            {attempted && settingsInvalid && (
              <div className="inline-error">Use a minimum freshness from 0–100.</div>
            )}
            <FormActions
              backLabel="Back"
              nextLabel="Continue"
              onBack={() => setStep(1)}
              onNext={next}
            />
          </div>
        )}

        {step === 3 && (
          <div className="form-card">
            <div className="card-heading">
              <div>
                <h2>Review</h2>
                <p>Road distance and travel time will be retrieved from OSRM.</p>
              </div>
              <span className={`dataset-badge ${missingConnections.length ? "error" : "ready"}`}>
                {missingConnections.length ? "Connections missing" : "Dataset ready"}
              </span>
            </div>

            <div className="review-panel">
              <div className="review-title">
                <div>
                  <span className="section-kicker">Delivery plan</span>
                  <h3>{farm?.name}</h3>
                </div>
                <span>{factorial(plan.marketIds.length)} routes</span>
              </div>
              <dl className="review-grid">
                <div>
                  <dt>Starting farm</dt>
                  <dd>
                    {farm?.id} — {farm?.name}
                  </dd>
                </div>
                <div>
                  <dt>Selected markets</dt>
                  <dd>{selectedMarkets.length}</dd>
                </div>
                <div className="review-wide">
                  <dt>Destinations</dt>
                  <dd>
                    {selectedMarkets.map((market) => `${market.id} — ${market.name}`).join(", ")}
                  </dd>
                </div>
                <div>
                  <dt>Minimum freshness</dt>
                  <dd>{plan.threshold}%</dd>
                </div>
              </dl>
              <p className="assumptions">
                One truck, each market visited once, and no return trip.
              </p>
            </div>

            {missingConnections.length > 0 && (
              <div className="inline-error">
                Unavailable connection{missingConnections.length > 1 ? "s" : ""}:{" "}
                {missingConnections.join(", ")}
              </div>
            )}
            {routingError && <div className="inline-error">{routingError}</div>}

            <FormActions
              backLabel="Back"
              nextLabel={processing ? "Retrieving road data…" : "Find Best Route"}
              onBack={() => setStep(2)}
              onNext={onRun}
              disabled={processing || missingConnections.length > 0 || !dataset}
            />
          </div>
        )}
      </div>
    </div>
  );
}

function FormActions({
  backLabel,
  nextLabel,
  onBack,
  onNext,
  disabled = false,
}: {
  backLabel: string;
  nextLabel: string;
  onBack: () => void;
  onNext: () => void;
  disabled?: boolean;
}) {
  return (
    <div className="form-actions">
      <button className="button secondary" onClick={onBack}>
        {backLabel}
      </button>
      <button className="button primary" onClick={onNext} disabled={disabled}>
        {nextLabel} {!disabled && <ArrowIcon />}
      </button>
    </div>
  );
}

function Results({
  plan,
  routing,
  dataset,
  onEdit,
  onCompare,
  onNew,
}: {
  plan: Plan;
  routing: RoutingMatrix;
  dataset: AgriFreshDataset;
  onEdit: () => void;
  onCompare: () => void;
  onNew: () => void;
}) {
  const routes = useMemo(() => calculateRoutes(plan, dataset, routing), [plan, dataset, routing]);
  const completeRoutes = routes.filter((route) => route.available);
  const sorted = [...completeRoutes].sort(
    (a, b) =>
      Number(b.passing) - Number(a.passing) ||
      b.finalQuality - a.finalQuality ||
      a.totalHours - b.totalHours,
  );
  const best = sorted[0];
  const ties = best
    ? sorted.filter(
        (route) =>
          route.passing === best.passing &&
          route.finalQuality === best.finalQuality &&
          route.totalHours === best.totalHours,
      )
    : [];
  const hasPassing = completeRoutes.some((route) => route.passing);
  const threshold = Number(plan.threshold);
  const farm = dataset.farms.find((item) => item.id === plan.farmId);

  if (!best) {
    const firstUnavailable = routes.find((route) => route.unavailableLeg)?.unavailableLeg;
    return (
      <div className="results-page">
        <div className="container">
          <div className="results-header">
            <div>
              <span className="section-kicker">Dataset incomplete</span>
              <h1>Delivery Results</h1>
              <p>No complete route can be evaluated.</p>
            </div>
            <div className="button-row no-print">
              <button className="button secondary small" onClick={onEdit}>
                Edit Inputs
              </button>
            </div>
          </div>
          <div className="no-route">
            <div className="notice-symbol">!</div>
            <div>
              <h2>No route has complete road and temperature data.</h2>
              <p>
                The affected connection
                {firstUnavailable
                  ? ` is ${firstUnavailable.fromName} → ${firstUnavailable.toName}`
                  : " could not be identified"}
                . No fallback {firstUnavailable?.reason === "routing" ? "road data" : "temperature"}{" "}
                was used.
              </p>
              <span className="status unavailable">Unavailable</span>
            </div>
          </div>
          <div className="summary-grid">
            <div className="summary-card">
              <span>Routes evaluated</span>
              <strong>{routes.length}</strong>
            </div>
            <div className="summary-card">
              <span>Unavailable routes</span>
              <strong>{routes.filter((route) => !route.available).length}</strong>
            </div>
          </div>
          <div className="results-actions no-print">
            <button className="button primary" onClick={onCompare}>
              Inspect All Routes <ArrowIcon />
            </button>
            <button className="button secondary" onClick={onNew}>
              Start New Plan
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="results-page">
      <div className="container">
        <div className="results-header">
          <div>
            <span className="section-kicker">Analysis complete</span>
            <h1>Delivery Results</h1>
            <p>OSRM road estimates with CSV temperature data</p>
          </div>
          <div className="button-row no-print">
            <button className="button secondary small" onClick={onEdit}>
              Edit Inputs
            </button>
            <button className="button secondary small" onClick={() => window.print()}>
              Print Results
            </button>
          </div>
        </div>

        {!hasPassing && (
          <div className="no-route">
            <div className="notice-symbol">!</div>
            <div>
              <h2>No route meets the selected requirement.</h2>
              <p>
                The best-scoring route finishes at{" "}
                <strong>{formatNumber(best.finalQuality)}%</strong> and first falls below{" "}
                {threshold}% at <strong>{best.firstFailing?.name}</strong>.
              </p>
              <p>Try fewer stops, separate trips, or improved cooling.</p>
              <span className="status rejected">Best available · Rejected</span>
            </div>
          </div>
        )}

        <section className={`recommendation ${!hasPassing ? "failing" : ""}`}>
          <div className="recommendation-top">
            <div>
              <span className="status-label">
                {hasPassing ? "Recommended route" : "Best-scoring route"}
              </span>
              <h2>{hasPassing ? "Meets selected requirement" : "Does not meet requirement"}</h2>
            </div>
            <span className={`status ${hasPassing ? "passing" : "rejected"}`}>
              {hasPassing ? "Passing" : "Rejected"}
            </span>
          </div>
          <div className="route-line">
            <div className="route-node origin">{farm?.name}</div>
            {best.order.map((market) => (
              <div className="route-segment" key={market.id}>
                <span>→</span>
                <div className="route-node">{market.name}</div>
              </div>
            ))}
          </div>
          {ties.length > 1 && (
            <div className="tie-note">{ties.length} routes are equally recommended.</div>
          )}
          <div className="summary-grid">
            <div className="summary-card">
              <span>Total road distance</span>
              <strong>{formatNumber(best.totalDistance)} km</strong>
            </div>
            <div className="summary-card">
              <span>Estimated road time</span>
              <strong>{formatNumber(best.totalHours)} hours</strong>
            </div>
            <div className="summary-card">
              <span>Estimated final freshness</span>
              <strong>{formatNumber(best.finalQuality)}%</strong>
            </div>
            <div className="summary-card">
              <span>Routes evaluated</span>
              <strong>{routes.length}</strong>
            </div>
            <div className="summary-card">
              <span>Feasibility status</span>
              <strong>{hasPassing ? "Passing route" : "No passing route"}</strong>
            </div>
          </div>
        </section>

        <div className="results-grid">
          {farm && (
            <section className="content-card route-map-card">
              <div className="content-card-heading">
                <div>
                  <span className="section-kicker">Route visualization</span>
                  <h2>{hasPassing ? "Recommended route map" : "Best available route map"}</h2>
                </div>
                <span className="unit-pill">OSRM route</span>
              </div>
              <Suspense fallback={<div className="route-map-loading">Loading road map…</div>}>
                <RouteMap farm={farm} stops={best.stops} />
              </Suspense>
            </section>
          )}
          <section className="content-card">
            <div className="content-card-heading">
              <div>
                <span className="section-kicker">Estimated quality</span>
                <h2>Quality by stop</h2>
              </div>
              <div className="threshold-key">
                <i /> Threshold: {threshold}%
              </div>
            </div>
            <QualityChart
              route={best}
              startName={farm?.name || plan.farmId}
              threshold={threshold}
            />
          </section>
          <section className="content-card">
            <div className="content-card-heading">
              <div>
                <span className="section-kicker">Route details</span>
                <h2>Stop details</h2>
              </div>
            </div>
            <div className="table-wrap">
              <table className="data-table">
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
                        <span className={`status ${stop.passing ? "passing" : "rejected"}`}>
                          {stop.passing ? "Pass" : "Below threshold"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>

        <details className="calculations">
          <summary>View Calculations</summary>
          <div className="calculation-body">
            <div className="formula-block">
              <div>
                <span>Permutations</span>
                <code>P(n,n) = n!</code>
                <code>
                  P({plan.marketIds.length},{plan.marketIds.length}) = {plan.marketIds.length}! ={" "}
                  {factorial(plan.marketIds.length)}
                </code>
              </div>
              <div>
                <span>Recursive definition</span>
                <code>Q(0) = {STARTING_FRESHNESS}</code>
                <code>Q(k) = Q(k−1) − [α × travel hours(k) + β × temperature(k)]</code>
                <code>
                  α = {TIME_DECAY_COEFFICIENT} · β = {TEMPERATURE_DECAY_COEFFICIENT}
                </code>
              </div>
            </div>
            <div className="warning-note">
              Fixed coefficients are illustrative and are not scientifically validated spoilage
              rates.
            </div>
            <div className="substitutions">
              {best.stops.map((stop, index) => (
                <div key={stop.market.id}>
                  <strong>
                    {index + 1}. {stop.market.name}
                  </strong>
                  <code>
                    Q({index + 1}) = {formatNumber(stop.previous)} − [(
                    {TIME_DECAY_COEFFICIENT} × {formatNumber(stop.hours)}) + (
                    {TEMPERATURE_DECAY_COEFFICIENT} × {formatNumber(stop.temperature)})]
                  </code>
                  <code>
                    = {formatNumber(stop.previous)} − [{formatNumber(stop.timeLoss)} +{" "}
                    {formatNumber(stop.temperatureLoss)}] = {formatNumber(stop.quality)}%
                  </code>
                </div>
              ))}
            </div>
          </div>
        </details>

        <div className="results-actions no-print">
          <button className="button primary" onClick={onCompare}>
            Compare All {routes.length} Routes <ArrowIcon />
          </button>
          <button className="button secondary" onClick={onNew}>
            Start New Plan
          </button>
        </div>
      </div>
    </div>
  );
}

function QualityChart({
  route,
  startName,
  threshold,
}: {
  route: RouteResult;
  startName: string;
  threshold: number;
}) {
  const points = [
    { name: startName, quality: STARTING_FRESHNESS },
    ...route.stops.map((stop) => ({ name: stop.market.name, quality: stop.quality })),
  ];
  return (
    <div className="quality-chart" aria-label="Estimated quality by stop">
      {points.map((point, index) => (
        <div className="chart-row" key={`${point.name}-${index}`}>
          <div className="chart-label">
            <strong>{index === 0 ? "Departure" : point.name}</strong>
            <span>{formatNumber(point.quality)}%</span>
          </div>
          <div className="chart-track">
            <div className="chart-threshold" style={{ left: `${threshold}%` }}>
              <span>{threshold}%</span>
            </div>
            <div className="chart-bar" style={{ width: `${Math.max(0, point.quality)}%` }} />
          </div>
        </div>
      ))}
    </div>
  );
}

function Comparison({
  plan,
  routing,
  dataset,
  onBack,
}: {
  plan: Plan;
  routing: RoutingMatrix;
  dataset: AgriFreshDataset;
  onBack: () => void;
}) {
  const routes = useMemo(() => calculateRoutes(plan, dataset, routing), [plan, dataset, routing]);
  const [filter, setFilter] = useState<"all" | "passing" | "rejected" | "unavailable">("all");
  const [sort, setSort] = useState<"quality" | "time">("quality");
  const [expanded, setExpanded] = useState<number | null>(0);
  const passing = routes.filter((route) => route.passing).length;
  const unavailable = routes.filter((route) => !route.available).length;
  const visible = routes
    .filter(
      (route) =>
        filter === "all" ||
        (filter === "passing" && route.passing) ||
        (filter === "rejected" && route.available && !route.passing) ||
        (filter === "unavailable" && !route.available),
    )
    .sort((a, b) =>
      a.available !== b.available
        ? Number(b.available) - Number(a.available)
        : sort === "quality"
          ? b.finalQuality - a.finalQuality || a.totalHours - b.totalHours
          : a.totalHours - b.totalHours || b.finalQuality - a.finalQuality,
    );

  return (
    <div className="comparison-page">
      <div className="container">
        <button className="back-link" onClick={onBack}>
          ← Back to Results
        </button>
        <div className="page-intro compact">
          <span className="section-kicker">All routes</span>
          <h1>Route Comparison</h1>
          <p>Inspect each evaluated stop order.</p>
        </div>
        <div className="stat-strip">
          <div>
            <span>Routes evaluated</span>
            <strong>{routes.length}</strong>
          </div>
          <div>
            <span>Passing routes</span>
            <strong>{passing}</strong>
          </div>
          <div>
            <span>Rejected routes</span>
            <strong>{routes.length - passing - unavailable}</strong>
          </div>
          <div>
            <span>Unavailable routes</span>
            <strong>{unavailable}</strong>
          </div>
        </div>
        <div className="comparison-card">
          <div className="table-controls">
            <div className="filter-group" aria-label="Status filter">
              {(["all", "passing", "rejected", "unavailable"] as const).map((value) => (
                <button
                  className={filter === value ? "active" : ""}
                  onClick={() => setFilter(value)}
                  key={value}
                >
                  {value[0].toUpperCase() + value.slice(1)}
                </button>
              ))}
            </div>
            <label className="sort-control">
              <span>Sort by</span>
              <select
                value={sort}
                onChange={(event) => setSort(event.target.value as "quality" | "time")}
              >
                <option value="quality">Final Freshness</option>
                <option value="time">Travel Time</option>
              </select>
            </label>
          </div>
          <div className="table-wrap">
            <table className="data-table comparison-table">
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
                {visible.map((route, index) => (
                  <Fragment key={route.order.map((item) => item.id).join("-")}>
                    <tr>
                      <td>{index + 1}</td>
                      <td>
                        <strong>{route.order.map((market) => market.name).join(" → ")}</strong>
                      </td>
                      <td>{route.available ? `${formatNumber(route.totalHours)} hours` : "—"}</td>
                      <td>
                        <strong>
                          {route.available ? `${formatNumber(route.finalQuality)}%` : "—"}
                        </strong>
                      </td>
                      <td>
                        <span
                          className={`status ${
                            !route.available
                              ? "unavailable"
                              : route.passing
                                ? "passing"
                                : "rejected"
                          }`}
                        >
                          {!route.available
                            ? "Unavailable"
                            : route.passing
                              ? "Passing"
                              : "Rejected"}
                        </span>
                      </td>
                      <td>
                        <button
                          className="detail-button"
                          onClick={() => setExpanded(expanded === index ? null : index)}
                        >
                          {expanded === index ? "Hide Details" : "View Details"}
                        </button>
                      </td>
                    </tr>
                    {expanded === index && (
                      <tr className="expanded-row">
                        <td colSpan={6}>
                          <div className="expanded-content">
                            <div className="expanded-title">
                              <strong>Calculation details</strong>
                              {!route.passing && (
                                <span>
                                  {!route.available && route.unavailableLeg
                                    ? `${route.unavailableLeg.reason === "routing" ? "Road data unavailable" : "Missing temperature"}: ${route.unavailableLeg.fromName} → ${route.unavailableLeg.toName}`
                                    : `First below threshold: ${route.firstFailing?.name}`}
                                </span>
                              )}
                            </div>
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
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
          {!visible.length && <div className="empty-filter">No routes match this filter.</div>}
        </div>
      </div>
    </div>
  );
}

function HowItWorks({ onSample }: { onSample: () => void }) {
  return (
    <div className="how-page">
      <section className="how-hero">
        <div className="container narrow">
          <span className="section-kicker">The planning model</span>
          <h1>How AgriFresh works</h1>
          <p>
            Select farms and markets from the included dataset. AgriFresh then checks market orders
            and calculates quality one stop at a time.
          </p>
          <button className="button primary" onClick={onSample}>
            Try Sample Data <ArrowIcon />
          </button>
        </div>
      </section>
      <div className="container how-content">
        <aside className="how-index">
          <span>On this page</span>
          {[
            "The delivery problem",
            "Permutations",
            "Recursive quality",
            "Filtering and ranking",
            "Assumptions",
          ].map((item, index) => (
            <a href={`#how-${index + 1}`} key={item}>
              {index + 1}. {item}
            </a>
          ))}
        </aside>
        <div className="how-sections">
          <section id="how-1">
            <span className="section-number">01</span>
            <div>
              <h2>The delivery problem</h2>
              <p>
                Different stop orders create different travel times and quality estimates. Distance,
                road distance and time come from OSRM, while temperature comes from the CSV dataset.
              </p>
            </div>
          </section>
          <section id="how-2">
            <span className="section-number">02</span>
            <div>
              <h2>Permutations</h2>
              <p>
                For <em>n</em> markets, there are <strong>n!</strong> complete stop orders.
              </p>
              <div className="example-box">
                <span>Example with four markets</span>
                <strong>4! = 4 × 3 × 2 × 1 = 24 routes</strong>
              </div>
            </div>
          </section>
          <section id="how-3">
            <span className="section-number">03</span>
            <div>
              <h2>Recursive quality calculations</h2>
              <p>Each stop starts with the quality remaining after the previous leg.</p>
              <div className="large-formula">
                <code>Q(k) = Q(k−1) − [α × hours(k) + β × temperature(k)]</code>
              </div>
              <dl className="definition-list">
                <div>
                  <dt>Q(k)</dt>
                  <dd>Estimated quality after journey leg k</dd>
                </div>
                <div>
                  <dt>Q(0)</dt>
                  <dd>Starting quality, fixed at {STARTING_FRESHNESS}%</dd>
                </div>
                <div>
                  <dt>α</dt>
                  <dd>{TIME_DECAY_COEFFICIENT}, fixed points lost per travel hour</dd>
                </div>
                <div>
                  <dt>β</dt>
                  <dd>{TEMPERATURE_DECAY_COEFFICIENT}, fixed points lost per °C per journey leg</dd>
                </div>
              </dl>
              <div className="worked-example">
                <span>Worked example</span>
                <code>Q(1) = 100 − [(1.5 × 1 hour) + (0.1 × 30°C)]</code>
                <code>Q(1) = 100 − [1.5 + 3] = 95.5%</code>
              </div>
            </div>
          </section>
          <section id="how-4">
            <span className="section-number">04</span>
            <div>
              <h2>Filtering and ranking</h2>
              <ol className="rule-list">
                <li>
                  <span>1</span>Reject any route that falls below the threshold at any stop.
                </li>
                <li>
                  <span>2</span>Rank passing routes by highest final estimated quality.
                </li>
                <li>
                  <span>3</span>Use shortest travel time to break a quality tie.
                </li>
                <li>
                  <span>4</span>Identify all equally recommended routes if a tie remains.
                </li>
              </ol>
              <details className="pseudocode">
                <summary>View pseudocode</summary>
                <pre>{`routes = generate all permutations(markets)
for each route:
  quality = 100
  for each stop:
    quality = previous quality - time loss - temperature loss
    if quality < threshold: mark route rejected
rank passing routes by final quality, then travel time`}</pre>
              </details>
            </div>
          </section>
          <section id="how-5">
            <span className="section-number">05</span>
            <div>
              <h2>Assumptions and limitations</h2>
              <ul className="limitations">
                <li>OSRM road times are estimates and may differ from live conditions.</li>
                <li>The linear quality model is simplified and is not a food-safety assessment.</li>
                <li>The application does not guarantee zero spoilage.</li>
                <li>
                  Live traffic, delivery windows, truck capacity, loading time, and return trips are
                  outside this prototype.
                </li>
                <li>
                  With equal temperatures and an equal number of legs, every route has the same
                  temperature penalty. When α is positive, shorter travel time then gives higher
                  final quality.
                </li>
              </ul>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

export default App;
