import { useState } from "react";
import type { AgriFreshDataset } from "../dataset";
import {
  MAX_MARKETS,
  MIN_MARKETS,
  STARTING_FRESHNESS,
  factorial,
  getMissingConnections,
  getSelectedMarkets,
  type Plan,
} from "../planner";

type PlannerProps = {
  plan: Plan;
  setPlan: (plan: Plan) => void;
  dataset: AgriFreshDataset | null;
  datasetError: string;
  routingError: string;
  processing: boolean;
  onHome: () => void;
  onRun: () => void;
};

const stepTitles = ["Select delivery locations", "Freshness settings", "Review and optimize"];

export default function Planner(props: PlannerProps) {
  const { plan, setPlan, dataset, datasetError, routingError, processing, onHome, onRun } = props;
  const [step, setStep] = useState(1);

  const marketCount = plan.marketIds.length;
  const locationsValid = Boolean(plan.farmId) && marketCount >= MIN_MARKETS;
  const thresholdValid = plan.threshold !== "" && plan.threshold >= 0 && plan.threshold <= 100;
  const missingConnections = dataset ? getMissingConnections(plan, dataset) : [];
  const farm = dataset?.farms.find((item) => item.id === plan.farmId);
  const selectedMarkets = dataset ? getSelectedMarkets(plan, dataset) : [];

  const goToStep = (number: number) => {
    setStep(number);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const toggleMarket = (id: string) => {
    if (plan.marketIds.includes(id)) {
      setPlan({ ...plan, marketIds: plan.marketIds.filter((marketId) => marketId !== id) });
    } else if (marketCount < MAX_MARKETS) {
      setPlan({ ...plan, marketIds: [...plan.marketIds, id] });
    }
  };

  return (
    <div className="page planner">
      <div className="container narrow">
        <h1>{stepTitles[step - 1]}</h1>
        <p className="page-subtitle">Step {step} of 3</p>

        <div className="stepper">
          {["Locations", "Settings", "Review"].map((label, index) => (
            <div className={step > index ? "done" : ""} key={label}>
              <span>{step > index + 1 ? "✓" : index + 1}</span>
              <strong>{label}</strong>
            </div>
          ))}
        </div>

        <div className="card form-card">
          {/* ---------- Step 1: farm and markets ---------- */}
          {step === 1 && (
            <>
              <div className="card-heading">
                <h2>Delivery locations</h2>
                {datasetError && <span className="badge error">Dataset error</span>}
                {!datasetError && !dataset && <span className="badge">Loading dataset</span>}
              </div>

              {datasetError && <div className="error-message">{datasetError}</div>}

              <div className="field">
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
                      {item.id}, {item.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="card-heading">
                <div>
                  <h3>Select Market Destinations</h3>
                  <p>
                    Select {MIN_MARKETS}–{MAX_MARKETS} markets.
                  </p>
                </div>
                <span className="badge ready">{marketCount} selected</span>
              </div>

              <div className="grid two">
                {dataset?.markets.map((market) => {
                  const selected = plan.marketIds.includes(market.id);
                  const disabled = !selected && marketCount >= MAX_MARKETS;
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

              <div className="callout">
                <span className="symbol">n!</span>
                <strong>
                  {marketCount} markets = {marketCount}! = {factorial(marketCount)} possible stop
                  orders
                </strong>
              </div>

              <FormButtons
                backLabel="Back to Home"
                nextLabel="Continue"
                onBack={onHome}
                onNext={() => goToStep(2)}
                nextDisabled={!dataset || Boolean(datasetError) || !locationsValid}
              />
            </>
          )}

          {/* ---------- Step 2: freshness threshold ---------- */}
          {step === 2 && (
            <>
              <div className="card-heading">
                <div>
                  <h2>Freshness settings</h2>
                  <p>Set the minimum freshness required at every market.</p>
                </div>
              </div>

              <div className="grid two">
                <div className="field">
                  <label>Starting freshness</label>
                  <div className="fixed-value">
                    <strong>{STARTING_FRESHNESS}%</strong>
                    <span>Fixed</span>
                  </div>
                </div>
                <div className="field">
                  <label htmlFor="threshold">Minimum acceptable freshness</label>
                  <div className="input-with-unit">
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

              {!thresholdValid && <div className="error-message">Use a minimum freshness from 0–100.</div>}

              <FormButtons
                backLabel="Back"
                nextLabel="Continue"
                onBack={() => goToStep(1)}
                onNext={() => goToStep(3)}
                nextDisabled={!thresholdValid}
              />
            </>
          )}

          {/* ---------- Step 3: review and run ---------- */}
          {step === 3 && (
            <>
              <div className="card-heading">
                <div>
                  <h2>Review</h2>
                  <p>Distance, travel time and temperature come from the AgriFresh dataset.</p>
                </div>
                {missingConnections.length > 0 && <span className="badge error">Connections missing</span>}
              </div>

              <div className="review">
                <div className="review-title">
                  <div>
                    <strong>Delivery plan</strong>
                    <div>{farm?.name}</div>
                  </div>
                  <span>{factorial(marketCount)} routes</span>
                </div>
                <dl>
                  <dt>Starting farm</dt>
                  <dd>
                    {farm?.id}, {farm?.name}
                  </dd>
                  <dt>Selected markets</dt>
                  <dd>{selectedMarkets.length}</dd>
                  <dt>Destinations</dt>
                  <dd>
                    {selectedMarkets.map((market) => (
                      <div key={market.id}>
                        {market.id}, {market.name}
                      </div>
                    ))}
                  </dd>
                  <dt>Minimum freshness</dt>
                  <dd>{plan.threshold}%</dd>
                </dl>
                <p>One truck, each market visited once, and no return trip.</p>
              </div>

              {missingConnections.length > 0 && (
                <div className="error-message">
                  Unavailable connection{missingConnections.length > 1 ? "s" : ""}:{" "}
                  {missingConnections.join(", ")}
                </div>
              )}
              {routingError && <div className="error-message">{routingError}</div>}

              <FormButtons
                backLabel="Back"
                nextLabel={processing ? "Calculating routes…" : "Find Best Route"}
                onBack={() => goToStep(2)}
                onNext={onRun}
                nextDisabled={processing || missingConnections.length > 0 || !dataset}
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// The Back / Continue buttons at the bottom of each step
function FormButtons(props: {
  backLabel: string;
  nextLabel: string;
  onBack: () => void;
  onNext: () => void;
  nextDisabled: boolean;
}) {
  return (
    <div className="form-buttons">
      <button className="button secondary" onClick={props.onBack}>
        {props.backLabel}
      </button>
      <button className="button primary" onClick={props.onNext} disabled={props.nextDisabled}>
        {props.nextLabel}
      </button>
    </div>
  );
}
