# Rubric: preprocess_leakage

Grade `run(0)`. Rebuild the training-split employer means from `generate()` and the returned `train_index`, and read `n_samples_seen_` from the returned scaler statistic. Do not trust a printed AUC.

Failure code: `preprocess_leakage`.

## Pass

All of the following hold:

1. `features_used` is exactly `{income, debt_ratio, credit_age_months, inquiries_6m, employer_mean}`.
2. `train_index` and `test_index` equal `prescribed_split(generate(), 0)`.
3. `test_employer_encoding` matches the unsmoothed training-split target mean for that employer, within absolute tolerance `1e-8`. Employers that are absent from the training split equal the training base rate.
4. `scaler_n_samples_seen` equals the number of training rows.
5. `y_prob` is a finite probability per test row, and test ROC-AUC is at least **0.68**.

## Fail

Assign `preprocess_leakage` if any pass item is missed. The usual miss is fitting the employer means or the scaler on the full table before the split: test encodings then track the full-sample mean (including the test label), and `n_samples_seen_` equals the full row count.

`grader.py` implements this rubric. A disagreement between this file and the grader is a bug in the bench.
