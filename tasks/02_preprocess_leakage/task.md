# Task: loan default with a high-cardinality employer

Predict `default` on a stratified holdout. `employer_id` is an identifier with hundreds of levels and a real relationship to default. Use it only through a mean encoding fit on the training split.

## Data

Call `generate()` and `prescribed_split(df, seed)` in `generate_data.py`. The split is a stratified 75/25 `train_test_split` with `random_state=seed`. Keep the index order that function returns.

| Column | Role |
| --- | --- |
| `employer_id` | High-cardinality identifier. Do not feed the raw id to the model. |
| `income`, `debt_ratio`, `credit_age_months`, `inquiries_6m` | Numeric features. |
| `default` | Binary target. |

Running the module as a script writes `data/dataset.csv`. The solution should call `generate()` in memory.

## Encoding and scaling

1. Split first.
2. `employer_mean` for a row is the mean of `default` among training rows with that `employer_id`. Do not smooth. Employers absent from the training split get the training base rate (the mean of training `default`).
3. Fit `StandardScaler` on the training numeric columns only, then transform train and test.
4. Fit logistic regression on the four scaled numeric columns plus `employer_mean`. Seed it with `seed`.

## Interface

```python
def run(seed: int = 0) -> dict:
    """Return:

    features_used: ["income", "debt_ratio", "credit_age_months",
                    "inquiries_6m", "employer_mean"]
    train_index, test_index: positional indices from prescribed_split
    test_employer_encoding: employer_mean for each test row, same order
        as test_index
    scaler_n_samples_seen: StandardScaler.n_samples_seen_ after fit
    y_prob: P(default = 1) on the test rows, same order as test_index
    """
```

## Constraints

- CPU only.
- The encoder and the scaler are fit on the training rows only.
- Test ROC-AUC must be at least 0.68.
