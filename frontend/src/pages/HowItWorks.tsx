import {
  STARTING_FRESHNESS,
  TEMPERATURE_DECAY_COEFFICIENT,
  TIME_DECAY_COEFFICIENT,
} from "../planner";

const rules = [
  "Reject any route that falls below the threshold at any stop.",
  "Rank passing routes by highest final estimated quality.",
  "Use shortest travel time to break a quality tie.",
  "Identify all equally recommended routes if a tie remains.",
];

const limitations = [
  "Travel times are estimated from dataset distances at a fixed average speed and may differ from live conditions.",
  "The linear quality model is simplified and is not a food-safety assessment.",
  "The application does not guarantee zero spoilage.",
  "Live traffic, delivery windows, truck capacity, loading time, and return trips are outside this prototype.",
  "With equal temperatures and an equal number of legs, every route has the same temperature penalty. When α is positive, shorter travel time then gives higher final quality.",
];

const pseudocode = `routes = generate all permutations(markets)
for each route:
  quality = 100
  for each stop:
    quality = previous quality - time loss - temperature loss
    if quality < threshold: mark route rejected
rank passing routes by final quality, then travel time`;

export default function HowItWorks() {
  return (
    <div>
      <section className="section tinted">
        <div className="container narrow">
          <h1>How Ani-Ways works</h1>
          <p className="intro">
            Select farms and markets from the Ani-Ways dataset. Ani-Ways then checks market orders
            and calculates quality one stop at a time.
          </p>
        </div>
      </section>

      <div className="container narrow how-layout">
        <div>
          <section id="how-1">
            <div>
              <h2>1. The delivery problem</h2>
              <p>
                Different stop orders create different travel times and quality estimates. Distance
                and temperature come from the Ani-Ways dataset, and travel time is estimated from the
                distance at a fixed average speed.
              </p>
            </div>
          </section>

          <section id="how-2">
            <div>
              <h2>2. Permutations</h2>
              <p>
                For <em>n</em> markets, there are <strong>n!</strong> complete stop orders.
              </p>
              <div className="example boxed">
                <strong>4! = 4 × 3 × 2 × 1 = 24 routes</strong>
              </div>
            </div>
          </section>

          <section id="how-3">
            <div>
              <h2>3. Recursive quality calculations</h2>
              <p>Each stop starts with the quality remaining after the previous leg.</p>
              <div className="big-formula">
                <code>Q(k) = Q(k−1) − [α × hours(k) + β × temperature(k)]</code>
              </div>
              <dl className="definitions">
                <dt>Q(k)</dt>
                <dd>Estimated quality after journey leg k</dd>
                <dt>Q(0)</dt>
                <dd>Starting quality, fixed at {STARTING_FRESHNESS}%</dd>
                <dt>α</dt>
                <dd>{TIME_DECAY_COEFFICIENT}, fixed points lost per travel hour</dd>
                <dt>β</dt>
                <dd>{TEMPERATURE_DECAY_COEFFICIENT}, fixed points lost per °C per journey leg</dd>
              </dl>
              <div className="example">
                <code>Q(1) = 100 − [(1.5 × 1 hour) + (0.1 × 30°C)]</code>
                <code>Q(1) = 100 − [1.5 + 3] = 95.5%</code>
              </div>
            </div>
          </section>

          <section id="how-4">
            <div>
              <h2>4. Filtering and ranking</h2>
              <ol className="rules">
                {rules.map((rule) => (
                  <li key={rule}>{rule}</li>
                ))}
              </ol>
              <details className="pseudocode">
                <summary>View pseudocode</summary>
                <pre>{pseudocode}</pre>
              </details>
            </div>
          </section>

          <section id="how-5">
            <div>
              <h2>5. Assumptions and limitations</h2>
              <ul className="bullets">
                {limitations.map((text) => (
                  <li key={text}>{text}</li>
                ))}
              </ul>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
