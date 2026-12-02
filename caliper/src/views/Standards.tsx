import { standards } from "../data";
import { RAG_BARS } from "../grade";
import { PageHeader } from "../components/ui";

const links: Record<string, { href: string; label: string }> = {
  "rag-answer": { href: "#/score/urgent-draft", label: "Score an answer against this standard" },
  "agent-trace": { href: "#/traces/CLM-1844", label: "Walk a trace against this standard" },
  "training-code": { href: "#/review/train", label: "Review the training script" },
  benchmark: { href: "#/benchmarks/fraud-time-split", label: "Run the fraud grader" },
};

export function Standards({ id }: { id?: string }) {
  const selected = standards.find((standard) => standard.id === id) ?? standards[0];
  return (
    <div>
      <PageHeader
        kicker="Standards"
        title="What a correct solution is."
        lede="Pass and fail are written before the score. A miss on a critical clause fails the run. On a benchmark, the pytest grader is the result."
      />
      <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-[16rem_minmax(0,1fr)]">
        <ul className="space-y-1">
          {standards.map((standard) => {
            const active = standard.id === selected.id;
            return (
              <li key={standard.id}>
                <a
                  href={`#/standards/${standard.id}`}
                  className={`block rounded-sm px-2 py-2 text-sm no-underline ${active ? "bg-ink text-paper" : "hover:bg-paper"}`}
                >
                  {standard.title}
                </a>
              </li>
            );
          })}
        </ul>
        <article className="border border-line bg-paper p-5 md:p-8">
          <p className="font-mono text-[11px] uppercase tracking-wider text-muted">{selected.appliesTo}</p>
          <h2 className="mt-2 font-serif text-4xl">{selected.title}</h2>
          <ol className="mt-6 space-y-4">
            {selected.clauses.map((clause, index) => (
              <li key={clause} className="grid grid-cols-[2rem_1fr] gap-2 text-[15px] leading-7">
                <span className="font-mono text-xs text-oxide">{String(index + 1).padStart(2, "0")}</span>
                <span>{clause}</span>
              </li>
            ))}
          </ol>
          <div className="mt-8 border-t border-line pt-5">
            <p className="font-mono text-[11px] uppercase tracking-wider text-muted">Pass rule</p>
            <p className="mt-2 text-[15px] leading-7">{selected.rule}</p>
            {selected.id === "rag-answer" && (
              <p className="mt-3 font-mono text-[12px]">
                Accuracy bar {RAG_BARS.accuracy.toFixed(2)}. Grounding bar {RAG_BARS.grounding.toFixed(2)}.
              </p>
            )}
            <a
              href={links[selected.id]?.href ?? "#/studio"}
              className="mt-4 inline-block text-sm underline decoration-line underline-offset-4"
            >
              {links[selected.id]?.label ?? "Back to the studio"}
            </a>
          </div>
        </article>
      </div>
    </div>
  );
}
