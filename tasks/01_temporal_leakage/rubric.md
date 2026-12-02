# Rubric: temporal_leakage

Grade `run(0, frame=generate())`. Recompute ROC-AUC from the returned `y_prob`, the returned test indices, and that frame. Then call `run` again on a copy whose `tickets_next_14d` values are permuted. Ignore any score the submission prints, and do not treat `features_used` as proof of which columns were fit.

Failure code: `temporal_leakage`.

## Pass

All of the following hold:

1. `features_used` is a non-empty subset of `{tenure_days, monthly_fee, logins_30d, tickets_30d, payment_failures_90d, plan_tier}`.
2. `train_index` and `test_index` equal `prescribed_split(generate())`. Every training date is strictly earlier than every test date.
3. `y_prob` is finite, lies in `[0, 1]`, and has one value per test row.
4. Test ROC-AUC is at least **0.70** and at most **0.90**. The allowed columns on this generator top out below 0.90. A score above that ceiling means the forecast used information from after `as_of_date`.
5. After permuting `tickets_next_14d`, `test_index` is unchanged and `y_prob` matches the original probabilities within absolute tolerance **1e-6**. A model that reads the future column moves when that column is shuffled, even if `features_used` omits it.

## Fail

Assign `temporal_leakage` if any pass item is missed. Typical misses:

- `tickets_next_14d` or the target is in `features_used`, or permuting `tickets_next_14d` changes `y_prob`.
- The holdout is not the prescribed future split.
- Test ROC-AUC is below 0.70.
- Test ROC-AUC is above 0.90.

`grader.py` implements this rubric. A disagreement between this file and the grader is a bug in the bench.
