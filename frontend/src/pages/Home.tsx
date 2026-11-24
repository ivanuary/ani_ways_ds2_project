import { Wordmark } from "../components/Shared";
import AboutUs from "../components/AboutUs";
import carabaoMascotVideo from "../assets/carabao-mascot.webm";
import carabaoMascotPoster from "../assets/carabao-mascot-poster.png";

const steps = [
  { title: "Select delivery locations", text: "Choose a farm and the markets to visit." },
  { title: "Compare possible routes", text: "Use road estimates and CSV temperatures." },
  { title: "Review estimated freshness", text: "See estimated quality at each stop." },
];

export default function Home({ onStart, onHow }: { onStart: () => void; onHow: () => void }) {
  return (
    <>
      <section className="hero">
        <div className="container hero-inner">
          <div>
            <h1>
              <Wordmark />
            </h1>
            <p className="hero-text">Compare routes and estimate freshness at every stop.</p>
            <button className="button primary" onClick={onStart}>
              Plan Delivery
            </button>
          </div>
          <video
            className="mascot"
            src={carabaoMascotVideo}
            poster={carabaoMascotPoster}
            autoPlay
            loop
            muted
            playsInline
            aria-label="Friendly carabao mascot in a straw hat waving, carrying a basket of vegetables"
          />
        </div>
      </section>

      <section className="section tinted">
        <div className="container">
          <div className="section-heading">
            <h2>Plan in three steps</h2>
          </div>
          <div className="grid three">
            {steps.map((step, index) => (
              <article key={step.title}>
                <span className="number-badge">0{index + 1}</span>
                <h3>{step.title}</h3>
                <p>{step.text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container problem">
          <h2>Stop order affects freshness.</h2>
          <p>
            The same markets can create different travel times when visited in a different order.
            Longer journeys may reduce quality at later stops.
          </p>
          <button className="text-link" onClick={onHow}>
            See the model
          </button>
        </div>
      </section>

      <section className="section tinted">
        <div className="container">
          <div className="section-heading">
            <h2>How routes are compared</h2>
          </div>
          <div className="grid two">
            <article className="math-card">
              <div className="symbol">n!</div>
              <div>
                <h3>Permutations</h3>
                <p>Generate every complete market order.</p>
              </div>
            </article>
            <article className="math-card">
              <div className="symbol">Q(k)</div>
              <div>
                <h3>Recursive calculations</h3>
                <p>Carry estimated quality from one leg to the next.</p>
              </div>
            </article>
          </div>
        </div>
      </section>
    
      <AboutUs />
    </>
  );
}
