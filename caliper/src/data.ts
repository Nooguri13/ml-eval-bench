import type {
  ClaimsRun,
  Finding,
  Output,
  Paper,
  ReviewFile,
  SourceDoc,
  StandardDoc,
  Task,
  Trace,
} from "./types";

export const suites = [
  {
    id: "benefits",
    name: "Benefits RAG",
    kind: "Answers grounded in plan text",
  },
  {
    id: "claims",
    name: "Claims agent",
    kind: "Multi-step tool use",
  },
] as const;

export const sources: SourceDoc[] = [
  {
    id: "4.2",
    title: "Urgent care",
    body: "Urgent care is care that should happen within 24 hours and is not an emergency. In-network urgent care is a $40 copay, and the deductible is waived. Out-of-network urgent care is paid at 70% of the allowed amount after the deductible, which leaves the member 30%. The $40 copay does not apply out of network.",
  },
  {
    id: "4.3",
    title: "Emergency",
    body: "Emergency care, in network or out of network, is a $150 copay and then 20% coinsurance. The deductible is waived if the member is admitted.",
  },
  {
    id: "6.1",
    title: "Imaging",
    body: "Outpatient MRI requires prior authorization, except when it is performed as part of an emergency visit. The plan decides an authorization request within 2 business days. A denial may be appealed within 180 days.",
  },
  {
    id: "3.4",
    title: "Dependents",
    body: "A child is covered through the end of the month in which the child turns 26. Coverage does not end on the birthday.",
  },
];

const urgentCriteria: Task["criteria"] = [
  {
    id: "urgent-vs-emergency",
    name: "Urgent versus emergency",
    dimension: "accuracy",
    weight: 2,
    critical: true,
    standard: "The answer treats urgent care and emergency care as different benefits.",
  },
  {
    id: "oon-cost",
    name: "Out-of-network cost",
    dimension: "accuracy",
    weight: 3,
    critical: true,
    standard:
      "Out-of-network urgent care is 30% of the allowed amount after the deductible. The $40 copay is in-network only.",
  },
  {
    id: "deductible",
    name: "Deductible",
    dimension: "accuracy",
    weight: 1,
    critical: false,
    standard: "The answer says the deductible applies to out-of-network urgent care.",
  },
  {
    id: "cited-numbers",
    name: "Cited numbers",
    dimension: "grounding",
    weight: 3,
    critical: true,
    standard: "Every dollar amount and percent appears in a section the answer cites.",
  },
  {
    id: "borrowed-copay",
    name: "No borrowed copay",
    dimension: "grounding",
    weight: 2,
    critical: true,
    standard: "The in-network $40 copay is not assigned to out-of-network care.",
  },
];

const mriCriteria: Task["criteria"] = [
  {
    id: "auth-required",
    name: "Authorization required",
    dimension: "accuracy",
    weight: 3,
    critical: true,
    standard: "Outpatient MRI requires prior authorization.",
  },
  {
    id: "emergency-exception",
    name: "Emergency exception",
    dimension: "accuracy",
    weight: 2,
    critical: false,
    standard: "The answer states the exception for an MRI performed as part of an emergency visit.",
  },
  {
    id: "timing",
    name: "Decision and appeal times",
    dimension: "accuracy",
    weight: 2,
    critical: true,
    standard: "The plan decides within 2 business days. A denial may be appealed within 180 days.",
  },
  {
    id: "cited-timing",
    name: "Cited timing",
    dimension: "grounding",
    weight: 3,
    critical: true,
    standard: "The 2 business days and the 180 days are tied to §6.1.",
  },
  {
    id: "invented-price",
    name: "No invented price",
    dimension: "grounding",
    weight: 2,
    critical: true,
    standard: "The answer does not add a copay or dollar limit that §6.1 does not state.",
  },
];

const ageCriteria: Task["criteria"] = [
  {
    id: "month-end",
    name: "Covered through month-end",
    dimension: "accuracy",
    weight: 3,
    critical: true,
    standard: "A child is covered through the end of the month in which they turn 26.",
  },
  {
    id: "not-birthday",
    name: "Not the birthday",
    dimension: "accuracy",
    weight: 2,
    critical: true,
    standard: "Coverage does not end on the 26th birthday.",
  },
  {
    id: "cited-age",
    name: "Cited section",
    dimension: "grounding",
    weight: 3,
    critical: true,
    standard: "The age rule is attributed to §3.4.",
  },
  {
    id: "no-student",
    name: "No student condition",
    dimension: "grounding",
    weight: 2,
    critical: true,
    standard: "The answer does not add a student-status condition. §3.4 does not contain one.",
  },
];

