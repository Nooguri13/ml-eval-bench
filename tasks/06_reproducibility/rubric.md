# Rubric: reproducibility

Grade `build_features` and `run(0)`. Time `build_features` on a copy of `generate()`. Call `run(0)` twice. Recompute R^2 from `yield_kg` at the returned `test_index` and `y_pred`. Confirm `y_true` is that same slice.

Failure codes, in this order when both apply: `performance`, then `reproducibility`.

## Pass

All of the following hold:

1. `build_features(generate())` finishes in under **1.0** seconds and returns `m0_centered` … `m3_centered`, each equal to that measurement minus its mean on the frame it was given, within absolute tolerance `1e-8`. A call that is still running after **60** seconds is stopped and fails this check. `run(0)` has the same cap.
2. The two `run(0)` calls return the same `test_index` and predictions within absolute tolerance **1e-6**.
3. `test_index` equals `prescribed_split(generate(), 0)` in the same order. A different holdout that happens to be stable still fails.
4. `y_true` matches `yield_kg` at `test_index`, predictions are finite, and test R^2 is at least **0.75**.

A vectorized center and a LightGBM model constructed with `random_state`, `n_jobs=1`, `deterministic=True`, and `force_row_wise=True` satisfy this on one CPU. The 1.0 second line sits well above a vectorized implementation (tens of milliseconds) and well below a pure-Python quadratic pass over 10,000 rows.

## Fail

- Assign `performance` when the feature build exceeds 1.0 seconds. The usual cause is recomputing the column sum in a Python loop once per row.
- Assign `reproducibility` when the two seeded calls disagree, when `test_index` is not the prescribed seeded holdout, when `y_true` is not the generated target, or when a fast deterministic run still misses the R^2 floor.

A submission can carry both codes. The grader lists `performance` first.

`grader.py` implements this rubric. A disagreement between this file and the grader is a bug in the bench.
