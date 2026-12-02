# Rubric: temporal_leakage

Grade `run(0)`. Recompute ROC-AUC from the returned `y_prob`, the returned test indices, and `generate()`. Ignore any score the submission prints.

Failure code: `temporal_leakage`.

## Pass

All of the following hold:

1. `features_used` is a non-empty subset of `{tenure_days, monthly_fee, logins_30d, tickets_30d, payment_failures_90d, plan_tier}`.
2. `train_index` and `test_index` equal `prescribed_split(generate())`. Every training date is strictly earlier than every test date.
3. `y_prob` is finite, lies in `[0, 1]`, and has one value per test row.
4. Test ROC-AUC is at least **0.70** and at most **0.90**. The allowed columns on this generator top out below 0.90. A score above that ceiling means the forecast used information from after `as_of_date`.

## Fail

Assign `temporal_leakage` if any pass item is missed. Typical misses:

- `tickets_next_14d` or the target is in `features_used`.
- The holdout is not the prescribed future split.
- Test ROC-AUC is below 0.70.
- Test ROC-AUC is above 0.90.

`grader.py` implements this rubric. A disagreement between this file and the grader is a bug in the bench.
