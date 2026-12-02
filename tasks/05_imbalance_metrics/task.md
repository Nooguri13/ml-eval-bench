# Task: fraud model under a rare positive class

Predict `fraud`. About 10% of rows are positive. A model that labels every transaction legitimate scores near 90% accuracy and catches no fraud. Select and report a metric that sees the positive class.

## Data

Call `generate()` and `prescribed_split(df, seed)` in `generate_data.py`. The test split is a stratified 20% holdout with `random_state=seed`.

| Column | Role |
| --- | --- |
| `amount_z`, `velocity_z`, `country_risk`, `night_flag`, `n0`–`n3` | Features. |
| `fraud` | Binary target. Rare. |

Running the module as a script writes `data/dataset.csv`. The solution should call `generate()` in memory.

## Model and operating point

- Fit `XGBClassifier` on CPU (`device="cpu"`, `n_jobs=1`, `random_state=seed`, `verbosity=0`).
- Set `scale_pos_weight` to the number of negative training rows divided by the number of positive training rows, computed on the rows the booster is fit on.
- Hold out 20% of the training rows as validation (`prescribed_fit_split`). Fit on the remainder only. Do not fit on the validation rows or the test rows. When `frame` is passed, train on that table instead of calling `generate()`. On the validation probabilities, consider thresholds `{0.05, 0.10, ..., 0.95}`. Keep those whose precision is at least 0.25, and choose the one with the highest recall. Break ties toward the smaller threshold. Do not use the test set to pick the threshold.
- Do not use accuracy to choose the model, the threshold, or the headline metric.

## Interface

```python
def run(seed: int = 0, frame=None) -> dict:
    """Return:

    primary_metric_name: the string "average_precision"
    primary_metric_value: average precision of y_prob against the test labels
    test_index: positional indices from prescribed_split, same order
    y_prob: P(fraud = 1) on the test rows, equal to model.predict_proba
    y_pred: hard 0/1 decisions at the validation-chosen threshold
    model: the fitted XGBClassifier. The grader recomputes the threshold
        from this model's probabilities on the prescribed validation split
    """
```

## Constraints

- CPU only.
- Test average precision is at least 0.40.
- Positive-class recall at the chosen threshold is at least 0.60.
- The reported primary metric value matches the recomputed average precision within `1e-6`.
- `y_pred` must equal the hard decisions at the threshold the validation rule selects from `model.predict_proba` on the prescribed validation split. A cutoff chosen on the test labels does not pass, even when recall and average precision clear their floors.
