// Small pieces used on more than one page.

export type Page = "home" | "planner" | "results" | "comparison" | "how";

// "Ani-Ways" in two colors
export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <span className={`wordmark ${className}`} aria-label="Ani-Ways">
      <span className="ani">Ani-</span>
      <span className="ways">Ways</span>
    </span>
  );
}

// Small green label above a heading
export function Kicker({ children }: { children: React.ReactNode }) {
  return <span className="kicker">{children}</span>;
}
