import { useEffect, useState } from "react";
import { hydrate, initialState, judgmentKey, stepKey } from "./state";
import type { FindingStatus, FraudChoices, Judgment, StepVerdict, StudioState } from "./types";

const KEY = "caliper.review.v1";

export type StudioApi = {
  state: StudioState;
  setJudgment: (outputId: string, criterionId: string, judgment: Judgment) => void;
  clearJudgment: (outputId: string, criterionId: string) => void;
  setStep: (traceId: string, stepId: string, verdict: StepVerdict) => void;
  setFinding: (id: string, status: FindingStatus) => void;
  setNote: (key: string, note: string) => void;
  setFraud: (patch: Partial<FraudChoices>) => void;
  loadFraud: (choices: FraudChoices) => void;
  setClaimsRun: (id: string) => void;
  reset: () => void;
};

function read(): StudioState {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return initialState();
    return hydrate(JSON.parse(raw) as unknown);
  } catch {
    return initialState();
  }
}

export function useStudio(): StudioApi {
  const [state, setState] = useState<StudioState>(read);

  useEffect(() => {
    localStorage.setItem(KEY, JSON.stringify(state));
  }, [state]);

  return {
    state,
    setJudgment: (outputId, criterionId, judgment) =>
      setState((current) => ({
        ...current,
        judgments: { ...current.judgments, [judgmentKey(outputId, criterionId)]: judgment },
      })),
    clearJudgment: (outputId, criterionId) =>
      setState((current) => {
        const judgments = { ...current.judgments };
        delete judgments[judgmentKey(outputId, criterionId)];
        return { ...current, judgments };
      }),
    setStep: (traceId, stepId, verdict) =>
      setState((current) => ({
        ...current,
        steps: { ...current.steps, [stepKey(traceId, stepId)]: verdict },
      })),
    setFinding: (id, status) =>
      setState((current) => ({
        ...current,
        findings: { ...current.findings, [id]: status },
      })),
    setNote: (key, note) =>
      setState((current) => ({
        ...current,
        notes: { ...current.notes, [key]: note },
      })),
    setFraud: (patch) =>
      setState((current) => ({ ...current, fraud: { ...current.fraud, ...patch } })),
    loadFraud: (choices) => setState((current) => ({ ...current, fraud: { ...choices } })),
    setClaimsRun: (id) => setState((current) => ({ ...current, claimsRunId: id })),
    reset: () => {
      localStorage.removeItem(KEY);
      setState(initialState());
    },
  };
}
