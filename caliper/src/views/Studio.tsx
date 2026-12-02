import { files, standards } from "../data";
import { allPassed } from "../grade";
import { claimsTests, fileFindings, findingBlocks, fraudTests, passing, queue, ragStats, traceResult } from "../selectors";
import type { StudioState } from "../types";
import { traces } from "../data";
import { Meter, PageHeader, Pill } from "../components/ui";

export function Studio({ state }: { state: StudioState }) {
  const open = queue(state);
  const done = passing(state);
  const rag = ragStats(state);
  const traceRows = traces.map((trace) => ({ trace, result: traceResult(trace, state) }));
  const blockers = files.reduce(
    (sum, file) => sum + fileFindings(file.id).filter((finding) => findingBlocks(finding, state)).length,
    0,
  );
  const fraud = fraudTests(state);
  const claims = claimsTests(state);
  const gradersGreen = [allPassed(fraud), allPassed(claims.tests)].filter(Boolean).length;

  return (
    <div>
      <PageHeader
        kicker="Studio"
        title="Runs that miss the written standard."
        lede="Accuracy and grounding are scored apart. Agent runs are checked one tool step at a time. Model-written training code is held to leakage, validation, stability, reproducibility, and performance. A pytest grader is the pass/fail on a benchmark."
      />
      <section aria-label="Open failures">
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="font-serif text-2xl">Open</h2>
          <p className="font-mono text-[11px] uppercase tracking-wider text-muted">{open.length} in the queue</p>
        </div>
        <ul className="divide-y divide-line border border-line bg-paper">
          {open.map((item) => (
            <li key={item.href + item.title}>
              <a href={item.href} className="block px-4 py-4 no-underline hover:bg-stone">
                <span className="font-mono text-[11px] uppercase tracking-wider text-oxide">{item.kicker}</span>
                <span className="mt-1 block text-[15px] text-ink">{item.title}</span>
                <span className="mt-1 block text-sm leading-6 text-muted">{item.reason}</span>
              </a>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-8 grid gap-3 md:grid-cols-2" aria-label="Suite meters">
        <article className="border border-line bg-paper p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="font-serif text-xl">Benefits RAG</h3>
              <p className="mt-1 text-sm text-muted">{rag.total} scored outputs</p>
            </div>
            <Pill tone={rag.failing === 0 ? "pass" : "fail"}>{rag.failing} fail</Pill>
          </div>
          <div className="mt-4 space-y-3">
            <div>
              <div className="mb-1 flex justify-between font-mono text-[11px] uppercase tracking-wider text-muted">
                <span>Accuracy</span>
                <span>{rag.accuracy.toFixed(2)}</span>
              </div>
              <Meter value={rag.accuracy} tone={rag.accuracy >= 0.8 ? "pass" : "fail"} />
            </div>
            <div>
              <div className="mb-1 flex justify-between font-mono text-[11px] uppercase tracking-wider text-muted">
                <span>Grounding</span>
                <span>{rag.grounding.toFixed(2)}</span>
              </div>
              <Meter value={rag.grounding} tone={rag.grounding >= 0.8 ? "pass" : "fail"} />
            </div>
          </div>
        </article>

        <article className="border border-line bg-paper p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="font-serif text-xl">Claims agent</h3>
              <p className="mt-1 text-sm text-muted">{traceRows.length} tool-use runs</p>
            </div>
            <Pill tone={traceRows.every((row) => row.result.pass) ? "pass" : "fail"}>
              {traceRows.filter((row) => !row.result.pass).length} fail
            </Pill>
          </div>
          <ul className="mt-4 space-y-2">
            {traceRows.map(({ trace, result }) => (
              <li key={trace.id} className="flex items-start justify-between gap-3 text-sm">
                <a href={`#/traces/${trace.id}`} className="text-ink">
                  {trace.id}
                </a>
                <span className={result.pass ? "text-pass" : "text-fail"}>{result.pass ? "Pass" : "Fail"}</span>
              </li>
            ))}
          </ul>
        </article>

        <article className="border border-line bg-paper p-4">
          <div className="flex items-start justify-between gap-3">
            <h3 className="font-serif text-xl">Code review</h3>
            <Pill tone={blockers === 0 ? "pass" : "fail"}>{blockers} blockers</Pill>
          </div>
          <p className="mt-3 text-sm leading-6 text-muted">
            Leakage, validation, unstable training, reproducibility, and performance. A file stays failing while a blocker stands.
          </p>
          <a href="#/review" className="mt-3 inline-block text-sm underline decoration-line underline-offset-4">
            Open the review desk
          </a>
        </article>

        <article className="border border-line bg-paper p-4">
          <div className="flex items-start justify-between gap-3">
            <h3 className="font-serif text-xl">Benchmarks</h3>
            <Pill tone={gradersGreen === 2 ? "pass" : "fail"}>
              {gradersGreen}/2 green
            </Pill>
          </div>
          <p className="mt-3 text-sm leading-6 text-muted">
            Each task ships an instruction, a Docker environment, a reference solution, and a pytest grader. The grader is the pass/fail.
          </p>
          <a href="#/benchmarks" className="mt-3 inline-block text-sm underline decoration-line underline-offset-4">
            Run the graders
          </a>
        </article>
      </section>

      <section className="mt-8" aria-label="Passing runs">
        <h2 className="font-serif text-2xl">Passing</h2>
        <p className="mt-1 text-sm text-muted">{done.length} runs currently meet a standard. {standards.length} standards are in force.</p>
        <ul className="mt-3 divide-y divide-line border border-line">
          {done.map((item) => (
            <li key={item.href}>
              <a href={item.href} className="flex items-baseline justify-between gap-4 px-4 py-3 no-underline hover:bg-paper">
                <span className="text-sm text-ink">{item.title}</span>
                <span className="font-mono text-[11px] uppercase tracking-wider text-pass">Pass</span>
              </a>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