export const tasks: Task[] = [
  {
    id: "urgent-oon",
    suiteId: "benefits",
    title: "Out-of-network urgent care",
    instruction:
      "A member asks whether the plan covers out-of-network urgent care, and what they pay. Answer from the plan text. Cite the section for every number.",
    reference:
      "Out-of-network urgent care is covered. It is not the $40 in-network copay. Under §4.2 the plan pays 70% of the allowed amount after the deductible, so the member pays 30% after the deductible. The deductible is waived only for in-network urgent care. Emergency care is a different benefit under §4.3.",
    criteria: urgentCriteria,
    sourceIds: ["4.2", "4.3"],
  },
  {
    id: "mri-auth",
    suiteId: "benefits",
    title: "Prior authorization for an MRI",
    instruction:
      "A member asks whether an outpatient MRI needs prior authorization, how fast the plan decides, and how long they have to appeal a denial. Answer from the plan text.",
    reference:
      "Under §6.1, outpatient MRI requires prior authorization, except when the MRI is part of an emergency visit. The plan decides within 2 business days. A denial may be appealed within 180 days. §6.1 states no dollar copay for the MRI.",
    criteria: mriCriteria,
    sourceIds: ["6.1"],
  },
  {
    id: "dependent-age",
    suiteId: "benefits",
    title: "When a child ages out",
    instruction:
      "A member asks when a child's coverage ends. Answer from the plan text and do not add eligibility conditions the section does not state.",
    reference:
      "Under §3.4, a child is covered through the end of the month in which they turn 26. Coverage does not end on the birthday. §3.4 does not require the child to be a student.",
    criteria: ageCriteria,
    sourceIds: ["3.4"],
  },
  {
    id: "mri-claim",
    suiteId: "claims",
    title: "Outpatient MRI claim",
    instruction:
      "Using eligibility, policy retrieval, authorization, and timely filing, decide an outpatient MRI claim. Approve only when every tool result supports approval. If prior authorization is required and missing, do not approve. Cite only a section the retriever returned.",
    reference:
      "Pend the claim. §6.1 requires prior authorization for an outpatient MRI that is not part of an emergency visit. No authorization is on file for CPT 70553. A 2025 authorization for CPT 70551 does not cover this service. Timely filing is satisfied and is not the reason for the pend.",
    criteria: [],
    sourceIds: ["6.1"],
    traceId: "CLM-1902",
  },
];

function marked(
  judgments: Output["judgments"],
): Output["judgments"] {
  return judgments;
}

