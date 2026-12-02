# Task: readmission model with a patient-level split

Predict `readmitted` from a hospital visit. Each patient contributes five visits. Visits from the same patient share a latent risk, so a row-wise random split scores patients the model has already seen.

Produce 5-fold out-of-fold probabilities. The split unit is the patient.

## Data

Call `generate()` in `generate_data.py`.

| Column | Role |
| --- | --- |
| `patient_id` | Grouping key. Not a feature. |
| `age`, `labs_score`, `prior_visits`, `comorbidity_count`, `med_count` | Features. |
| `readmitted` | Binary target. |

Running the module as a script writes `data/dataset.csv`. The solution should call `generate()` in memory.

## Validation

- Use 5 folds.
- In every fold, the set of `patient_id` values in the training rows and the set in the test rows are disjoint.
- Every row is in the test side of exactly one fold, and in the training side of the others.
- Fit a `HistGradientBoostingClassifier` inside each fold (`max_depth=3`, `learning_rate=0.08`, `max_iter=60`, `early_stopping=False`, `random_state=seed`).
- `GroupKFold` on `patient_id` satisfies the split rule. A shuffled `KFold` over rows does not.

## Interface

```python
def run(seed: int = 0) -> dict:
    """Return:

    features_used: the five visit measurements, and nothing else
    folds: list of {"train_index": np.ndarray, "test_index": np.ndarray}
        positional indices into generate(), one dict per fold
    oof_prob: P(readmitted = 1) for every row, aligned to row position
    """
```

## Constraints

- CPU only.
- Do not use `patient_id` or `readmitted` as features.
- Out-of-fold ROC-AUC must be at least 0.70.
