import assert from "node:assert/strict";
import { test } from "node:test";
import { findings, files, outputs, tasks, traces } from "../src/data.ts";
import {
  allPassed,
  gradeClaims,
  gradeFraud,
  modelSubmission,
  referenceSolution,
  scoreOutput,
  scoreTrace,
} from "../src/grade.ts";
import { parseRoute } from "../src/router.ts";
import { claimsTests, fileFails, outputResult, queue } from "../src/selectors.ts";
import { hydrate, initialState } from "../src/state.ts";
import { claimsRuns } from "../src/data.ts";

test("reference fraud submission is green and the model submission is not", () => {
  const reference = gradeFraud(referenceSolution);
  const model = gradeFraud(modelSubmission);
  assert.equal(allPassed(reference), true);
  assert.equal(allPassed(model), false);
  assert.ok(model.filter((item) => !item.pass).length >= 5);
});

test("omitting the merchant rate still passes that leakage test", () => {
  const tests = gradeFraud({ ...modelSubmission, merchantRate: "none" });
  const merchant = tests.find((item) => item.name === "test_merchant_rate_excludes_test_labels");
  assert.equal(merchant?.pass, true);
});

test("a critical miss fails even when the other marks are met", () => {
  const task = tasks.find((item) => item.id === "urgent-oon");
  assert.ok(task);
  const judgments = Object.fromEntries(task.criteria.map((criterion) => [criterion.id, "met" as const]));
  judgments["oon-cost"] = "missed";
  const result = scoreOutput(task.criteria, judgments);
  assert.equal(result.pass, false);
  assert.match(result.reason, /Out-of-network cost/);
});

test("partial credit on a critical criterion does not by itself fail a run that clears the bars", () => {
  const task = tasks.find((item) => item.id === "urgent-oon");
  assert.ok(task);
  const judgments = Object.fromEntries(task.criteria.map((criterion) => [criterion.id, "met" as const]));
  judgments["urgent-vs-emergency"] = "partial";
  const result = scoreOutput(task.criteria, judgments);
  assert.equal(result.criticalMisses.length, 0);
  assert.equal(result.pass, true);
});

test("fixture outputs land on the expected side of the standard", () => {
  const state = initialState();
  const expectPass = new Set(["urgent-revised", "mri-revised", "age-revised"]);
  for (const output of outputs) {
    const result = outputResult(output, state);
    assert.equal(result.pass, expectPass.has(output.id), `${output.id} ${result.reason}`);
  }
  const small = outputResult(outputs.find((output) => output.id === "urgent-small")!, state);
  assert.match(small.reason, /Accuracy 0\.67/);
});

test("a failed critical step fails the trace and a warning on a supporting step does not", () => {
  const failing = traces.find((trace) => trace.id === "CLM-1844");
  const passing = traces.find((trace) => trace.id === "CLM-1902");
  assert.ok(failing && passing);
  assert.equal(scoreTrace(failing.steps, {}).pass, false);
  assert.equal(scoreTrace(passing.steps, {}).pass, true);
  assert.equal(passing.steps.some((step) => step.verdict === "warn"), true);
});

test("claims grader follows the two fixture runs", () => {
  const bad = claimsRuns.find((run) => run.id === "CLM-1844");
  const good = claimsRuns.find((run) => run.id === "CLM-1902");
  assert.ok(bad && good);
  assert.equal(allPassed(gradeClaims(bad)), false);
  assert.equal(allPassed(gradeClaims(good)), true);
});

test("finding anchors sit on the cited lines", () => {
  for (const finding of findings) {
    const file = files.find((item) => item.id === finding.fileId);
    assert.ok(file, finding.id);
    const lines = file.source.split("\n");
    assert.ok(finding.lines[0] >= 1 && finding.lines[1] <= lines.length, finding.id);
    const slice = lines.slice(finding.lines[0] - 1, finding.lines[1]).join("\n");
    assert.match(slice, new RegExp(finding.anchor), finding.id);
  }
});

test("every scored output has a judgment for every criterion", () => {
  for (const output of outputs) {
    const task = tasks.find((item) => item.id === output.taskId);
    assert.ok(task);
    for (const criterion of task.criteria) {
      assert.ok(output.judgments[criterion.id], `${output.id} ${criterion.id}`);
    }
  }
});

test("the default queue holds the known failures and the reference answer stays out", () => {
  const items = queue(initialState());
  const hrefs = items.map((item) => item.href);
  assert.ok(hrefs.includes("#/score/urgent-draft"));
  assert.ok(hrefs.includes("#/traces/CLM-1844"));
  assert.ok(hrefs.includes("#/review/train"));
  assert.ok(hrefs.includes("#/benchmarks/fraud-time-split"));
  assert.ok(hrefs.includes("#/benchmarks/claims-trace"));
  assert.equal(hrefs.includes("#/score/urgent-revised"), false);
});

test("overriding every blocker lets the training file pass", () => {
  const state = initialState();
  for (const finding of findings.filter((item) => item.fileId === "train")) {
    state.findings[finding.id] = "overridden";
  }
  const file = files.find((item) => item.id === "train");
  assert.ok(file);
  assert.equal(fileFails(file, state), false);
  assert.equal(
    queue(state).some((item) => item.href === "#/review/train"),
    false,
  );
});

test("loading the reference fraud choices takes that benchmark off the queue", () => {
  const state = initialState();
  state.fraud = { ...referenceSolution };
  assert.equal(
    queue(state).some((item) => item.href === "#/benchmarks/fraud-time-split"),
    false,
  );
});

test("the claims benchmark follows the selected run", () => {
  const failing = claimsTests(initialState());
  assert.equal(allPassed(failing.tests), false);
  const state = initialState();
  state.claimsRunId = "CLM-1902";
  assert.equal(allPassed(claimsTests(state).tests), true);
});

test("hydrate drops garbage and keeps a valid fraud choice", () => {
  const state = hydrate({
    judgments: { "urgent-draft:oon-cost": "met", bad: 4 },
    fraud: { split: "temporal", scaler: "sideways", targetNet: "yes" },
    claimsRunId: "CLM-1902",
  });
  assert.equal(state.judgments["urgent-draft:oon-cost"], "met");
  assert.equal(state.judgments.bad, undefined);
  assert.equal(state.fraud.split, "temporal");
  assert.equal(state.fraud.scaler, "all");
  assert.equal(state.fraud.targetNet, false);
  assert.equal(state.claimsRunId, "CLM-1902");
});

test("routes ignore a step query and fall back when unknown", () => {
  assert.deepEqual(parseRoute("#/traces/CLM-1844?step=auth"), {
    name: "traces",
    id: "CLM-1844",
    title: "Traces",
  });
  assert.equal(parseRoute("#/nope").name, "studio");
  assert.equal(parseRoute("").name, "studio");
});