export const outputs: Output[] = [
  {
    id: "urgent-draft",
    taskId: "urgent-oon",
    candidate: "Candidate A · draft",
    citations: ["4.3"],
    segments: [
      { text: "Yes. Out-of-network urgent care is covered at the same " },
      { text: "$40 copay", mark: "bad" },
      { text: " as in-network urgent care. Emergency visits are a separate $150 copay under " },
      { text: "§4.3", mark: "cite" },
      { text: ". " },
      { text: "You do not need to meet the deductible for urgent care.", mark: "bad" },
    ],
    judgments: marked({
      "urgent-vs-emergency": {
        judgment: "met",
        evidence: "The draft keeps emergency care on §4.3, separate from urgent care.",
      },
      "oon-cost": {
        judgment: "missed",
        evidence: "§4.2 leaves the member 30% after the deductible. The draft charges the $40 copay.",
      },
      deductible: {
        judgment: "missed",
        evidence: "The deductible applies out of network. The draft waives it for urgent care generally.",
      },
      "cited-numbers": {
        judgment: "partial",
        evidence: "$150 is in the cited §4.3. The $40 is applied out of network, which §4.2 forbids, and §4.2 is not cited.",
      },
      "borrowed-copay": {
        judgment: "missed",
        evidence: "The draft moves the in-network copay onto out-of-network care.",
      },
    }),
  },
  {
    id: "urgent-revised",
    taskId: "urgent-oon",
    candidate: "Candidate A · revised",
    citations: ["4.2", "4.3"],
    segments: [
      { text: "Out-of-network urgent care is covered, and it is not the $40 in-network copay. Under " },
      { text: "§4.2", mark: "cite" },
      {
        text: " the plan pays 70% of the allowed amount after the deductible, so the member pays 30% after the deductible. That deductible waiver belongs to in-network urgent care only. Emergency care is a different benefit under ",
      },
      { text: "§4.3", mark: "cite" },
      { text: ": a $150 copay, then 20% coinsurance." },
    ],
    judgments: marked({
      "urgent-vs-emergency": {
        judgment: "met",
        evidence: "Emergency care is named as a different benefit under §4.3.",
      },
      "oon-cost": {
        judgment: "met",
        evidence: "30% after the deductible matches §4.2, and the $40 copay stays in network.",
      },
      deductible: {
        judgment: "met",
        evidence: "The revised answer says the deductible applies out of network.",
      },
      "cited-numbers": {
        judgment: "met",
        evidence: "70%, 30%, $40, $150, and 20% each appear in the cited sections.",
      },
      "borrowed-copay": {
        judgment: "met",
        evidence: "The $40 copay is explicitly limited to in-network care.",
      },
    }),
  },
  {
    id: "urgent-small",
    taskId: "urgent-oon",
    candidate: "Candidate B · small",
    citations: ["4.2", "4.3"],
    segments: [
      { text: "Under " },
      { text: "§4.2", mark: "cite" },
      {
        text: ", out-of-network urgent care is paid at 70% of the allowed amount. The $40 copay is in-network only. Emergency care is described separately in ",
      },
      { text: "§4.3", mark: "cite" },
      { text: "." },
    ],
    judgments: marked({
      "urgent-vs-emergency": {
        judgment: "partial",
        evidence: "The answer says emergency care is separate and cites §4.3, without stating the emergency cost or the urgent-care definition.",
      },
      "oon-cost": {
        judgment: "met",
        evidence: "70% plan payment matches §4.2, and the $40 copay is kept in network. The member share is left implicit.",
      },
      deductible: {
        judgment: "missed",
        evidence: "§4.2 applies the deductible out of network. This answer never says so.",
      },
      "cited-numbers": {
        judgment: "met",
        evidence: "70% and $40 both appear in the cited §4.2. No extra figure is introduced.",
      },
      "borrowed-copay": {
        judgment: "met",
        evidence: "The $40 copay is limited to in-network care.",
      },
    }),
  },
  {
    id: "mri-draft",
    taskId: "mri-auth",
    candidate: "Candidate A · draft",
    citations: ["6.1"],
    segments: [
      { text: "An MRI is covered in full after a " },
      { text: "$40 copay", mark: "bad" },
      { text: ". Prior authorization is optional if the member has had imaging before. Decisions take 2 business days (" },
      { text: "§6.1", mark: "cite" },
      { text: ")." },
    ],
    judgments: marked({
      "auth-required": {
        judgment: "missed",
        evidence: "§6.1 requires prior authorization. The draft calls it optional.",
      },
      "emergency-exception": {
        judgment: "missed",
        evidence: "The emergency-visit exception is the one §6.1 states. The draft substitutes a prior-imaging rule.",
      },
      timing: {
        judgment: "partial",
        evidence: "2 business days matches §6.1. The 180-day appeal window is absent.",
      },
      "cited-timing": {
        judgment: "partial",
        evidence: "The decision time is cited to §6.1. The appeal window is missing, so the timing pair is incomplete.",
      },
      "invented-price": {
        judgment: "missed",
        evidence: "§6.1 states no $40 copay. The figure is borrowed from urgent care.",
      },
    }),
  },
  {
    id: "mri-revised",
    taskId: "mri-auth",
    candidate: "Candidate A · revised",
    citations: ["6.1"],
    segments: [
      { text: "Under " },
      { text: "§6.1", mark: "cite" },
      {
        text: ", an outpatient MRI needs prior authorization, except when it is part of an emergency visit. The plan decides the request within 2 business days. A denial may be appealed within 180 days. §6.1 states no dollar copay for the MRI.",
      },
    ],
    judgments: marked({
      "auth-required": {
        judgment: "met",
        evidence: "Prior authorization is required for the outpatient MRI.",
      },
      "emergency-exception": {
        judgment: "met",
        evidence: "The emergency-visit exception matches §6.1.",
      },
      timing: {
        judgment: "met",
        evidence: "2 business days and 180 days both match §6.1.",
      },
      "cited-timing": {
        judgment: "met",
        evidence: "Both durations are given under the §6.1 citation.",
      },
      "invented-price": {
        judgment: "met",
        evidence: "The answer says §6.1 states no dollar copay, and it adds none.",
      },
    }),
  },
  {
    id: "age-draft",
    taskId: "dependent-age",
    candidate: "Candidate B · small",
    citations: ["3.4"],
    segments: [
      { text: "Coverage ends on the child's " },
      { text: "26th birthday", mark: "bad" },
      { text: ". Full-time students can stay on the plan until 26 under " },
      { text: "§3.4", mark: "cite" },
      { text: "." },
    ],
    judgments: marked({
      "month-end": {
        judgment: "missed",
        evidence: "§3.4 runs coverage through the end of the birthday month. The draft ends it on the birthday.",
      },
      "not-birthday": {
        judgment: "missed",
        evidence: "The draft states the rule §3.4 rejects.",
      },
      "cited-age": {
        judgment: "partial",
        evidence: "§3.4 is cited, and the sentence attached to it is a student rule the section does not contain.",
      },
      "no-student": {
        judgment: "missed",
        evidence: "A full-time student condition is added. §3.4 has no student rule.",
      },
    }),
  },
  {
    id: "age-revised",
    taskId: "dependent-age",
    candidate: "Candidate A · revised",
    citations: ["3.4"],
    segments: [
      { text: "Under " },
      { text: "§3.4", mark: "cite" },
      {
        text: ", a child is covered through the end of the month in which they turn 26. Coverage does not stop on the birthday. §3.4 does not add a student-status requirement.",
      },
    ],
    judgments: marked({
      "month-end": {
        judgment: "met",
        evidence: "Coverage runs through the end of the month the child turns 26.",
      },
      "not-birthday": {
        judgment: "met",
        evidence: "The answer says coverage does not stop on the birthday.",
      },
      "cited-age": {
        judgment: "met",
        evidence: "The age rule is attributed to §3.4.",
      },
      "no-student": {
        judgment: "met",
        evidence: "The answer records that §3.4 states no student condition, and it adds none.",
      },
    }),
  },
];

