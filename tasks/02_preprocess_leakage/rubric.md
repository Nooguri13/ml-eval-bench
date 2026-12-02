# Rubric: preprocess_leakage

Grade `run(0)`. Rebuild the training-split employer means and a `StandardScaler` fit on the training numerics, and compare those to the returned encoding and scaled blocks. Refit logistic regression on the returned training matrix and compare its test probabilities to `y_prob`. Do not trust a printed AUC or a self-reported sample count.

Failure code: `preprocess_leakage`.

## Pass

All of the following hold:

1. `features_used` is exactly `{income, debt_ratio, credit_age_months, inquiries_6m, employer_mean}`.
2. `train_index` and `test_index` equal `prescribed_split(generate(), 0)`.
3. `test_employer_encoding` matches the unsmoothed mean of every training row with that employer, within absolute tolerance `1e-8`. Unseen employers equal the training base rate. `train_employer_encoding` leaves the row itself out of that mean. A training employer that appears once equals the mean of the other training labels.
4. `test_scaled_numeric` matches `StandardScaler.fit` on the training numeric rows and `transform` on the test rows, within absolute tolerance `1e-6`.
5. Logistic regression refit on `[train_scaled_numeric | train_employer_encoding]` reproduces `y_prob` within absolute tolerance `1e-5`. The returned blocks are the inputs the model used.
6. `y_prob` is a finite probability per test row, and test ROC-AUC is at least **0.68**.
7. `run(1)` uses `prescribed_split(generate(), 1)` and the same encoding and scaler rules on that split. A solution that hardcodes the seed-zero split fails.

## Fail

Assign `preprocess_leakage` if any pass item is missed. The usual miss is fitting the employer means or the scaler on the full table before the split. Test encodings then track the full-sample mean, and `test_scaled_numeric` disagrees with a scaler fit on the training rows. A reported row count cannot stand in for those arrays.

`grader.py` implements this rubric. A disagreement between this file and the grader is a bug in the bench.
