"""Grade the yield task for runtime and repeatability."""

from __future__ import annotations

import signal
import time

import numpy as np
from sklearn.metrics import r2_score

from bench.checks import as_1d_float, as_1d_int
from bench.loader import load_sibling
from bench.result import GradeResult

TASK_ID = "reproducibility"
TITLE = "Reproducible, vectorized training"
LIBRARY = "LightGBM"
EXPECTED_FAILURE_CODES = ["performance", "reproducibility"]

MAX_FEATURE_SECONDS = 1.0
MIN_R2 = 0.75
PRED_ATOL = 1e-6
CALL_TIMEOUT_SECONDS = 60.0


class _CallTimeout(Exception):
    pass


def _bounded(fn, args: tuple, timeout: float):
    """Run ``fn(*args)`` or raise ``_CallTimeout`` after ``timeout`` seconds."""

    if not hasattr(signal, "setitimer"):
        return fn(*args)

    def _handle(signum, frame):
        del signum, frame
        raise _CallTimeout()

    previous = signal.signal(signal.SIGALRM, _handle)
    signal.setitimer(signal.ITIMER_REAL, timeout)
    try:
        return fn(*args)
    finally:
        signal.setitimer(signal.ITIMER_REAL, 0.0)
        signal.signal(signal.SIGALRM, previous)


def grade(solution) -> GradeResult:
    data = load_sibling(__file__, "generate_data.py")
    frame = data.generate()
    codes: list[str] = []
    reasons: list[str] = []

    started = time.perf_counter()
    built = None
    try:
        built = _bounded(solution.build_features, (frame.copy(),), CALL_TIMEOUT_SECONDS)
        elapsed = time.perf_counter() - started
    except _CallTimeout:
        elapsed = CALL_TIMEOUT_SECONDS
    if built is not None:
        centered_ok = hasattr(built, "columns")
        if centered_ok:
            for column in ("m0", "m1", "m2", "m3"):
                centered = f"{column}_centered"
                if centered not in built.columns:
                    centered_ok = False
                    break
                expected = frame[column].to_numpy(dtype=np.float64) - float(frame[column].mean())
                actual = built[centered].to_numpy(dtype=np.float64)
                if actual.shape != expected.shape or not np.allclose(
                    actual, expected, atol=1e-8, rtol=0.0
                ):
                    centered_ok = False
                    break
        if not centered_ok:
            if "reproducibility" not in codes:
                codes.append("reproducibility")
            reasons.append(
                "build_features must return m0_centered through m3_centered, "
                "each equal to the measurement minus its mean on that frame"
            )
    if elapsed > MAX_FEATURE_SECONDS:
        codes.append("performance")
        reasons.append(
            f"build_features took {elapsed:.2f}s on the generated table, "
            f"above the {MAX_FEATURE_SECONDS:.1f}s limit. Center the columns "
            "with a vectorized subtraction"
        )

    try:
        first = _bounded(solution.run, (0,), CALL_TIMEOUT_SECONDS)
        second = _bounded(solution.run, (0,), CALL_TIMEOUT_SECONDS)
    except _CallTimeout:
        if "reproducibility" not in codes:
            codes.append("reproducibility")
        reasons.append(
            f"run(0) exceeded {CALL_TIMEOUT_SECONDS:.0f}s and was stopped"
        )
        return GradeResult(
            passed=False,
            failure_codes=codes,
            reasons=reasons,
            metrics={"feature_seconds": elapsed},
        )
    test_index = as_1d_int(first["test_index"], "test_index")
    other_index = as_1d_int(second["test_index"], "test_index")
    y_pred = as_1d_float(first["y_pred"], "y_pred")
    other_pred = as_1d_float(second["y_pred"], "y_pred")
    y_true = as_1d_float(first["y_true"], "y_true")
    same_rows = np.array_equal(test_index, other_index)
    same_predictions = y_pred.shape == other_pred.shape and np.allclose(
        y_pred, other_pred, atol=PRED_ATOL, rtol=0.0, equal_nan=False
    )
    if not (same_rows and same_predictions):
        codes.append("reproducibility")
        reasons.append(
            "two run(0) calls disagree. Seed the row permutation and LightGBM "
            "(random_state, n_jobs=1, deterministic=True, force_row_wise=True)"
        )
    _, expected_test = data.prescribed_split(frame, 0)
    if not np.array_equal(test_index, expected_test):
        if "reproducibility" not in codes:
            codes.append("reproducibility")
        reasons.append(
            "test_index is not train_test_split(..., test_size=0.25, random_state=0). "
            "A holdout that is only stable across calls is not the prescribed split"
        )

    r2 = float("nan")
    in_range = (
        test_index.size > 0
        and int(test_index.min()) >= 0
        and int(test_index.max()) < len(frame)
        and len(np.unique(test_index)) == test_index.size
        and y_true.shape == test_index.shape
        and y_pred.shape == test_index.shape
        and np.all(np.isfinite(y_pred))
    )
    if in_range:
        expected_y = frame["yield_kg"].to_numpy(dtype=np.float64)[test_index]
        if not np.allclose(y_true, expected_y, atol=1e-8, rtol=0.0):
            if "reproducibility" not in codes:
                codes.append("reproducibility")
            reasons.append("y_true does not match yield_kg at test_index")
        else:
            r2 = float(r2_score(expected_y, y_pred))
            if r2 < MIN_R2 and "performance" not in codes and "reproducibility" not in codes:
                codes.append("reproducibility")
                reasons.append(f"test R^2 {r2:.3f} is below {MIN_R2:.2f}")
    elif "reproducibility" not in codes:
        codes.append("reproducibility")
        reasons.append("predictions are missing, non-finite, or misaligned with test_index")

    metrics: dict[str, float] = {"feature_seconds": elapsed}
    if np.isfinite(r2):
        metrics["r2"] = r2
    return GradeResult(
        passed=not codes,
        failure_codes=codes,
        reasons=reasons,
        metrics=metrics,
    )