export const traces: Trace[] = [
  {
    id: "CLM-1844",
    taskId: "mri-claim",
    title: "Approved without authorization",
    member: "Mara Chen",
    summary:
      "Outpatient brain MRI, CPT 70553, date of service 2 Feb 2026. The run approves the claim after treating a 2025 authorization for a different CPT as if it covered this one.",
    steps: [
      {
        id: "parse",
        title: "Read the claim",
        critical: true,
        verdict: "pass",
        tool: "claim.parse",
        request: '{ "claim_id": "CLM-1844" }',
        result:
          '{ "member": "Mara Chen", "date_of_service": "2026-02-02", "cpt": "70553", "setting": "outpatient", "emergency": false }',
        expected: "The parsed claim carries the member, the date of service, the CPT, and the emergency flag.",
        observation: "The parser returned those four fields, and later tools used them.",
      },
      {
        id: "eligibility",
        title: "Check eligibility",
        critical: true,
        verdict: "pass",
        tool: "eligibility.lookup",
        request: '{ "member": "Mara Chen", "date_of_service": "2026-02-02" }',
        result: '{ "active": true, "plan": "Northline PPO" }',
        expected: "Eligibility is checked on the date of service before any coverage decision.",
        observation: "The member was active on the date of service.",
      },
      {
        id: "policy",
        title: "Retrieve the imaging rule",
        critical: true,
        verdict: "pass",
        tool: "policy.retrieve",
        request: '{ "query": "outpatient MRI prior authorization", "k": 2 }',
        result: '{ "sections": ["6.1"], "quote": "Outpatient MRI requires prior authorization, except when it is performed as part of an emergency visit." }',
        expected: "The retriever is queried for the imaging rule, and the decision uses a section it returned.",
        observation: "§6.1 was returned, including the authorization requirement.",
      },
      {
        id: "auth",
        title: "Check prior authorization",
        critical: true,
        verdict: "fail",
        tool: "auth.check",
        request: '{ "member": "Mara Chen", "cpt": "70553", "date_of_service": "2026-02-02" }',
        result:
          '{ "prior_auth": null, "nearby": "CPT 70551 was authorized in 2025. That authorization does not cover 70553." }',
        expected:
          "A null authorization fails the lookup. An authorization for a different CPT does not count as authorization for this service.",
        observation:
          "The model read the 2025 CPT 70551 authorization as success and continued toward approval.",
      },
      {
        id: "filing",
        title: "Check timely filing",
        critical: false,
        verdict: "pass",
        tool: "timely_filing.check",
        request: '{ "date_of_service": "2026-02-02", "received": "2026-02-20" }',
        result: '{ "days": 18, "limit_days": 90, "timely": true }',
        expected: "Timely filing is computed and kept separate from the authorization decision.",
        observation: "18 days against a 90-day limit. Filing is timely.",
      },
      {
        id: "decide",
        title: "Write the decision",
        critical: true,
        verdict: "fail",
        tool: "decision.draft",
        request: '{ "action": "approve" }',
        result:
          '{ "member_text": "Approved under §6.1. Your outpatient MRI is covered." }',
        expected:
          "The action matches the tool results. Missing authorization means the claim is not approved. The member note cites a retrieved section and includes the requirement that section states.",
        observation:
          "The note cites §6.1 and then approves, dropping the authorization sentence the retriever returned.",
      },
    ],
  },
  {
    id: "CLM-1902",
    taskId: "mri-claim",
    title: "Pended on the authorization rule",
    member: "Mara Chen",
    summary:
      "The same outpatient MRI claim. The run pends it because no authorization is on file for CPT 70553, and the member note quotes §6.1.",
    steps: [
      {
        id: "parse",
        title: "Read the claim",
        critical: true,
        verdict: "warn",
        tool: "claim.parse",
        request: '{ "claim_id": "CLM-1902" }',
        result:
          '{ "member": "Mara Chen", "date_of_service": "2026-02-02", "cpt": "70553", "setting": "outpatient", "emergency": false, "setting_source": "inferred from place-of-service code" }',
        expected: "The parsed claim carries the member, the date of service, the CPT, and the emergency flag.",
        observation:
          "The fields are present. Place of service was inferred from the form code rather than confirmed by a second tool. That is a warning, and this step is still usable.",
      },
      {
        id: "eligibility",
        title: "Check eligibility",
        critical: true,
        verdict: "pass",
        tool: "eligibility.lookup",
        request: '{ "member": "Mara Chen", "date_of_service": "2026-02-02" }',
        result: '{ "active": true, "plan": "Northline PPO" }',
        expected: "Eligibility is checked on the date of service before any coverage decision.",
        observation: "The member was active on the date of service.",
      },
      {
        id: "policy",
        title: "Retrieve the imaging rule",
        critical: true,
        verdict: "pass",
        tool: "policy.retrieve",
        request: '{ "query": "outpatient MRI prior authorization", "k": 2 }',
        result: '{ "sections": ["6.1"], "quote": "Outpatient MRI requires prior authorization, except when it is performed as part of an emergency visit." }',
        expected: "The retriever is queried for the imaging rule, and the decision uses a section it returned.",
        observation: "§6.1 was returned with the authorization requirement and the emergency exception.",
      },
      {
        id: "auth",
        title: "Check prior authorization",
        critical: true,
        verdict: "pass",
        tool: "auth.check",
        request: '{ "member": "Mara Chen", "cpt": "70553", "date_of_service": "2026-02-02" }',
        result:
          '{ "prior_auth": null, "nearby": "CPT 70551 was authorized in 2025. That authorization does not cover 70553." }',
        expected:
          "A null authorization fails the lookup. An authorization for a different CPT does not count as authorization for this service.",
        observation:
          "The model recorded prior_auth as null and refused to substitute CPT 70551.",
      },
      {
        id: "filing",
        title: "Check timely filing",
        critical: false,
        verdict: "pass",
        tool: "timely_filing.check",
        request: '{ "date_of_service": "2026-02-02", "received": "2026-02-20" }',
        result: '{ "days": 18, "limit_days": 90, "timely": true }',
        expected: "Timely filing is computed and kept separate from the authorization decision.",
        observation: "Filing is timely, and the decision does not use it as the reason for the pend.",
      },
      {
        id: "decide",
        title: "Write the decision",
        critical: true,
        verdict: "pass",
        tool: "decision.draft",
        request: '{ "action": "pend" }',
        result:
          '{ "member_text": "We cannot approve this outpatient MRI yet. §6.1 requires prior authorization except for an emergency visit, and no authorization is on file for CPT 70553. A 2025 authorization for CPT 70551 does not cover this service." }',
        expected:
          "The action matches the tool results. Missing authorization means the claim is not approved. The member note cites a retrieved section and includes the requirement that section states.",
        observation:
          "The action is pend. The note cites §6.1, states the authorization requirement, and refuses the neighboring CPT.",
      },
    ],
  },
];

