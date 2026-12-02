import { useState } from "react";
import { files, kindLabel } from "../data";
import { fileFails, fileFindings } from "../selectors";
import type { StudioApi } from "../studio";
import type { FindingKind } from "../types";
import { CodeView } from "../components/CodeView";
import { Empty, PageHeader, Pill } from "../components/ui";

const filters: { id: "all" | FindingKind; label: string }[] = [
  { id: "all", label: "All" },
  { id: "leakage", label: "Leakage" },
  { id: "validation", label: "Validation" },
  { id: "stability", label: "Stability" },
  { id: "reproducibility", label: "Reproducibility" },
  { id: "performance", label: "Performance" },
];

export function Review({ id, studio }: { id?: string; studio: StudioApi }) {
  const file = files.find((item) => item.id === id) ?? files[0];
  const [kind, setKind] = useState<(typeof filters)[number]["id"]>("all");
  const rows = fileFindings(file.id).filter((finding) => kind === "all" || finding.kind === kind);
  const [activeId, setActiveId] = useState<string | undefined>(undefined);
  const active = rows.find((finding) => finding.id === activeId) ?? rows[0];

  function showFinding(findingId: string) {
    setActiveId(findingId);
    const finding = rows.find((item) => item.id === findingId);
    if (!finding) return;
    document.getElementById(`${file.id}-L${finding.lines[0]}`)?.scrollIntoView({ block: "nearest" });
  }

  if (!file) return <Empty title="No files are loaded." href="#/studio" label="Back to the studio" />;
  const failing = fileFails(file, studio.state);

  return (
    <div>
      <PageHeader
        kicker="Review"
        title="Code and analyses, held to a written bar."
        lede="These files are model-written. A blocker stands until you override it as a false positive. Confirming a finding keeps the file failing."
      />
      <div className="mb-4 flex gap-2 overflow-x-auto">
        {files.map((item) => (
          <a
            key={item.id}
            href={`#/review/${item.id}`}
            className={`whitespace-nowrap rounded-sm border px-3 py-2 text-sm no-underline ${
              item.id === file.id ? "border-ink bg-ink text-paper" : "border-line bg-paper text-ink"
            }`}
          >
            {item.name}
          </a>
        ))}
      </div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1">
          {filters.map((filter) => (
            <button
              key={filter.id}
              type="button"
              aria-pressed={kind === filter.id}
              onClick={() => setKind(filter.id)}
              className={`border px-2 py-1 font-mono text-[11px] uppercase tracking-wider ${
                kind === filter.id ? "border-ink bg-ink text-paper" : "border-line bg-paper"
              }`}
            >
              {filter.label}
            </button>
          ))}
        </div>
        <Pill tone={failing ? "fail" : "pass"}>{failing ? "File fails" : "File passes"}</Pill>
      </div>
      <div className="grid min-w-0 grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <CodeView file={file} active={active?.lines} />
        <div className="space-y-3">
          {rows.length === 0 && <p className="text-sm text-muted">No findings in this filter.</p>}
          {rows.map((finding) => {
            const status = studio.state.findings[finding.id] ?? "pending";
            const selected = finding.id === active?.id;
            return (
              <article key={finding.id} className={`border bg-paper p-3 ${selected ? "border-ink" : "border-line"}`}>
                <button type="button" className="block w-full text-left" onClick={() => showFinding(finding.id)}>
                  <span className="font-mono text-[10px] uppercase tracking-wider text-oxide">
                    {kindLabel[finding.kind]} · {finding.severity}
                  </span>
                  <span className="mt-1 block text-sm">{finding.title}</span>
                </button>
                <p className="mt-2 text-sm leading-6 text-muted">{finding.detail}</p>
                <p className="mt-2 text-sm leading-6">{finding.standard}</p>
                <div className="mt-3 flex gap-1">
                  {(["confirmed", "overridden"] as const).map((next) => (
                    <button
                      key={next}
                      type="button"
                      aria-pressed={status === next}
                      onClick={() => studio.setFinding(finding.id, status === next ? "pending" : next)}
                      className={`border px-2 py-2 font-mono text-[10px] uppercase tracking-wider ${
                        status === next ? "border-ink bg-ink text-paper" : "border-line"
                      }`}
                    >
                      {next === "confirmed" ? "Confirm" : "False positive"}
                    </button>
                  ))}
                </div>
                <label className="mt-3 block">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-muted">Note</span>
                  <textarea
                    value={studio.state.notes[`find:${finding.id}`] ?? ""}
                    onChange={(event) => studio.setNote(`find:${finding.id}`, event.target.value)}
                    rows={2}
                    className="mt-1 w-full resize-y border border-line bg-stone px-2 py-2 text-sm"
                  />
                </label>
              </article>
            );
          })}
        </div>
      </div>
    </div>
  );
}
