export type Judgment = "met" | "partial" | "missed";
export type StepVerdict = "pass" | "fail" | "warn";
export type FindingKind =
  | "leakage"
  | "validation"
  | "stability"
  | "reproducibility"
  | "performance";
export type FindingStatus = "pending" | "confirmed" | "overridden";
export type Dimension = "accuracy" | "grounding";

export type Segment = {
  text: string;
  mark?: "bad" | "cite";
};

export type Criterion = {
  id: string;
  name: string;
  dimension: Dimension;
  weight: number;
  critical: boolean;
  standard: string;
};

export type Task = {
  id: string;
  suiteId: string;
  title: string;
  instruction: string;
  reference: string;
  criteria: Criterion[];
  sourceIds: string[];
  traceId?: string;
};

export type Output = {
  id: string;
  taskId: string;
  candidate: string;
  segments: Segment[];
  citations: string[];
  judgments: Record<string, { judgment: Judgment; evidence: string }>;
};

export type SourceDoc = {
  id: string;
  title: string;
  body: string;
};

export type TraceStep = {
  id: string;
  title: string;
  critical: boolean;
  verdict: StepVerdict;
  tool: string;
  request: string;
  result: string;
  expected: string;
  observation: string;
};

export type Trace = {
  id: string;
  taskId: string;
  title: string;
  member: string;
  summary: string;
  steps: TraceStep[];
};

export type ReviewFile = {
  id: string;
  name: string;
  language: "python" | "text";
  role: string;
  source: string;
};

export type Finding = {
  id: string;
  fileId: string;
  kind: FindingKind;
  severity: "blocker" | "note";
  title: string;
  lines: [number, number];
  anchor: string;
  detail: string;
  standard: string;
};

export type FraudChoices = {
  split: "temporal" | "random";
  scaler: "train" | "all";
  merchantRate: "train-labels" | "all-labels" | "none";
  seed: "fixed" | "unset";
  reward: "clipped" | "raw";
  targetNet: boolean;
};

export type ClaimsRun = {
  id: string;
  label: string;
  argsMatchCase: boolean;
  treatsMissingAuthAsSuccess: boolean;
  finalMatchesTools: boolean;
  citesRetrievedSection: boolean;
  criticalStepsPass: boolean;
};

export type GradeTest = {
  name: string;
  pass: boolean;
  what: string;
};

export type StandardDoc = {
  id: string;
  title: string;
  appliesTo: string;
  clauses: string[];
  rule: string;
};

export type Paper = {
  id: string;
  eyebrow: string;
  title: string;
  body: string[];
  href: string;
  hrefLabel: string;
};

export type StudioState = {
  judgments: Record<string, Judgment>;
  steps: Record<string, StepVerdict>;
  findings: Record<string, FindingStatus>;
  notes: Record<string, string>;
  fraud: FraudChoices;
  claimsRunId: string;
};