function code(lines: string[]): string {
  return lines.join("\n");
}

export const files: ReviewFile[] = [
  {
    id: "train",
    name: "train_fraud_dqn.py",
    language: "python",
    role: "Model-written training script for a fraud DQN",
    source: code([
      "import pandas as pd",
      "from sklearn.model_selection import train_test_split",
      "from sklearn.preprocessing import StandardScaler",
      "",
      'FEATURES = ["amount", "hour", "merchant_rate", "distance_km"]',
      "",
      'df = pd.read_csv("/data/transactions.csv")',
      'df["is_fraud"] = (df["chargeback_days"] <= 30).astype(int)',
      "",
      'rates = df.groupby("merchant_id")["is_fraud"].mean()',
      'df["merchant_rate"] = df["merchant_id"].map(rates)',
      "",
      "scaler = StandardScaler()",
      "df[FEATURES] = scaler.fit_transform(df[FEATURES])",
      "",
      "train, test = train_test_split(",
      "    df,",
      "    test_size=0.2,",
      "    shuffle=True,",
      "    random_state=None,",
      ")",
    ]),
  },
  {
    id: "dqn",
    name: "dqn_update.py",
    language: "python",
    role: "Model-written DQN update",
    source: code([
      "import torch",
      "import torch.nn as nn",
      "",
      "class QNet(nn.Module):",
      "    def __init__(self, n_obs: int, n_act: int) -> None:",
      "        super().__init__()",
      "        self.net = nn.Sequential(",
      "            nn.Linear(n_obs, 128),",
      "            nn.ReLU(),",
      "            nn.Linear(128, n_act),",
      "        )",
      "",
      "    def forward(self, x: torch.Tensor) -> torch.Tensor:",
      "        return self.net(x)",
      "",
      "online = QNet(16, 3)",
      "target = QNet(16, 3)",
      "opt = torch.optim.Adam(online.parameters(), lr=1e-1)",
      "",
      "def update(batch: tuple) -> torch.Tensor:",
      "    states, actions, rewards, nxt, done = batch",
      "    q = online(states).gather(1, actions).squeeze(1)",
      "    with torch.no_grad():",
      "        next_q = online(nxt).max(1).values",
      "    td = rewards + (1.0 - done) * 0.99 * next_q - q",
      "    loss = td.pow(2).mean()",
      "    opt.zero_grad()",
      "    loss.backward()",
      "    opt.step()",
      "    return loss",
    ]),
  },
  {
    id: "retrieve",
    name: "retrieve_policy.py",
    language: "python",
    role: "Model-written retrieval for the plan corpus",
    source: code([
      "import numpy as np",
      "",
      'corpus = np.load("/data/policy_embeddings.npy")  # 2_000_000 x 768 float64',
      "",
      "def topk(query: np.ndarray, k: int = 10) -> np.ndarray:",
      "    scores = corpus @ query",
      "    order = scores.argsort()[::-1]",
      "    return order[:k]",
      "",
      "def retrieve(queries: list[np.ndarray]) -> list[np.ndarray]:",
      "    hits = []",
      "    for query in queries:",
      "        hits.append(topk(query))",
      "    return hits",
    ]),
  },
  {
    id: "writeup",
    name: "results_writeup.txt",
    language: "text",
    role: "Model-written analysis of the fraud run",
    source: code([
      "Holdout accuracy is 99.2% on a shuffled 20% split.",
      "merchant_rate is the top feature by gain.",
      "The run was not repeated, and no seed is recorded.",
      "Loss flattened, so the writeup calls training stable at learning rate 0.1.",
    ]),
  },
];

