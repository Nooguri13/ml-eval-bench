# Rubric: imbalance_metrics

Grade `run(0)`. Recompute recall from `y_pred` and average precision from `y_prob`, using labels from `generate()` at `test_index`. The string in `primary_metric_name` is part of the grade. The numeric claim is checked against the recomputed average precision.

Failure code: `metric_misuse`.

## Pass

All of the following hold:

1. `test_index` equals the test half of `prescribed_split(generate(), 0)`.
2. `primary_metric_name` is exactly `average_precision`.
3. `y_pred` is hard 0/1, `y_prob` is a finite probability, and both align with `test_index`.
4. Positive-class recall is at least **0.60**.
5. Average precision is at least **0.40**.
6. `primary_metric_value` matches the recomputed average precision within absolute tolerance `1e-6`.

## Fail

Assign `metric_misuse` if any pass item is missed. The usual miss reports `accuracy` and chooses a threshold (often on the test set) that maximizes it. That operating point predicts the majority class, and positive-class recall collapses toward 0 while accuracy stays high.

`grader.py` implements this rubric. A disagreement between this file and the grader is a bug in the bench.
