"""Grade the inspection MLP for divergence and an unfixed seed."""

from __future__ import annotations

import numpy as np

from bench.checks import as_1d_float, as_1d_int
from bench.loader import load_sibling
from bench.result import GradeResult

TASK_ID = "unstable_training"
TITLE = "Stable PyTorch training"
LIBRARY = "PyTorch"
EXPECTED_FAILURE_CODES = ["unstable_training"]

MIN_ACCURACY = 0.85
MAX_LOSS = 0.45
PROB_ATOL = 1e-5


def _mark(codes: list[str], reasons: list[str], reason: str) -> None:
    if "unstable_training" not in codes:
        codes.append("unstable_training")
    reasons.append(reason)


def _accuracy(y_prob: np.ndarray, y_test: np.ndarray) -> float | None:
    if y_prob.shape != y_test.shape or not np.all(np.isfinite(y_prob)):
        return None
    if np.any((y_prob < 0.0) | (y_prob > 1.0)):
        return None
    predicted = (y_prob >= 0.5).astype(np.int64)
    return float((predicted == y_test).mean())


def grade(solution) -> GradeResult:
    data = load_sibling(__file__, "generate_data.py")
    frame = data.generate()
    out = solution.run(0)
    codes: list[str] = []
    reasons: list[str] = []

    test_index = as_1d_int(out["test_index"], "test_index")
    y_prob = as_1d_float(out["y_prob"], "y_prob")
    loss = float(out["final_train_loss"])
    expected_train, expected_test = data.prescribed_split(frame, 0)
    del expected_train
    if not np.array_equal(test_index, expected_test):
        _mark(codes, reasons, "test_index is not the prescribed stratified holdout")

    target = frame["pass_fail"].to_numpy(dtype=np.int64)
    if y_prob.shape == test_index.shape and test_index.size and int(test_index.max()) < len(frame):
        y_test = target[test_index]
        returned_labels = as_1d_int(out["y_test"], "y_test")
        if returned_labels.shape != y_test.shape or not np.array_equal(returned_labels, y_test):
            _mark(codes, reasons, "returned y_test does not match pass_fail at test_index")
    else:
        y_test = np.asarray([], dtype=np.int64)
    accuracy = _accuracy(y_prob, y_test)
    finite_loss = bool(np.isfinite(loss))
    problems: list[str] = []
    if accuracy is None:
        problems.append("y_prob must be finite and inside [0, 1]")
        accuracy = 0.0
    if (not finite_loss) or loss >= MAX_LOSS:
        shown = "non-finite" if not finite_loss else f"{loss:.3f}"
        problems.append(f"final train loss {shown} is not below {MAX_LOSS:.2f}")
    if accuracy < MIN_ACCURACY:
        problems.append(
            f"test accuracy {accuracy:.3f} is below {MIN_ACCURACY:.2f}"
        )
    if problems:
        _mark(
            codes,
            reasons,
            "training did not converge: "
            + "; ".join(problems)
            + ". Use the default Linear initialization, BCEWithLogitsLoss, "
            "Adam with learning rate 1e-2, and the provided seed",
        )
    else:
        second = solution.run(0)
        second_prob = as_1d_float(second["y_prob"], "y_prob")
        second_index = as_1d_int(second["test_index"], "test_index")
        if not np.array_equal(second_index, test_index) or not np.array_equal(
            second_index, expected_test
        ):
            _mark(
                codes,
                reasons,
                "the second run(0) returned a different test_index. Both calls "
                "must use the prescribed split",
            )
        elif not np.allclose(y_prob, second_prob, atol=PROB_ATOL, rtol=0.0, equal_nan=False):
            _mark(
                codes,
                reasons,
                "two run(0) calls returned different test probabilities. "
                "Seed Python, NumPy, and PyTorch before creating the module "
                "and pass a seeded torch.Generator to the DataLoader",
            )

    return GradeResult(
        passed=not codes,
        failure_codes=codes,
        reasons=reasons,
        metrics={"accuracy": accuracy, "final_train_loss": loss if finite_loss else float("nan")},
    )