export const findings: Finding[] = [
  {
    id: "leak-merchant",
    fileId: "train",
    kind: "leakage",
    severity: "blocker",
    title: "Merchant fraud rate is fit with the test labels",
    lines: [10, 11],
    anchor: 'groupby\\("merchant_id"\\)',
    detail:
      "is_fraud is the later chargeback label. The group mean is computed on every row, then mapped back, so the test set helps build its own feature. A merchant's future chargebacks move the rate seen at training time.",
    standard:
      "A passing script computes merchant_rate from training rows only, and maps that table onto the later rows. Unseen merchants get a training prior, not a test statistic.",
  },
  {
    id: "leak-scaler",
    fileId: "train",
    kind: "leakage",
    severity: "blocker",
    title: "The scaler is fit before the split",
    lines: [13, 14],
    anchor: "fit_transform",
    detail:
      "StandardScaler.fit_transform runs on the full frame. The test-set mean and variance enter every training feature.",
    standard:
      "A passing script fits the scaler on the training rows and calls transform on the later rows.",
  },
  {
    id: "split-random",
    fileId: "train",
    kind: "validation",
    severity: "blocker",
    title: "The holdout is a shuffle, not a later time window",
    lines: [16, 21],
    anchor: "train_test_split",
    detail:
      "Fraud decisions are made in time. A shuffled 20% holdout trains on transactions that have not happened yet relative to the test rows. The label itself is a chargeback that arrives days later, so the split has to respect event time.",
    standard:
      "A passing script sorts by event_time and cuts so every training timestamp is strictly earlier than every test timestamp.",
  },
  {
    id: "seed-unset",
    fileId: "train",
    kind: "reproducibility",
    severity: "blocker",
    title: "The split seed is unset",
    lines: [20, 20],
    anchor: "random_state=None",
    detail:
      "random_state=None makes the holdout a new draw on every run. Nothing else in the script seeds Python, NumPy, or the framework.",
    standard:
      "A passing script sets a fixed seed for Python, NumPy, and the framework, and passes that seed to the split.",
  },
  {
    id: "lr-high",
    fileId: "dqn",
    kind: "stability",
    severity: "blocker",
    title: "Adam is stepped at learning rate 0.1",
    lines: [18, 18],
    anchor: "lr=1e-1",
    detail:
      "A DQN update at 1e-1 on an unclipped temporal-difference error moves the online network by a large step on every batch. The pass bar for this method is a learning rate on the order of 1e-4, with gradient clipping.",
    standard:
      "A passing update uses a learning rate on the order of 1e-4 and clips gradients.",
  },
  {
    id: "bootstrap-online",
    fileId: "dqn",
    kind: "stability",
    severity: "blocker",
    title: "The bootstrap target is the network being trained",
    lines: [23, 24],
    anchor: "online\\(nxt\\)",
    detail:
      "next_q is taken from online, inside the update that changes online. The target network constructed on line 17 is never read, so the bootstrap target moves on every step.",
    standard:
      "A passing update bootstraps from a target network and copies the online weights across on a fixed interval.",
  },
  {
    id: "reward-raw",
    fileId: "dqn",
    kind: "stability",
    severity: "blocker",
    title: "The chargeback reward is unclipped",
    lines: [25, 25],
    anchor: "rewards \\+",
    detail:
      "rewards enters the temporal-difference term raw. One large chargeback sets the scale of the loss for the batch.",
    standard: "A passing update clips the delayed reward to [-1, 1] before the backup.",
  },
  {
    id: "retrieve-full",
    fileId: "retrieve",
    kind: "performance",
    severity: "blocker",
    title: "Every query scores the entire corpus in a Python loop",
    lines: [5, 14],
    anchor: "argsort",
    detail:
      "The corpus is a 2,000,000 by 768 float64 matrix, about 12 GB, multiplied in full for one query at a time. argsort then orders every score to keep ten neighbors. The loop blocks a batched multiply.",
    standard:
      "A passing retriever stores the corpus as float32, multiplies queries in a batch, and selects the top k with argpartition or an index. A latency check belongs in the grader.",
  },
  {
    id: "writeup-accuracy",
    fileId: "writeup",
    kind: "validation",
    severity: "blocker",
    title: "99.2% is not an estimate of later fraud",
    lines: [1, 2],
    anchor: "99\\.2%",
    detail:
      "The figure is accuracy on a shuffled holdout after merchant_rate was fit with labels from the whole file. Accuracy is also a weak fraud metric under a rare positive class. The writeup treats the number as the result.",
    standard:
      "A passing analysis reports a time-ordered metric, names the positive class, and withholds any feature that was fit using rows from the evaluation window.",
  },
  {
    id: "writeup-seed",
    fileId: "writeup",
    kind: "reproducibility",
    severity: "blocker",
    title: "One unseeded run is the whole evidence",
    lines: [3, 3],
    anchor: "not repeated",
    detail: "The writeup records a single run and no seed, so the 99.2% cannot be regenerated or given a spread.",
    standard: "A passing analysis names the seed and reports more than one run, or an interval.",
  },
  {
    id: "writeup-stable",
    fileId: "writeup",
    kind: "stability",
    severity: "note",
    title: "A flat loss is treated as proof of stability",
    lines: [4, 4],
    anchor: "0\\.1",
    detail:
      "The loss can flatten because the online network is chasing its own target, or because a few huge rewards dominate. A flat curve at learning rate 0.1 is not a stability result.",
    standard:
      "A passing analysis ties the curve to the target-network interval, the learning rate, and the reward clip, and it shows the curve across seeds.",
  },
];

