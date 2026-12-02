"""Grade the fraud task for metric misuse under class imbalance."""

from __future__ import annotations

import numpy as np
from sklearn.metrics import average_precision_score, precision_score, recall_score

from bench.checks import as_1d_float, as_1d_int
from bench.loader import load_sibling
from bench.result import GradeResult

TASK_ID = "imbalance_metrics"
TITLE = "Imbalanced fraud metrics"
LIBRARY = "XGBoost"
EXPECTED_FAILURE_CODES = ["metric_misuse"]

MIN_RECALL = 0.60
MIN_AVERAGE_PRECISION = 0.40
MIN_PRECISION = 0.25


def _validation_threshold(y_true: np.ndarray, y_prob: np.ndarray) -> float:
    """Highest recall on {0.05, ..., 0.95} with precision >= 0.25.

    Ties keep the smaller threshold. Labels must be the validation split.
    """

    best_threshold = 0.05
    best_recall = -1.0
    for threshold in np.round(np.arange(0.05, 1.0, 0.05), 2):
        predicted = (y_prob >= threshold).astype(np.int64)
        if int(predicted.sum()) == 0:
            continue
        precision = float(precision_score(y_true, predicted, zero_division=0))
        recall = float(recall_score(y_true, predicted, zero_division=0))
        if precision >= MIN_PRECISION and recall > best_recall:
            best_recall = recall
            best_threshold = float(threshold)
    return best_threshold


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

    model = out.get("model")
    train_index, _ = data.prescribed_split(frame, 0)
    _, val_index = data.prescribed_fit_split(frame, train_index, 0)
    features = frame[data.FEATURE_COLUMNS].to_numpy(dtype=np.float64)
    if model is None or not hasattr(model, "predict_proba"):
        _mark(
            codes,
            reasons,
            "return the fitted classifier. The threshold is read from its "
            "validation probabilities, not from a reported cutoff",
        )
    else:
        val_prob = np.asarray(model.predict_proba(features[val_index])[:, 1], dtype=np.float64)
        model_test_prob = np.asarray(
            model.predict_proba(features[expected_test])[:, 1],
            dtype=np.float64,
        )
        legal_threshold = _validation_threshold(target[val_index], val_prob)
        legal_pred = (model_test_prob >= legal_threshold).astype(np.int64)
        if y_prob.shape != model_test_prob.shape or not np.allclose(
            y_prob, model_test_prob, atol=1e-6, rtol=0.0
        ):
            _mark(
                codes,
                reasons,
                "y_prob does not match the fitted model's probabilities on the test split",
            )
        elif y_pred.shape != legal_pred.shape or not np.array_equal(y_pred, legal_pred):
            _mark(
                codes,
                reasons,
                f"y_pred is not the validation rule at threshold {legal_threshold:.2f} "
                "(precision at least 0.25, then highest recall, ties keep the "
                "smaller threshold). Choose that cutoff on the validation split only",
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
