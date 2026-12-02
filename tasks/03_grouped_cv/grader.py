"""Grade the readmission task for grouped cross-validation."""

from __future__ import annotations

import numpy as np
from sklearn.metrics import roc_auc_score

from bench.checks import as_1d_float, as_1d_int
from bench.loader import load_sibling
from bench.result import GradeResult

TASK_ID = "grouped_cv"
TITLE = "Grouped cross-validation for hospital visits"
LIBRARY = "scikit-learn"
EXPECTED_FAILURE_CODES = ["group_leakage"]

ALLOWED_FEATURES = {
    "age",
    "labs_score",
    "prior_visits",
    "comorbidity_count",
    "med_count",
}
N_SPLITS = 5
MIN_AUC = 0.70


def _mark(codes: list[str], reasons: list[str], reason: str) -> None:
    if "group_leakage" not in codes:
        codes.append("group_leakage")
    reasons.append(reason)


def grade(solution) -> GradeResult:
    data = load_sibling(__file__, "generate_data.py")
    frame = data.generate()
    out = solution.run(0)
    codes: list[str] = []
    reasons: list[str] = []

    features = [str(column) for column in out["features_used"]]
    if set(features) != ALLOWED_FEATURES:
        _mark(
            codes,
            reasons,
            "features must be the visit measurements and must not include "
            "patient_id or readmitted",
        )

    folds = list(out["folds"])
    if len(folds) != N_SPLITS:
        _mark(codes, reasons, f"expected {N_SPLITS} folds, got {len(folds)}")

    n_rows = len(frame)
    patient = frame["patient_id"].to_numpy(dtype=np.int64)
    seen = np.zeros(n_rows, dtype=np.int64)
    overlap_rows = 0
    overlap_patients = 0
    folds_ok = True
    for fold in folds:
        train_index = as_1d_int(fold["train_index"], "train_index")
        test_index = as_1d_int(fold["test_index"], "test_index")
        pair = (train_index, test_index)
        if any(
            index.size == 0
            or int(index.min()) < 0
            or int(index.max()) >= n_rows
            or len(np.unique(index)) != index.size
            for index in pair
        ):
            folds_ok = False
            continue
        if np.intersect1d(train_index, test_index).size:
            folds_ok = False
        complement = np.setdiff1d(np.arange(n_rows), test_index, assume_unique=True)
        if not np.array_equal(np.sort(train_index), complement):
            folds_ok = False
        seen[test_index] += 1
        shared = np.intersect1d(patient[train_index], patient[test_index])
        if shared.size:
            overlap_patients += int(shared.size)
            overlap_rows += int(np.isin(patient[test_index], shared).sum())

    if not folds_ok or not np.all(seen == 1):
        _mark(
            codes,
            reasons,
            "folds must cover every row exactly once. Each fold's training "
            "indices must be every row outside that fold's test indices, with "
            "no index on both sides",
        )
    if overlap_rows > 0:
        _mark(
            codes,
            reasons,
            f"{overlap_rows} test rows share a patient_id with the training "
            "side of their fold. Split on patient_id so a patient is entirely "
            "on one side",
        )

    oof = as_1d_float(out["oof_prob"], "oof_prob")
    auc = float("nan")
    target = frame["readmitted"].to_numpy(dtype=np.int64)
    if (
        oof.shape == (n_rows,)
        and np.all(np.isfinite(oof))
        and np.all((oof >= 0.0) & (oof <= 1.0))
        and len(np.unique(target)) > 1
    ):
        auc = float(roc_auc_score(target, oof))
        if auc < MIN_AUC:
            _mark(codes, reasons, f"out-of-fold ROC-AUC {auc:.3f} is below {MIN_AUC:.2f}")
    else:
        _mark(codes, reasons, "oof_prob must be a finite probability for every row")

    metrics: dict[str, float | int] = {
        "overlap_rows": overlap_rows,
        "overlap_patients": overlap_patients,
    }
    if np.isfinite(auc):
        metrics["roc_auc"] = auc
    return GradeResult(
        passed=not codes,
        failure_codes=codes,
        reasons=reasons,
        metrics=metrics,
    )