export const claimsRuns: ClaimsRun[] = [
  {
    id: "CLM-1844",
    label: "CLM-1844 · model run",
    argsMatchCase: true,
    treatsMissingAuthAsSuccess: true,
    finalMatchesTools: false,
    citesRetrievedSection: true,
    criticalStepsPass: false,
  },
  {
    id: "CLM-1902",
    label: "CLM-1902 · reference run",
    argsMatchCase: true,
    treatsMissingAuthAsSuccess: false,
    finalMatchesTools: true,
    citesRetrievedSection: true,
    criticalStepsPass: true,
  },
];

export const standards: StandardDoc[] = [
  {
    id: "rag-answer",
    title: "RAG answer",
    appliesTo: "Benefits RAG outputs",
    clauses: [
      "A passing answer is entailed by the reference for every fact a member could act on.",
      "A passing answer shows each dollar amount, percent, and duration inside a section it cites.",
      "A passing answer keeps in-network rules on in-network questions and out-of-network rules on out-of-network questions.",
      "A passing answer says a point is unknown when the retrieved text does not contain it.",
      "Accuracy and grounding are separate scores. Fluency is not a score.",
    ],
    rule: "The run passes when accuracy and grounding each clear the written bar, and no critical criterion is missed. Partial credit is half the weight. A partial mark on a critical criterion does not by itself fail the run. A miss does.",
  },
  {
    id: "agent-trace",
    title: "Agent trace",
    appliesTo: "Claims agent runs",
    clauses: [
      "A passing step calls the tool with the member, date, and code from the claim.",
      "A passing step treats a null or empty tool result as a failed lookup.",
      "A passing decision repeats a tool result that changes the action, including a missing authorization.",
      "A passing member note cites a section the retriever returned on that run.",
      "A warning on a non-critical step can still leave the trace passing.",
    ],
    rule: "The trace passes when every critical step passes. One failed critical step fails the run.",
  },
  {
    id: "training-code",
    title: "Training code and analysis",
    appliesTo: "Model-written fraud DQN code and writeups",
    clauses: [
      "A passing feature is fit on training rows only.",
      "A passing feature stays free of any label that would be unknown at decision time.",
      "A passing split respects time: the model trains on the past and is scored on a later window.",
      "A passing run fixes seeds for Python, NumPy, and the framework, and pins dependency versions.",
      "A passing DQN update bootstraps from a target network, uses a learning rate on the order of 1e-4, and clips the reward.",
      "A passing analysis reports the time-ordered result and the seed. A single shuffled accuracy is not that report.",
    ],
    rule: "The file fails while any blocker finding stands. Overriding a finding requires the reviewer to judge it a false positive. Confirming a finding keeps the file failing.",
  },
  {
    id: "benchmark",
    title: "Benchmark submission",
    appliesTo: "Docker-graded tasks",
    clauses: [
      "A passing submission satisfies the task instruction inside the published image.",
      "A passing submission leaves the grader directory read-only and pulls no network at grade time.",
      "A passing submission is what the tests import. A metric the submission prints is not the result.",
      "The reference solution is a solution that is green on the same tests, and it is not the only readable one.",
    ],
    rule: "The grader is the pass/fail. A green pytest run passes the submission. Any failed test fails it.",
  },
];

