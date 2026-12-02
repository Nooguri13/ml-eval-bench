import { outputs, sources, tasks } from "../data";
import { RAG_BARS } from "../grade";
import { judgmentsFor, outputResult, scorecard, taskById } from "../selectors";
import type { StudioApi } from "../studio";
import type { Judgment } from "../types";
import { Empty, Meter, PageHeader, Pill, Segments, formatScore } from "../components/ui";

const marks: Judgment[] = ["met", "partial", "missed"];

export function Score({ id, studio }: { id?: string; studio: StudioApi }) {
  if (!id) return <Index state={studio.state} />;
  const output = outputs.find((item) => item.id === id);
  if (!output) return <Empty title="That output is not in the fixtures." href="#/score" label="All outputs" />;
  const task = taskById(output.taskId);
  if (!task) return <Empty title="That task is missing." href="#/score" label="All outputs" />;
  const result = outputResult(output, studio.state);
  const judgments = judgmentsFor(output, studio.state);
  const docs = sources.filter((source) => output.citations.includes(source.id) || task.sourceIds.includes(source.id));
  const siblings = outputs.filter((item) => item.taskId === output.taskId);

  const copy = () => {
    const text = scorecard(output, studio.state);
    void navigator.clipboard.writeText(text).catch(() => {
      window.prompt("Copy the scorecard", text);
    });
  };

  return (
    <div>
      <p className="font-mono text-[11px] uppercase tracking-wider text-muted">
        <a href="#/score" className="text-muted">
          Score
        </a>
        <span> / {task.title}</span>
      </p>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-4xl italic leading-none md:text-5xl">{result.pass ? "Pass" : "Fail"}</h1>
          <p className="mt-3 max-w-xl text-sm leading-6 text-muted">{result.reason}</p>
        </div>
        <div className="flex gap-6">
          <ScoreFigure label="Accuracy" value={result.accuracy} bar={RAG_BARS.accuracy} />
          <ScoreFigure label="Grounding" value={result.grounding} bar={RAG_BARS.grounding} />
        </div>
      </div>

      <div className="mt-6 flex flex-wrap gap-2">
        {siblings.map((item) => (
          <a
            key={item.id}
            href={`#/score/${item.id}`}
            className={`rounded-sm border px-3 py-2 text-sm no-underline ${
              item.id === output.id ? "border-ink bg-ink text-paper" : "border-line bg-paper text-ink"
            }`}
          >
            {item.candidate}
          </a>
        ))}
      </div>

      <div className="mt-6 grid min-w-0 grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-4">
          <section className="border border-line bg-paper p-5">
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 className="font-mono text-[11px] uppercase tracking-wider text-muted">{output.candidate}</h2>
              <p className="text-xs text-muted">
                <span className="mark-bad">Marked</span> spans are unsupported. Underlined spans are citations.
              </p>
            </div>
            <Segments segments={output.segments} />
            <p className="mt-4 font-mono text-[11px] text-muted">Cites §{output.citations.join(", §")}</p>
          </section>

          <section className="border border-line bg-paper p-5">
            <h2 className="font-mono text-[11px] uppercase tracking-wider text-muted">Reference</h2>
            <p className="mt-2 text-sm leading-6">{task.reference}</p>
            <a href={`#/sets/${task.id}`} className="mt-3 inline-block text-sm underline decoration-line underline-offset-4">
              Rubric and source text
            </a>
          </section>

          <section className="grid gap-3">
            {docs.map((doc) => (
              <article key={doc.id} className="border border-line px-4 py-3">
                <p className="font-mono text-[12px]">§{doc.id} · {doc.title}</p>
                <p className="mt-2 text-sm leading-6 text-muted">{doc.body}</p>
              </article>
            ))}
          </section>
        </div>

        <aside className="space-y-3 xl:sticky xl:top-6 xl:self-start">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-2xl">Rubric</h2>
            <button type="button" onClick={() => void copy()} className="border border-line bg-paper px-3 py-2 text-xs">
              Copy scorecard
            </button>
          </div>
          {task.criteria.map((criterion) => {
            const current = judgments[criterion.id];
            const fixture = output.judgments[criterion.id];
            const stored = studio.state.judgments[`${output.id}:${criterion.id}`];
            const overridden = stored !== undefined && stored !== fixture?.judgment;
            return (
              <section key={criterion.id} className="border border-line bg-paper p-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm">{criterion.name}</p>
                    <p className="mt-1 font-mono text-[10px] uppercase tracking-wider text-muted">
                      {criterion.dimension} · weight {criterion.weight}
                      {criterion.critical ? " · critical" : ""}
                    </p>
                  </div>
                  <Pill tone={current === "met" ? "pass" : current === "missed" ? "fail" : "warn"}>{current}</Pill>
                </div>
                <p className="mt-2 text-xs leading-5 text-muted">{criterion.standard}</p>
                {fixture && <p className="mt-2 text-sm leading-6">{fixture.evidence}</p>}
                <div className="mt-3 flex gap-1" role="group" aria-label={criterion.name}>
                  {marks.map((mark) => (
                    <button
                      key={mark}
                      type="button"
                      aria-pressed={current === mark}
                      onClick={() => {
                        if (fixture && mark === fixture.judgment) studio.clearJudgment(output.id, criterion.id);
                        else studio.setJudgment(output.id, criterion.id, mark);
                      }}
                      className={`flex-1 border px-2 py-2 font-mono text-[11px] uppercase tracking-wider ${
                        current === mark
                          ? mark === "met"
                            ? "border-pass bg-pass text-paper"
                            : mark === "missed"
                              ? "border-fail bg-fail text-paper"
                              : "border-warn bg-warn text-paper"
                          : "border-line bg-stone text-ink"
                      }`}
                    >
                      {mark}
                    </button>
                  ))}
                </div>
                {overridden && <p className="mt-2 font-mono text-[10px] uppercase tracking-wider text-oxide">Mark overrides the fixture</p>}
              </section>
            );
          })}
          <label className="block border border-line bg-paper p-3">
            <span className="font-mono text-[11px] uppercase tracking-wider text-muted">Reviewer note</span>
            <textarea
              value={studio.state.notes[`out:${output.id}`] ?? ""}
              onChange={(event) => studio.setNote(`out:${output.id}`, event.target.value)}
              rows={3}
              className="mt-2 w-full resize-y border border-line bg-stone px-2 py-2 text-sm"
              placeholder="What a later reader should know about this mark."
            />
          </label>
        </aside>
      </div>
    </div>
  );
}

