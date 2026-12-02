import { useEffect, useState } from "react";
import { Shell } from "./components/Shell";
import { parseRoute, type Route } from "./router";
import { queue } from "./selectors";
import { useStudio } from "./studio";
import { Benchmarks } from "./views/Benchmarks";
import { Papers } from "./views/Papers";
import { Review } from "./views/Review";
import { Score } from "./views/Score";
import { Sets } from "./views/Sets";
import { Standards } from "./views/Standards";
import { Studio } from "./views/Studio";
import { Traces } from "./views/Traces";

function useRoute(): { route: Route; hash: string } {
  const [hash, setHash] = useState(() => window.location.hash || "#/studio");
  useEffect(() => {
    const sync = () => setHash(window.location.hash || "#/studio");
    window.addEventListener("hashchange", sync);
    if (!window.location.hash) window.location.hash = "#/studio";
    return () => window.removeEventListener("hashchange", sync);
  }, []);
  return { route: parseRoute(hash), hash };
}

export function App() {
  const { route, hash } = useRoute();
  const studio = useStudio();
  useEffect(() => {
    document.title = `Caliper · ${route.title}`;
  }, [route.title]);

  return (
    <Shell route={route} failing={queue(studio.state).length} onReset={studio.reset}>
      {route.name === "studio" && <Studio state={studio.state} />}
      {route.name === "sets" && <Sets id={route.id} />}
      {route.name === "score" && <Score id={route.id} studio={studio} />}
      {route.name === "traces" && <Traces id={route.id} hash={hash} studio={studio} />}
      {route.name === "review" && <Review id={route.id} studio={studio} />}
      {route.name === "standards" && <Standards id={route.id} />}
      {route.name === "benchmarks" && <Benchmarks id={route.id} studio={studio} />}
      {route.name === "papers" && <Papers />}
    </Shell>
  );
}
