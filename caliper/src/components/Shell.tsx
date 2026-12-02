import type { ReactNode } from "react";
import type { Route, RouteName } from "../router";
import { Vernier } from "./ui";

const links: { name: RouteName; label: string; href: string }[] = [
  { name: "studio", label: "Studio", href: "#/studio" },
  { name: "sets", label: "Eval sets", href: "#/sets" },
  { name: "score", label: "Score", href: "#/score" },
  { name: "traces", label: "Traces", href: "#/traces" },
  { name: "review", label: "Review", href: "#/review" },
  { name: "standards", label: "Standards", href: "#/standards" },
  { name: "benchmarks", label: "Benchmarks", href: "#/benchmarks" },
  { name: "papers", label: "Papers", href: "#/papers" },
];

export function Shell({
  route,
  failing,
  onReset,
  children,
}: {
  route: Route;
  failing: number;
  onReset: () => void;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-full flex-col md:h-full md:flex-row">
      <aside className="border-b border-line bg-rail md:h-full md:w-56 md:shrink-0 md:overflow-y-auto md:border-b-0 md:border-r">
        <div className="flex items-center justify-between gap-4 px-4 py-4 md:block md:px-5 md:py-6">
          <a href="#/studio" className="block text-ink no-underline">
            <span className="font-serif text-[1.7rem] leading-none tracking-tight">Caliper</span>
            <Vernier className="mt-2 hidden h-4 w-28 text-ink md:block" />
            <span className="mt-2 hidden text-xs text-muted md:block">Evaluation studio</span>
          </a>
          <div className="flex items-center gap-3 md:mt-6 md:block">
            <p className="font-mono text-[11px] text-muted">
              {failing} open {failing === 1 ? "fail" : "fails"}
            </p>
            <button
              type="button"
              onClick={onReset}
              className="border border-line bg-paper px-2 py-1 text-[11px] text-ink md:hidden"
            >
              Reset marks
            </button>
          </div>
        </div>
        <nav className="flex flex-wrap gap-1 px-3 pb-3 md:block md:px-3 md:pb-0" aria-label="Desks">
          {links.map((link) => {
            const active = route.name === link.name;
            return (
              <a
                key={link.name}
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={`rounded-sm px-3 py-2 text-sm no-underline md:block ${
                  active ? "bg-ink text-paper" : "text-ink hover:bg-ink/5"
                }`}
              >
                {link.label}
              </a>
            );
          })}
        </nav>
        <div className="hidden px-5 py-6 md:block">
          <p className="text-xs leading-5 text-muted">
            Sample fixtures. People, policies, and runs are invented for the studio.
          </p>
          <button
            type="button"
            onClick={onReset}
            className="mt-4 border border-line bg-paper px-3 py-2 text-left text-xs text-ink"
          >
            Reset marks
          </button>
        </div>
      </aside>
      <main className="min-w-0 flex-1 md:overflow-y-auto">
        <div className="mx-auto w-full min-w-0 max-w-6xl px-4 py-6 md:px-10 md:py-10">{children}</div>
      </main>
    </div>
  );
}
