export const routeNames = [
  "studio",
  "sets",
  "score",
  "traces",
  "review",
  "standards",
  "benchmarks",
  "papers",
] as const;

export type RouteName = (typeof routeNames)[number];

export type Route = {
  name: RouteName;
  id?: string;
  title: string;
};

const titles: Record<RouteName, string> = {
  studio: "Studio",
  sets: "Eval sets",
  score: "Score",
  traces: "Traces",
  review: "Review",
  standards: "Standards",
  benchmarks: "Benchmarks",
  papers: "Papers",
};

export function parseRoute(hash: string): Route {
  const path = hash.replace(/^#/, "").split("?")[0] ?? "";
  const parts = path.split("/").filter(Boolean);
  const head = parts[0];
  const name = routeNames.includes(head as RouteName) ? (head as RouteName) : "studio";
  const id = parts[1] ? decodeURIComponent(parts[1]) : undefined;
  return { name, id, title: titles[name] };
}