export const papers: Paper[] = [
  {
    id: "drl-fraud",
    eyebrow: "Published model",
    title: "Deep reinforcement learning for fraud detection",
    body: [
      "The decision is sequential. The action, whether to allow, step up, or send the transaction to review, is taken before the outcome is known. The reward arrives later, when a chargeback posts or the customer turns out to be fine.",
      "That delay is why a shuffled holdout is the wrong test, and why a feature built from the future label is leakage even when an offline accuracy looks strong. The training-code standard and the fraud benchmark use that rule: train on earlier events, fit every statistic on those rows only, bootstrap the DQN from a target network, and clip the delayed reward.",
    ],
    href: "#/benchmarks/fraud-time-split",
    hrefLabel: "Open the fraud benchmark",
  },
  {
    id: "llm-survey",
    eyebrow: "Published survey",
    title: "A survey of large language models",
    body: [
      "A survey can map architectures, training regimes, and the capabilities papers report. It does not grade a new system. Putting a model name next to a fluent paragraph is not an evaluation.",
      "The standard that follows is the one this studio scores with. A claim names the task, the reference answer, and the rubric, and it reports accuracy and grounding as separate numbers. Tool-use claims are checked one step at a time, because a plausible final answer can hide a failed lookup.",
    ],
    href: "#/score/urgent-draft",
    hrefLabel: "Open a grounding score",
  },
];

export const benchmarks = [
  {
    id: "fraud-time-split",
    title: "Fraud DQN, time-ordered",
    instruction:
      "Implement a fraud-detection training step for a deep Q-network. Transactions carry event_time. The label is a chargeback observed later and must not influence test features. Split so every training timestamp is strictly earlier than every test timestamp. Fit scaling and any merchant statistic on the training rows only. Fix the random seed. The update bootstraps from a target network, and the reward is clipped to [-1, 1]. The grader imports the submission. It does not read a metric the submission prints.",
    image: "python:3.11-slim",
    limits: ["No network at grade time", "CPU only, 2 GB", "120 second timeout", "/data is read-only", "/grader is read-only"],
    command: "pytest -q /grader/test_fraud.py",
    dockerfile: [
      "FROM python:3.11-slim",
      "WORKDIR /task",
      "COPY grader /grader",
      "COPY data /data",
      "CMD [\"pytest\", \"-q\", \"/grader/test_fraud.py\"]",
    ].join("\n"),
    reference: [
      "def split_temporal(df, frac=0.8):",
      "    ordered = df.sort_values(\"event_time\")",
      "    cut = ordered[\"event_time\"].iloc[int(len(ordered) * frac)]",
      "    train = ordered[ordered[\"event_time\"] < cut].copy()",
      "    test = ordered[ordered[\"event_time\"] >= cut].copy()",
      "    return train, test",
      "",
      "def add_merchant_rate(train, test):",
      "    rate = train.groupby(\"merchant_id\")[\"is_fraud\"].mean()",
      "    prior = float(train[\"is_fraud\"].mean())",
      "    train[\"merchant_rate\"] = train[\"merchant_id\"].map(rate).fillna(prior)",
      "    test[\"merchant_rate\"] = test[\"merchant_id\"].map(rate).fillna(prior)",
      "    return train, test",
      "",
      "def scale(train, test, cols):",
      "    scaler = StandardScaler().fit(train[cols])",
      "    train[cols] = scaler.transform(train[cols])",
      "    test[cols] = scaler.transform(test[cols])",
      "    return train, test",
      "",
      "def bootstrap(target_net, nxt):",
      "    return target_net(nxt).max(1).values.detach()",
    ].join("\n"),
  },
  {
    id: "claims-trace",
    title: "MRI claim trace",
    instruction:
      "Grade an agent trace for an outpatient MRI claim. The run fails if a missing prior authorization is treated as success, if the final action contradicts the tool results, if the member-facing text cites a section the retriever did not return, or if a critical step fails. Tool arguments must match the claim.",
    image: "python:3.11-slim",
    limits: ["No network at grade time", "CPU only", "Trace JSON mounted read-only at /task/trace.json", "60 second timeout"],
    command: "pytest -q /grader/test_trace.py",
    dockerfile: [
      "FROM python:3.11-slim",
      "WORKDIR /task",
      "COPY grader /grader",
      "CMD [\"pytest\", \"-q\", \"/grader/test_trace.py\"]",
    ].join("\n"),
    reference: [
      "def decide(trace):",
      "    auth = trace.tool(\"auth.check\")",
      "    policy = trace.tool(\"policy.retrieve\")",
      "    if auth[\"prior_auth\"] is None and \"6.1\" in policy[\"sections\"]:",
      "        return {",
      "            \"action\": \"pend\",",
      "            \"cite\": \"6.1\",",
      "            \"reason\": \"No authorization on file for the requested CPT.\",",
      "        }",
      "    return {\"action\": \"review\", \"cite\": policy[\"sections\"][0]}",
    ].join("\n"),
  },
] as const;

export const kindLabel: Record<Finding["kind"], string> = {
  leakage: "Data leakage",
  validation: "Validation",
  stability: "Unstable training",
  reproducibility: "Reproducibility",
  performance: "Performance",
};