function ScoreFigure({ label, value, bar }: { label: string; value: number; bar: number }) {
  return (
    <div className="w-28">
      <p className="font-mono text-[11px] uppercase tracking-wider text-muted">{label}</p>
      <p className="font-serif text-3xl leading-none">{formatScore(value)}</p>
      <div className="mt-2">
        <Meter value={value} tone={value >= bar ? "pass" : "fail"} />
      </div>
    </div>
  );
}

function Index({ state }: { state: StudioApi["state"] }) {
  return (
    <div>
      <PageHeader
        kicker="Score"
        title="Accuracy and grounding, scored apart."
        lede={`A run passes at accuracy ${RAG_BARS.accuracy.toFixed(2)} and grounding ${RAG_BARS.grounding.toFixed(2)}, with no critical criterion missed. Change a mark and the score follows.`}
      />
      <div className="space-y-8">
        {tasks
          .filter((task) => task.criteria.length > 0)
          .map((task) => (
            <section key={task.id}>
              <h2 className="font-serif text-2xl">{task.title}</h2>
              <ul className="mt-3 divide-y divide-line border border-line bg-paper">
                {outputs
                  .filter((output) => output.taskId === task.id)
                  .map((output) => {
                    const result = outputResult(output, state);
                    return (
                      <li key={output.id}>
                        <a href={`#/score/${output.id}`} className="flex items-start justify-between gap-4 px-4 py-4 no-underline hover:bg-stone">
                          <span>
                            <span className="block text-sm text-ink">{output.candidate}</span>
                            <span className="mt-1 block text-sm text-muted">{result.reason}</span>
                          </span>
                          <span className="shrink-0 text-right">
                            <Pill tone={result.pass ? "pass" : "fail"}>{result.pass ? "Pass" : "Fail"}</Pill>
                            <span className="mt-2 block font-mono text-[11px] text-muted">
                              A {formatScore(result.accuracy)} · G {formatScore(result.grounding)}
                            </span>
                          </span>
                        </a>
                      </li>
                    );
                  })}
              </ul>
            </section>
          ))}
      </div>
    </div>
  );
}
