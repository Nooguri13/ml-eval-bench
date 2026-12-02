import { traces } from "../data";
import { stepVerdicts, traceResult } from "../selectors";
import type { StudioApi } from "../studio";
import type { StepVerdict } from "../types";
import { Empty, PageHeader, Pill } from "../components/ui";

const marks: StepVerdict[] = ["pass", "fail", "warn"];

export function Traces({ id, hash, studio }: { id?: string; hash: string; studio: StudioApi }) {
  if (!id) return <Index state={studio.state} />;
  const trace = traces.find((item) => item.id === id);
  if (!trace) return <Empty title="That trace is not in the fixtures." href="#/traces" label="All traces" />;
  const verdicts = stepVerdicts(trace, studio.state);
  const result = traceResult(trace, studio.state);
  const selectedId =
    new URLSearchParams(hash.split("?")[1] ?? "").get("step") ??
    trace.steps.find((step) => verdicts[step.id] === "fail")?.id ??
    trace.steps[0].id;
  const step = trace.steps.find((item) => item.id === selectedId) ?? trace.steps[0];
  const verdict = verdicts[step.id];

  return (
    <div>
      <p className="font-mono text-[11px] uppercase tracking-wider text-muted">
        <a href="#/traces" className="text-muted">
          Traces
        </a>
        <span> / {trace.id}</span>
      </p>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-4xl italic leading-none">{result.pass ? "Pass" : "Fail"}</h1>
          <p className="mt-3 max-w-xl text-sm leading-6 text-muted">{result.reason}</p>
        </div>
        <a href="#/benchmarks/claims-trace" className="text-sm underline decoration-line underline-offset-4">
          Automated grader for this task
        </a>
      </div>
      <p className="mt-4 max-w-3xl text-sm leading-6">{trace.summary}</p>
      <p className="mt-2 font-mono text-[11px] uppercase tracking-wider text-muted">Member {trace.member} · fixture</p>

      <div className="mt-6 grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-[18rem_minmax(0,1fr)]">
        <ol className="space-y-1">
          {trace.steps.map((item, index) => {
            const mark = verdicts[item.id];
            const active = item.id === step.id;
            return (
              <li key={item.id}>
                <a
                  href={`#/traces/${trace.id}?step=${item.id}`}
                  className={`block rounded-sm border px-3 py-3 no-underline ${active ? "border-ink bg-paper" : "border-transparent hover:border-line"}`}
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] text-muted">{index + 1}</span>
                    <Pill tone={mark === "pass" ? "pass" : mark === "fail" ? "fail" : "warn"}>{mark}</Pill>
                  </span>
                  <span className="mt-1 block text-sm text-ink">{item.title}</span>
                  <span className="mt-1 block font-mono text-[11px] text-muted">{item.tool}</span>
                </a>
              </li>
            );
          })}
        </ol>

        <section className="border border-line bg-paper p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-serif text-3xl">{step.title}</h2>
              <p className="mt-1 font-mono text-[12px] text-muted">
                {step.tool}
                {step.critical ? " · critical" : " · supporting"}
              </p>
            </div>
            <Pill tone={verdict === "pass" ? "pass" : verdict === "fail" ? "fail" : "warn"}>{verdict}</Pill>
          </div>
          <h3 className="mt-5 font-mono text-[11px] uppercase tracking-wider text-muted">What a pass looks like</h3>
          <p className="mt-2 text-sm leading-6">{step.expected}</p>
          <h3 className="mt-5 font-mono text-[11px] uppercase tracking-wider text-muted">What the run did</h3>
          <p className="mt-2 text-sm leading-6">{step.observation}</p>
          <div className="mt-5 grid gap-3 md:grid-cols-2">
            <pre className="whitespace-pre-wrap border border-line bg-stone p-3 font-mono text-[12px] leading-5">
              <span className="mb-2 block text-[10px] uppercase tracking-wider text-muted">Request</span>
              {step.request}
            </pre>
            <pre className="whitespace-pre-wrap border border-line bg-stone p-3 font-mono text-[12px] leading-5">
              <span className="mb-2 block text-[10px] uppercase tracking-wider text-muted">Result</span>
              {step.result}
            </pre>
          </div>
          <div className="mt-5 flex gap-1" role="group" aria-label="Step verdict">
            {marks.map((mark) => (
              <button
                key={mark}
                type="button"
                aria-pressed={verdict === mark}
                onClick={() => studio.setStep(trace.id, step.id, mark)}
                className={`border px-4 py-2 font-mono text-[11px] uppercase tracking-wider ${
                  verdict === mark ? "border-ink bg-ink text-paper" : "border-line bg-stone"
                }`}
              >
                {mark}
              </button>
            ))}
          </div>
          <label className="mt-4 block">
            <span className="font-mono text-[11px] uppercase tracking-wider text-muted">Reviewer note</span>
            <textarea
              value={studio.state.notes[`trace:${trace.id}:${step.id}`] ?? ""}
              onChange={(event) => studio.setNote(`trace:${trace.id}:${step.id}`, event.target.value)}
              rows={3}
              className="mt-2 w-full resize-y border border-line bg-stone px-2 py-2 text-sm"
              placeholder="Why this step holds or fails."
            />
          </label>
        </section>
      </div>
    </div>
  );
}

function Index({ state }: { state: StudioApi["state"] }) {
  return (
    <div>
      <PageHeader
        kicker="Traces"
        title="Each tool step, in order."
        lede="A plausible final sentence can hide a failed lookup. The trace passes when every critical step passes. A warning on a supporting step can still pass."
      />
      <ul className="divide-y divide-line border border-line bg-paper">
        {traces.map((trace) => {
          const result = traceResult(trace, state);
          return (
            <li key={trace.id}>
              <a href={`#/traces/${trace.id}`} className="block px-4 py-4 no-underline hover:bg-stone">
                <span className="flex items-center justify-between gap-3">
                  <span className="font-mono text-[12px]">{trace.id}</span>
                  <Pill tone={result.pass ? "pass" : "fail"}>{result.pass ? "Pass" : "Fail"}</Pill>
                </span>
                <span className="mt-1 block text-sm text-ink">{trace.title}</span>
                <span className="mt-1 block text-sm leading-6 text-muted">{result.reason}</span>
              </a>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
