import { modelSubmission } from "./grade";
import type { FindingStatus, FraudChoices, Judgment, StepVerdict, StudioState } from "./types";

const FRAUD_KEYS: (keyof FraudChoices)[] = [
  "split",
  "scaler",
  "merchantRate",
  "seed",
  "reward",
  "targetNet",
];

export function initialState(): StudioState {
  return {
    judgments: {},
    steps: {},
    findings: {},
    notes: {},
    fraud: { ...modelSubmission },
    claimsRunId: "CLM-1844",
  };
}

export function hydrate(raw: unknown): StudioState {
  const base = initialState();
  if (!raw || typeof raw !== "object") return base;
  const record = raw as Partial<StudioState>;
  return {
    judgments: stringMap(record.judgments, isJudgment),
    steps: stringMap(record.steps, isStepVerdict),
    findings: stringMap(record.findings, isFindingStatus),
    notes: stringMap(record.notes, (value): value is string => typeof value === "string"),
    fraud: hydrateFraud(record.fraud, base.fraud),
    claimsRunId: typeof record.claimsRunId === "string" ? record.claimsRunId : base.claimsRunId,
  };
}

function hydrateFraud(raw: unknown, fallback: FraudChoices): FraudChoices {
  if (!raw || typeof raw !== "object") return fallback;
  const record = raw as Partial<FraudChoices>;
  const next = { ...fallback };
  for (const key of FRAUD_KEYS) {
    const value = record[key];
    if (typeof value === "boolean" || typeof value === "string") {
      (next as Record<string, string | boolean>)[key] = value;
    }
  }
  if (next.split !== "temporal" && next.split !== "random") next.split = fallback.split;
  if (next.scaler !== "train" && next.scaler !== "all") next.scaler = fallback.scaler;
  if (
    next.merchantRate !== "train-labels" &&
    next.merchantRate !== "all-labels" &&
    next.merchantRate !== "none"
  ) {
    next.merchantRate = fallback.merchantRate;
  }
  if (next.seed !== "fixed" && next.seed !== "unset") next.seed = fallback.seed;
  if (next.reward !== "clipped" && next.reward !== "raw") next.reward = fallback.reward;
  if (typeof next.targetNet !== "boolean") next.targetNet = fallback.targetNet;
  return next;
}

function stringMap<T extends string>(
  raw: unknown,
  accept: (value: unknown) => value is T,
): Record<string, T> {
  if (!raw || typeof raw !== "object") return {};
  const out: Record<string, T> = {};
  for (const [key, value] of Object.entries(raw)) {
    if (accept(value)) out[key] = value;
  }
  return out;
}

function isJudgment(value: unknown): value is Judgment {
  return value === "met" || value === "partial" || value === "missed";
}

function isStepVerdict(value: unknown): value is StepVerdict {
  return value === "pass" || value === "fail" || value === "warn";
}

function isFindingStatus(value: unknown): value is FindingStatus {
  return value === "pending" || value === "confirmed" || value === "overridden";
}

export function judgmentKey(outputId: string, criterionId: string): string {
  return `${outputId}:${criterionId}`;
}

export function stepKey(traceId: string, stepId: string): string {
  return `${traceId}:${stepId}`;
}
