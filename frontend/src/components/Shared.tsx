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

export function Logo() {
  return (
    <div className="logo" aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
        <path d="M12 20V9" strokeLinecap="round" />
        <path d="M12 12C8.4 12 5.5 9.8 5 6.2c3.8-.5 6.4 1.2 7 5.8Z" strokeLinejoin="round" />
        <path d="M12 9.5c.7-3.5 3-5.2 6.5-5.5.2 3.5-2.3 5.7-6.5 5.5Z" strokeLinejoin="round" />
      </svg>
    </div>
  );
}

// Small green label above a heading
export function Kicker({ children }: { children: React.ReactNode }) {
  return <span className="kicker">{children}</span>;
}
