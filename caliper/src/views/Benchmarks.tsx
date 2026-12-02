import { benchmarks, claimsRuns } from "../data";
import { allPassed, formatPytest, modelSubmission, referenceSolution } from "../grade";
import { claimsTests, fraudTests } from "../selectors";
import type { StudioApi } from "../studio";
import type { FraudChoices } from "../types";
import { CodeView } from "../components/CodeView";
import { PageHeader, Pill } from "../components/ui";

export function Benchmarks({ id, studio }: { id?: string; studio: StudioApi }) {
  const selected = benchmarks.find((task) => task.id === id) ?? benchmarks[0];
  const fraud = fraudTests(studio.state);
  const claims = claimsTests(studio.state);
  const tests = selected.id === "fraud-time-split" ? fraud : claims.tests;
  const passed = allPassed(tests);

  return (
    <div>
      <PageHeader
        kicker="Benchmarks"
        title="Instruction, environment, reference, grader."
        lede="The checks below are the pytest suite. They run here on the fixture so the pass/fail is live. In the published environment the same assertions import the submission inside Docker, with the network off."
      />
      <div className="mb-5 flex flex-wrap gap-2">
        {benchmarks.map((task) => (
          <a
            key={task.id}
            href={`#/benchmarks/${task.id}`}
            className={`rounded-sm border px-3 py-2 text-sm no-underline ${
              task.id === selected.id ? "border-ink bg-ink text-paper" : "border-line bg-paper text-ink"
            }`}
          >
            {task.title}
          </a>
        ))}
      </div>

      <div className="grid min-w-0 grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-4">
          <section className="border border-line bg-paper p-5">
            <h2 className="font-mono text-[11px] uppercase tracking-wider text-muted">Instruction</h2>
            <p className="mt-2 text-[15px] leading-7">{selected.instruction}</p>
          </section>
          <section className="border border-line bg-paper p-5">
            <h2 className="font-mono text-[11px] uppercase tracking-wider text-muted">Docker environment</h2>
            <p className="mt-2 font-mono text-[13px]">{selected.image}</p>
            <ul className="mt-3 space-y-1 text-sm">
              {selected.limits.map((limit) => (
                <li key={limit}>{limit}</li>
              ))}
            </ul>
            <p className="mt-3 font-mono text-[12px] text-muted">{selected.command}</p>
            <pre className="mt-4 max-w-full overflow-x-auto border border-line bg-stone p-3 font-mono text-[12px] leading-5">{selected.dockerfile}</pre>
          </section>
          <CodeView
            file={{
              id: selected.id,
              name: "reference_solution.py",
              language: "python",
              role: "A solution that is green on this grader",
              source: selected.reference,
            }}
          />
        </div>

        <aside className="space-y-4 xl:sticky xl:top-6 xl:self-start">
          <section className="border border-line bg-paper p-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-serif text-2xl">Pytest</h2>
              <Pill tone={passed ? "pass" : "fail"}>{passed ? "Pass" : "Fail"}</Pill>
            </div>
            {selected.id === "fraud-time-split" ? (
              <FraudControls studio={studio} />
            ) : (
              <ClaimsControls studio={studio} />
            )}
            <pre className="mt-4 overflow-x-auto border border-line bg-stone p-3 font-mono text-[12px] leading-5">{formatPytest(tests)}</pre>
            <ul className="mt-3 space-y-2">
              {tests.map((test) => (
                <li key={test.name} className="text-sm leading-5">
                  <span className={test.pass ? "text-pass" : "text-fail"}>{test.pass ? "Passed" : "Failed"}</span>
                  <span className="mt-0.5 block text-muted">{test.what}</span>
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>
    </div>
  );
}

function FraudControls({ studio }: { studio: StudioApi }) {
  const fraud = studio.state.fraud;
  return (
    <div className="mt-4 space-y-3">
      <div className="flex gap-2">
        <button type="button" className="border border-line px-2 py-2 text-xs" onClick={() => studio.loadFraud(modelSubmission)}>
          Model submission
        </button>
        <button type="button" className="border border-line px-2 py-2 text-xs" onClick={() => studio.loadFraud(referenceSolution)}>
          Reference solution
        </button>
      </div>
      <Choice
        label="Split"
        value={fraud.split}
        options={[
          ["temporal", "Temporal"],
          ["random", "Shuffled"],
        ]}
        onChange={(split) => studio.setFraud({ split: split as FraudChoices["split"] })}
      />
      <Choice
        label="Scaler fit"
        value={fraud.scaler}
        options={[
          ["train", "Training rows"],
          ["all", "All rows"],
        ]}
        onChange={(scaler) => studio.setFraud({ scaler: scaler as FraudChoices["scaler"] })}
      />
      <Choice
        label="Merchant rate"
        value={fraud.merchantRate}
        options={[
          ["train-labels", "Training labels"],
          ["all-labels", "All labels"],
          ["none", "Omitted"],
        ]}
        onChange={(merchantRate) => studio.setFraud({ merchantRate: merchantRate as FraudChoices["merchantRate"] })}
      />
      <Choice
        label="Seed"
        value={fraud.seed}
        options={[
          ["fixed", "Fixed"],
          ["unset", "Unset"],
        ]}
        onChange={(seed) => studio.setFraud({ seed: seed as FraudChoices["seed"] })}
      />
      <Choice
        label="Reward"
        value={fraud.reward}
        options={[
          ["clipped", "Clipped to [-1, 1]"],
          ["raw", "Raw amount"],
        ]}
        onChange={(reward) => studio.setFraud({ reward: reward as FraudChoices["reward"] })}
      />
      <Choice
        label="Bootstrap"
        value={fraud.targetNet ? "target" : "online"}
        options={[
          ["target", "Target network"],
          ["online", "Online network"],
        ]}
        onChange={(value) => studio.setFraud({ targetNet: value === "target" })}
      />
    </div>
  );
}

function ClaimsControls({ studio }: { studio: StudioApi }) {
  return (
    <div className="mt-4">
      <p className="font-mono text-[11px] uppercase tracking-wider text-muted">Submission</p>
      <div className="mt-2 flex flex-col gap-1">
        {claimsRuns.map((run) => (
          <button
            key={run.id}
            type="button"
            aria-pressed={studio.state.claimsRunId === run.id}
            onClick={() => studio.setClaimsRun(run.id)}
            className={`border px-2 py-2 text-left text-sm ${
              studio.state.claimsRunId === run.id ? "border-ink bg-ink text-paper" : "border-line"
            }`}
          >
            {run.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function Choice({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: [string, string][];
  onChange: (value: string) => void;
}) {
  return (
    <fieldset>
      <legend className="font-mono text-[11px] uppercase tracking-wider text-muted">{label}</legend>
      <div className="mt-1 flex flex-wrap gap-1">
        {options.map(([id, text]) => (
          <button
            key={id}
            type="button"
            aria-pressed={value === id}
            onClick={() => onChange(id)}
            className={`border px-2 py-1 text-xs ${value === id ? "border-ink bg-ink text-paper" : "border-line bg-stone"}`}
          >
            {text}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
