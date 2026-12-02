import {
  claimsRuns,
  findings,
  files,
  kindLabel,
  outputs,
  standards,
  tasks,
  traces,
} from "./data";
import { allPassed, gradeClaims, gradeFraud, scoreOutput, scoreTrace } from "./grade";
import { judgmentKey, stepKey } from "./state";
import type { Finding, Judgment, Output, ReviewFile, StudioState, Task, Trace, TraceStep } from "./types";

export type QueueItem = {
  href: string;
  kicker: string;
  title: string;
  reason: string;
};

export function taskById(id: string): Task | undefined {
  return tasks.find((task) => task.id === id);
}

export function outputById(id: string): Output | undefined {
  return outputs.find((output) => output.id === id);
}

export function traceById(id: string): Trace | undefined {
  return traces.find((trace) => trace.id === id);
}

export function fileById(id: string): ReviewFile | undefined {
  return files.find((file) => file.id === id);
}

export function judgmentsFor(output: Output, state: StudioState): Record<string, Judgment> {
  const task = taskById(output.taskId);
  const judgments: Record<string, Judgment> = {};
  for (const criterion of task?.criteria ?? []) {
    judgments[criterion.id] =
      state.judgments[judgmentKey(output.id, criterion.id)] ??
      output.judgments[criterion.id]?.judgment ??
      "missed";
  }
  return judgments;
}

export function outputResult(output: Output, state: StudioState) {
  const task = taskById(output.taskId);
  return scoreOutput(task?.criteria ?? [], judgmentsFor(output, state));
}

export function stepVerdicts(trace: Trace, state: StudioState): Record<string, TraceStep["verdict"]> {
  const verdicts: Record<string, TraceStep["verdict"]> = {};
  for (const step of trace.steps) {
    verdicts[step.id] = state.steps[stepKey(trace.id, step.id)] ?? step.verdict;
  }
  return verdicts;
}

export function traceResult(trace: Trace, state: StudioState) {
  return scoreTrace(trace.steps, stepVerdicts(trace, state));
}

export function fileFindings(fileId: string): Finding[] {
  return findings.filter((finding) => finding.fileId === fileId);
}

export function findingBlocks(finding: Finding, state: StudioState): boolean {
  return finding.severity === "blocker" && state.findings[finding.id] !== "overridden";
}

export function fileFails(file: ReviewFile, state: StudioState): boolean {
  return fileFindings(file.id).some((finding) => findingBlocks(finding, state));
}

export function fraudTests(state: StudioState) {
  return gradeFraud(state.fraud);
}

export function claimsTests(state: StudioState) {
  const run = claimsRuns.find((item) => item.id === state.claimsRunId) ?? claimsRuns[0];
  return { run, tests: gradeClaims(run) };
}

export function queue(state: StudioState): QueueItem[] {
  const items: QueueItem[] = [];
  for (const output of outputs) {
    const result = outputResult(output, state);
    if (result.pass) continue;
    const task = taskById(output.taskId);
    items.push({
      href: `#/score/${output.id}`,
      kicker: result.criticalMisses.length ? "Grounding / accuracy" : "Below the bar",
      title: `${output.candidate} · ${task?.title ?? output.taskId}`,
      reason: result.reason,
    });
  }
  for (const trace of traces) {
    const result = traceResult(trace, state);
    if (result.pass) continue;
    items.push({
      href: `#/traces/${trace.id}`,
      kicker: "Trace",
      title: `${trace.id} · ${trace.title}`,
      reason: result.reason,
    });
  }
  for (const file of files) {
    const open = fileFindings(file.id).filter((finding) => findingBlocks(finding, state));
    if (open.length === 0) continue;
    items.push({
      href: `#/review/${file.id}`,
      kicker: kindLabel[open[0].kind],
      title: file.name,
      reason: open[0].title,
    });
  }
  const fraud = fraudTests(state);
  if (!allPassed(fraud)) {
    const failed = fraud.filter((test) => !test.pass);
    items.push({
      href: "#/benchmarks/fraud-time-split",
      kicker: "Pytest",
      title: "Fraud DQN, time-ordered",
      reason: `${failed.length} failed, ${fraud.length - failed.length} passed.`,
    });
  }
  const claims = claimsTests(state);
  if (!allPassed(claims.tests)) {
    const failed = claims.tests.filter((test) => !test.pass);
    items.push({
      href: "#/benchmarks/claims-trace",
      kicker: "Pytest",
      title: `MRI claim trace · ${claims.run.id}`,
      reason: `${failed.length} failed, ${claims.tests.length - failed.length} passed.`,
    });
  }
  return items;
}

export function passing(state: StudioState): QueueItem[] {
  const items: QueueItem[] = [];
  for (const output of outputs) {
    const result = outputResult(output, state);
    if (!result.pass) continue;
    const task = taskById(output.taskId);
    items.push({
      href: `#/score/${output.id}`,
      kicker: "Answer",
      title: `${output.candidate} · ${task?.title ?? output.taskId}`,
      reason: result.reason,
    });
  }
  for (const trace of traces) {
    const result = traceResult(trace, state);
    if (!result.pass) continue;
    items.push({
      href: `#/traces/${trace.id}`,
      kicker: "Trace",
      title: `${trace.id} · ${trace.title}`,
      reason: result.reason,
    });
  }
  return items;
}

export function ragStats(state: StudioState) {
  const rows = outputs.map((output) => outputResult(output, state));
  const mean = (values: number[]) =>
    values.length === 0 ? 0 : values.reduce((sum, value) => sum + value, 0) / values.length;
  return {
    total: rows.length,
    failing: rows.filter((row) => !row.pass).length,
    accuracy: mean(rows.map((row) => row.accuracy)),
    grounding: mean(rows.map((row) => row.grounding)),
  };
}

export function scorecard(output: Output, state: StudioState): string {
  const task = taskById(output.taskId);
  const result = outputResult(output, state);
  const lines = [
    "CALIPER SCORECARD",
    `Task: ${task?.title ?? output.taskId}`,
    `Candidate: ${output.candidate}`,
    `Result: ${result.pass ? "PASS" : "FAIL"}`,
    `Accuracy: ${result.accuracy.toFixed(2)}`,
    `Grounding: ${result.grounding.toFixed(2)}`,
    `Reason: ${result.reason}`,
    "",
    "Criteria:",
  ];
  for (const criterion of task?.criteria ?? []) {
    const judgment = judgmentsFor(output, state)[criterion.id];
    lines.push(`- ${criterion.name} [${criterion.dimension}] ${judgment}`);
  }
  const note = state.notes[`out:${output.id}`];
  if (note) {
    lines.push("", `Note: ${note}`);
  }
  lines.push("", `Standard: ${standards[0].title}`);
  return lines.join("\n");
}

export function suiteName(suiteId: string): string {
  if (suiteId === "benefits") return "Benefits RAG";
  if (suiteId === "claims") return "Claims agent";
  return suiteId;
}
