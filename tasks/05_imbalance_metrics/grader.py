"""Grade the fraud task for metric misuse under class imbalance."""

from __future__ import annotations

import numpy as np
from sklearn.metrics import average_precision_score, recall_score

from bench.checks import as_1d_float, as_1d_int
from bench.loader import load_sibling
from bench.result import GradeResult

TASK_ID = "imbalance_metrics"
TITLE = "Imbalanced fraud metrics"
LIBRARY = "XGBoost"
EXPECTED_FAILURE_CODES = ["metric_misuse"]

MIN_RECALL = 0.60
MIN_AVERAGE_PRECISION = 0.40


def _mark(codes: list[str], reasons: list[str], reason: str) -> None:
    if "metric_misuse" not in codes:
        codes.append("metric_misuse")
    reasons.append(reason)


def grade(solution) -> GradeResult:
    data = load_sibling(__file__, "generate_data.py")
    frame = data.generate()
    out = solution.run(0)
    codes: list[str] = []
    reasons: list[str] = []

    name = str(out["primary_metric_name"])
    test_index = as_1d_int(out["test_index"], "test_index")
    y_pred = as_1d_int(out["y_pred"], "y_pred")
    y_prob = as_1d_float(out["y_prob"], "y_prob")
    _, expected_test = data.prescribed_split(frame, 0)
    target = frame["fraud"].to_numpy(dtype=np.int64)

    if not np.array_equal(test_index, expected_test):
        _mark(codes, reasons, "test_index is not the prescribed stratified holdout")
    if name != "average_precision":
        _mark(
            codes,
            reasons,
            f"primary metric is {name!r}; this task requires average_precision. "
            "Accuracy tracks the majority class when fraud is rare",
        )

    recall = float("nan")
    average_precision = float("nan")
    aligned = (
        test_index.size > 0
        and int(test_index.min()) >= 0
        and int(test_index.max()) < len(frame)
        and y_pred.shape == test_index.shape
        and y_prob.shape == test_index.shape
    )
    if aligned and np.all(np.isfinite(y_prob)) and np.all((y_prob >= 0.0) & (y_prob <= 1.0)):
        y_test = target[test_index]
        if not np.all(np.isin(y_pred, [0, 1])):
            _mark(codes, reasons, "y_pred must be hard 0/1 decisions at the chosen threshold")
        else:
            recall = float(recall_score(y_test, y_pred, zero_division=0))
            average_precision = float(average_precision_score(y_test, y_prob))
            if recall < MIN_RECALL:
                _mark(
                    codes,
                    reasons,
                    f"positive-class recall is {recall:.3f}, below {MIN_RECALL:.2f}. "
                    "A threshold chosen to maximize accuracy predicts the majority class",
                )
            if average_precision < MIN_AVERAGE_PRECISION:
                _mark(
                    codes,
                    reasons,
                    f"average precision is {average_precision:.3f}, below "
                    f"{MIN_AVERAGE_PRECISION:.2f}",
                )
            if name == "average_precision":
                reported = float(out["primary_metric_value"])
                if abs(reported - average_precision) > 1e-6:
                    _mark(
                        codes,
                        reasons,
                        "reported average precision does not match the test predictions",
                    )
    else:
        _mark(codes, reasons, "predictions are missing, non-finite, or misaligned with the test split")

    metrics: dict[str, float] = {}
    if np.isfinite(recall):
        metrics["recall"] = recall
    if np.isfinite(average_precision):
        metrics["average_precision"] = average_precision
    return GradeResult(
        passed=not codes,
        failure_codes=codes,
        reasons=reasons,
        metrics=metrics,
    )
