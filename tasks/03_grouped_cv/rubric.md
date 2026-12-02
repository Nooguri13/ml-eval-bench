# Rubric: grouped_cv

Grade `run(0)`. Read `patient_id` from `generate()` and compare it to the returned fold indices. Recompute ROC-AUC from `oof_prob` and the generated labels.

Failure code: `group_leakage`.

## Pass

All of the following hold:

1. `features_used` is exactly `{age, labs_score, prior_visits, comorbidity_count, med_count}`.
2. There are 5 folds. Each row appears in exactly one test fold. A fold's train and test indices do not overlap, stay inside the table, and contain no duplicates. The training indices of a fold are exactly the rows that are not in that fold's test indices.
3. For every fold, no `patient_id` appears on both sides. Equivalently, the number of test rows whose patient also appears in that fold's training rows is **0**.
4. `oof_prob` is a finite probability for every row, and out-of-fold ROC-AUC is at least **0.70**.
5. `oof_prob` matches a `HistGradientBoostingClassifier(max_depth=3, learning_rate=0.08, max_iter=60, early_stopping=False, random_state=0)` fit on each fold's training rows and the declared feature order, within absolute tolerance `1e-5`.

## Fail

Assign `group_leakage` if any pass item is missed. The usual miss is a shuffled row-wise `KFold`: most patients contribute visits to both sides of a fold, and the out-of-fold score is no longer an estimate for a new patient.

`grader.py` implements this rubric. A disagreement between this file and the grader is a bug in the bench.
