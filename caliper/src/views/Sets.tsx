import { sources, suites, tasks, traces } from "../data";
import { outputs } from "../data";
import { Empty, PageHeader, Pill } from "../components/ui";

export function Sets({ id }: { id?: string }) {
  const selected = tasks.find((task) => task.id === id) ?? tasks[0];
  if (!selected) return <Empty title="No eval sets are loaded." href="#/studio" label="Back to the studio" />;
  const suite = suites.find((item) => item.id === selected.suiteId);
  const docs = sources.filter((source) => selected.sourceIds.includes(source.id));
  const related = outputs.filter((output) => output.taskId === selected.id);
  const trace = traces.find((item) => item.id === selected.traceId);

  return (
    <div>
      <PageHeader
        kicker="Eval sets"
        title="Tasks, references, and rubrics."
        lede="Each task has an instruction, a reference answer, and the standard a score is computed from. The plan text sits beside the task so a citation can be checked."
      />
      <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-[16rem_minmax(0,1fr)]">
        <ul className="space-y-1">
          {suites.map((item) => (
            <li key={item.id}>
              <p className="px-2 pb-1 pt-3 font-mono text-[11px] uppercase tracking-wider text-muted">{item.name}</p>
              <ul>
                {tasks
                  .filter((task) => task.suiteId === item.id)
                  .map((task) => {
                    const active = task.id === selected.id;
                    return (
                      <li key={task.id}>
                        <a
                          href={`#/sets/${task.id}`}
                          aria-current={active ? "true" : undefined}
                          className={`block rounded-sm px-2 py-2 text-sm no-underline ${active ? "bg-ink text-paper" : "text-ink hover:bg-paper"}`}
                        >
                          {task.title}
                        </a>
                      </li>
                    );
                  })}
              </ul>
            </li>
          ))}
        </ul>

        <article>
          <p className="font-mono text-[11px] uppercase tracking-wider text-muted">{suite?.name}</p>
          <h2 className="mt-1 font-serif text-3xl">{selected.title}</h2>
          <h3 className="mt-6 font-mono text-[11px] uppercase tracking-wider text-muted">Instruction</h3>
          <p className="mt-2 max-w-3xl text-[15px] leading-7">{selected.instruction}</p>
          <h3 className="mt-6 font-mono text-[11px] uppercase tracking-wider text-muted">Reference answer</h3>
          <blockquote className="mt-2 max-w-3xl border-l-2 border-oxide bg-paper px-4 py-3 text-[15px] leading-7">
            {selected.reference}
          </blockquote>

          {selected.criteria.length > 0 && (
            <>
              <h3 className="mt-6 font-mono text-[11px] uppercase tracking-wider text-muted">Rubric</h3>
              <div className="mt-2 min-w-0 max-w-full overflow-x-auto border border-line bg-paper">
                <table className="w-full min-w-[40rem] border-collapse text-left text-sm">
                  <thead className="border-b border-line font-mono text-[11px] uppercase tracking-wider text-muted">
                    <tr>
                      <th className="px-3 py-2 font-medium">Criterion</th>
                      <th className="px-3 py-2 font-medium">Score</th>
                      <th className="px-3 py-2 font-medium">Weight</th>
                      <th className="px-3 py-2 font-medium">Pass standard</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selected.criteria.map((criterion) => (
                      <tr key={criterion.id} className="border-b border-line last:border-b-0">
                        <td className="px-3 py-3 align-top">
                          <span className="block">{criterion.name}</span>
                          {criterion.critical && (
                            <span className="mt-1 block font-mono text-[10px] uppercase tracking-wider text-oxide">Critical</span>
                          )}
                        </td>
                        <td className="px-3 py-3 align-top capitalize text-muted">{criterion.dimension}</td>
                        <td className="px-3 py-3 align-top font-mono">{criterion.weight}</td>
                        <td className="px-3 py-3 align-top leading-6">{criterion.standard}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {trace && (
            <>
              <h3 className="mt-6 font-mono text-[11px] uppercase tracking-wider text-muted">Step rubric</h3>
              <ol className="mt-2 space-y-2">
                {trace.steps.map((step, index) => (
                  <li key={step.id} className="border border-line bg-paper px-4 py-3">
                    <p className="font-mono text-[11px] uppercase tracking-wider text-muted">
                      Step {index + 1}
                      {step.critical ? " · critical" : " · supporting"}
                    </p>
                    <p className="mt-1 text-sm">{step.title}</p>
                    <p className="mt-1 text-sm leading-6 text-muted">{step.expected}</p>
                  </li>
                ))}
              </ol>
              <a href={`#/traces/${trace.id}`} className="mt-3 inline-block text-sm underline decoration-line underline-offset-4">
                Open the reference trace
              </a>
            </>
          )}

          {related.length > 0 && (
            <div className="mt-6 flex flex-wrap gap-2">
              {related.map((output) => (
                <a key={output.id} href={`#/score/${output.id}`} className="no-underline">
                  <Pill tone="ink">{output.candidate}</Pill>
                </a>
              ))}
            </div>
          )}

          <h3 className="mt-8 font-mono text-[11px] uppercase tracking-wider text-muted">Source text</h3>
          <div className="mt-2 grid gap-3">
            {docs.map((doc) => (
              <article key={doc.id} className="border border-line bg-paper px-4 py-3">
                <p className="font-mono text-[12px]">§{doc.id} · {doc.title}</p>
                <p className="mt-2 text-sm leading-6">{doc.body}</p>
              </article>
            ))}
          </div>
        </article>
      </div>
    </div>
  );
}
