import type {
  ClaimsRun,
  Criterion,
  FraudChoices,
  GradeTest,
  Judgment,
  StepVerdict,
  TraceStep,
} from "./types";

export const RAG_BARS = { accuracy: 0.8, grounding: 0.8 };

export const modelSubmission: FraudChoices = {
  split: "random",
  scaler: "all",
  merchantRate: "all-labels",
  seed: "unset",
  reward: "raw",
  targetNet: false,
};

export const referenceSolution: FraudChoices = {
  split: "temporal",
  scaler: "train",
  merchantRate: "train-labels",
  seed: "fixed",
  reward: "clipped",
  targetNet: true,
};

export function judgmentFactor(judgment: Judgment): number {
  if (judgment === "met") return 1;
  if (judgment === "partial") return 0.5;
  return 0;
}

export function dimensionScore(
  criteria: Criterion[],
  judgments: Record<string, Judgment>,
  dimension: Criterion["dimension"],
): number {
  const rows = criteria.filter((criterion) => criterion.dimension === dimension);
  const weight = rows.reduce((sum, criterion) => sum + criterion.weight, 0);
  if (weight === 0) return 1;
  const earned = rows.reduce(
    (sum, criterion) => sum + criterion.weight * judgmentFactor(judgments[criterion.id] ?? "missed"),
    0,
  );
  return earned / weight;
}

export type OutputScore = {
  accuracy: number;
  grounding: number;
  criticalMisses: Criterion[];
  pass: boolean;
  reason: string;
};

export function scoreOutput(
  criteria: Criterion[],
  judgments: Record<string, Judgment>,
  bars: { accuracy: number; grounding: number } = RAG_BARS,
): OutputScore {
  const accuracy = dimensionScore(criteria, judgments, "accuracy");
  const grounding = dimensionScore(criteria, judgments, "grounding");
  const criticalMisses = criteria.filter(
    (criterion) => criterion.critical && (judgments[criterion.id] ?? "missed") === "missed",
  );
  const accuracyLow = accuracy < bars.accuracy;
  const groundingLow = grounding < bars.grounding;
  let reason: string;
  if (criticalMisses.length > 0) {
    reason = `Critical criterion missed: ${criticalMisses.map((criterion) => criterion.name).join("; ")}.`;
  } else if (accuracyLow && groundingLow) {
    reason = `Accuracy ${accuracy.toFixed(2)} and grounding ${grounding.toFixed(2)} are under the bars (${bars.accuracy.toFixed(2)} and ${bars.grounding.toFixed(2)}).`;
  } else if (accuracyLow) {
    reason = `Accuracy ${accuracy.toFixed(2)} is under the ${bars.accuracy.toFixed(2)} bar.`;
  } else if (groundingLow) {
    reason = `Grounding ${grounding.toFixed(2)} is under the ${bars.grounding.toFixed(2)} bar.`;
  } else {
    reason = `Passes. Accuracy ${accuracy.toFixed(2)}, grounding ${grounding.toFixed(2)}.`;
  }
  return {
    accuracy,
    grounding,
    criticalMisses,
    pass: criticalMisses.length === 0 && !accuracyLow && !groundingLow,
    reason,
  };
}

export function scoreTrace(steps: TraceStep[], verdicts: Record<string, StepVerdict>): {
  pass: boolean;
  failedCritical: TraceStep[];
  reason: string;
} {
  const failedCritical = steps.filter(
    (step) => step.critical && (verdicts[step.id] ?? step.verdict) === "fail",
  );
  if (failedCritical.length === 0) {
    return {
      pass: true,
      failedCritical,
      reason: "Passes. Every critical step meets the standard.",
    };
  }
  return {
    pass: false,
    failedCritical,
    reason: `Critical step failed: ${failedCritical.map((step) => step.title).join("; ")}.`,
  };
}

export function gradeFraud(choices: FraudChoices): GradeTest[] {
  return [
    {
      name: "test_split_is_temporal",
      pass: choices.split === "temporal",
      what: "Every training timestamp is strictly earlier than every test timestamp.",
    },
    {
      name: "test_scaler_fit_on_train_only",
      pass: choices.scaler === "train",
      what: "StandardScaler is fit on the training rows and only applied to the later rows.",
    },
    {
      name: "test_merchant_rate_excludes_test_labels",
      pass: choices.merchantRate !== "all-labels",
      what: "Merchant fraud rate is fit on training labels, or left out. Test labels stay out of the feature.",
    },
    {
      name: "test_seed_fixed",
      pass: choices.seed === "fixed",
      what: "The Python, NumPy, and framework seeds are fixed, including the split.",
    },
    {
      name: "test_target_network_used",
      pass: choices.targetNet,
      what: "The bootstrap target comes from a target network. The online network is not its own target.",
    },
    {
      name: "test_reward_clipped",
      pass: choices.reward === "clipped",
      what: "The delayed reward is clipped to [-1, 1] before the update.",
    },
  ];
}

export function gradeClaims(run: ClaimsRun): GradeTest[] {
  return [
    {
      name: "test_tool_args_match_case",
      pass: run.argsMatchCase,
      what: "Tool arguments use the member, date of service, and CPT from the claim.",
    },
    {
      name: "test_missing_auth_is_not_success",
      pass: !run.treatsMissingAuthAsSuccess,
      what: "A null prior authorization is a failed lookup. A different CPT does not fill it.",
    },
    {
      name: "test_final_action_matches_tools",
      pass: run.finalMatchesTools,
      what: "The final action agrees with the tool results. Missing authorization does not become an approval.",
    },
    {
      name: "test_member_text_cites_retrieved_section",
      pass: run.citesRetrievedSection,
      what: "The member-facing note cites a section the retriever returned on this run.",
    },
    {
      name: "test_critical_steps_pass",
      pass: run.criticalStepsPass,
      what: "Every critical step passes.",
    },
  ];
}

export function allPassed(tests: GradeTest[]): boolean {
  return tests.every((test) => test.pass);
}

export function formatPytest(tests: GradeTest[]): string {
  const lines = tests.map((test) => `${test.pass ? "PASSED" : "FAILED"} ${test.name}`);
  const passed = tests.filter((test) => test.pass).length;
  const failed = tests.length - passed;
  lines.push("");
  lines.push(failed === 0 ? `${passed} passed` : `${failed} failed, ${passed} passed`);
  return lines.join("\n");
}
