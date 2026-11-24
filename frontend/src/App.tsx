import { useEffect, useState } from "react";
import { loadAgriFreshDataset, type AgriFreshDataset } from "./dataset";
import { getRoutingMatrix, type RoutingMatrix } from "./osrm";
import { emptyPlan, getSelectedMarkets, type Plan } from "./planner";
import { Logo, Wordmark, type Page } from "./components/Shared";
import Home from "./pages/Home";
import Planner from "./pages/Planner";
import Results from "./pages/Results";
import Comparison from "./pages/Comparison";
import HowItWorks from "./pages/HowItWorks";

const navItems: { page: Page; label: string }[] = [
  { page: "home", label: "Home" },
  { page: "planner", label: "Plan Delivery" },
  { page: "how", label: "How It Works" },
];

export default function App() {
  const [page, setPage] = useState<Page>("home");
  const [menuOpen, setMenuOpen] = useState(false); // mobile menu

  // The plan being edited, and the plan that was last calculated
  const [plan, setPlan] = useState<Plan>(emptyPlan);
  const [results, setResults] = useState<{ plan: Plan; routing: RoutingMatrix } | null>(null);

  // CSV data and road data loading state
  const [dataset, setDataset] = useState<AgriFreshDataset | null>(null);
  const [datasetError, setDatasetError] = useState("");
  const [processing, setProcessing] = useState(false);
  const [routingError, setRoutingError] = useState("");

  // Load the CSV once when the app opens
  useEffect(() => {
    loadAgriFreshDataset()
      .then(setDataset)
      .catch((error) =>
        setDatasetError(error instanceof Error ? error.message : "The dataset could not be loaded."),
      );
  }, []);

  // Hide an old routing error as soon as the plan changes
  useEffect(() => setRoutingError(""), [plan]);

  const goTo = (nextPage: Page) => {
    setPage(nextPage);
    setMenuOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Start a blank plan, asking first if there is something to lose
  const startPlan = () => {
    const hasInputs = plan.farmId !== "" || plan.marketIds.length > 0;
    if (hasInputs && !window.confirm("Start a new plan and clear the current inputs?")) return;

    setPlan(emptyPlan());
    goTo("planner");
  };

  // Get road data from OSRM, then show the results
  const runPlan = async () => {
    if (!dataset) return;
    setProcessing(true);
    setRoutingError("");
    try {
      const farm = dataset.farms.find((item) => item.id === plan.farmId);
      const markets = getSelectedMarkets(plan, dataset);
      if (!farm || markets.length < 2) throw new Error("Select a farm and at least two markets.");

      const routing = await getRoutingMatrix([farm, ...markets]);
      setResults({ plan, routing });
      goTo("results");
    } catch (error) {
      setRoutingError(
        error instanceof Error ? error.message : "Road routing could not be completed.",
      );
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="app">
      <header className="header">
        <div className="container header-inner">
          <button className="brand" onClick={() => goTo("home")} aria-label="AgriFresh home">
            <Logo />
            <Wordmark />
          </button>
          <button
            className="menu-button"
            onClick={() => setMenuOpen(!menuOpen)}
            aria-expanded={menuOpen}
            aria-label="Toggle navigation"
          >
            <span />
            <span />
            <span />
          </button>
          <nav className={menuOpen ? "nav open" : "nav"} aria-label="Main navigation">
            {navItems.map((item) => (
              <button
                className={page === item.page ? "active" : ""}
                onClick={() => goTo(item.page)}
                key={item.page}
              >
                {item.label}
              </button>
            ))}
          </nav>
        </div>
      </header>

      <main>
        {page === "home" && <Home onStart={() => startPlan()} onHow={() => goTo("how")} />}

        {page === "planner" && (
          <Planner
            plan={plan}
            setPlan={setPlan}
            dataset={dataset}
            datasetError={datasetError}
            routingError={routingError}
            processing={processing}
            onHome={() => goTo("home")}
            onRun={runPlan}
          />
        )}

        {page === "results" && results && dataset && (
          <Results
            plan={results.plan}
            routing={results.routing}
            dataset={dataset}
            onEdit={() => {
              setPlan(results.plan);
              goTo("planner");
            }}
            onCompare={() => goTo("comparison")}
            onNew={() => startPlan()}
          />
        )}

        {page === "comparison" && results && dataset && (
          <Comparison
            plan={results.plan}
            routing={results.routing}
            dataset={dataset}
            onBack={() => goTo("results")}
          />
        )}

        {page === "how" && <HowItWorks />}
      </main>

      <footer className="footer">
        <div className="container footer-inner">
          <div>
            <div className="brand">
              <Logo />
              <Wordmark />
            </div>
          </div>
          <p>Simple route planning for fresher deliveries.</p>
        </div>
      </footer>
    </div>
  );
}
