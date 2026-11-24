// Small pieces used on more than one page.

export type Page = "home" | "planner" | "results" | "comparison" | "how";

// "AgriFresh" in two colors
export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <span className={`wordmark ${className}`} aria-label="AgriFresh">
      <span className="agri">Agri</span>
      <span className="fresh">Fresh</span>
    </span>
  );
}

// Small green label above a heading
export function Kicker({ children }: { children: React.ReactNode }) {
  return <span className="kicker">{children}</span>;
}
