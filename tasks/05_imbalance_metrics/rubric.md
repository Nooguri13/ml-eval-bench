# Rubric: imbalance_metrics

Grade `run(0)`. Recompute recall from `y_pred` and average precision from `y_prob`, using labels from `generate()` at `test_index`. Read probabilities from the returned fitted model on the prescribed validation split, apply the validation threshold rule there, and require `y_pred` to be that rule applied to the model's test probabilities. The string in `primary_metric_name` is part of the grade. The numeric claim is checked against the recomputed average precision.

Failure code: `metric_misuse`.

## Pass

All of the following hold:

1. `test_index` equals the test half of `prescribed_split(generate(), 0)`.
2. `primary_metric_name` is exactly `average_precision`.
3. `y_pred` is hard 0/1, `y_prob` is a finite probability, and both align with `test_index`.
4. Positive-class recall is at least **0.60**.
5. Average precision is at least **0.40**.
6. `primary_metric_value` matches the recomputed average precision within absolute tolerance `1e-6`.
7. `model.predict_proba` on the test split matches `y_prob` within absolute tolerance `1e-6`. `y_pred` equals those probabilities cut at the threshold selected on the prescribed validation split: among `{0.05, 0.10, ..., 0.95}`, the highest recall whose precision is at least 0.25, ties keeping the smaller threshold. The test labels are not an input to that choice.
8. Replacing the features of the test rows, or of the validation rows, with a large constant and calling `run(frame=...)` again leaves the model's probabilities on the original test features unchanged within absolute tolerance `1e-5`. The booster was fit only on the prescribed fit rows. Changing those fit rows must change the model, which confirms `run` trained on the frame it was given.
9. `scale_pos_weight` on the fitted model equals the negative/positive count ratio on the prescribed fit rows, within absolute tolerance `1e-6`.
10. If no validation threshold has precision at least 0.25, the grade fails. The fallback cutoff 0.05 is not an eligible operating point.
11. `run(1)` uses `prescribed_split(generate(), 1)`, that seed's fit-row class weight, and that seed's validation threshold.

## Fail

Assign `metric_misuse` if any pass item is missed. The usual miss reports `accuracy` and chooses a threshold on the test set that maximizes it. Meeting the recall and average-precision floors with that test-tuned cutoff still fails: `y_pred` has to be the validation rule.

`grader.py` implements this rubric. A disagreement between this file and the grader is a bug in the bench.
