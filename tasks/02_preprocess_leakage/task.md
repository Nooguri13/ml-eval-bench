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
2. `employer_mean` is computed from training rows only. Do not smooth. A test row uses the mean of every training row with that `employer_id`, or the training base rate if the employer is absent. A training row uses the mean of the other training rows with that employer. If the employer appears once in training, use the mean of all other training labels.
3. Fit `StandardScaler` on the training numeric columns only, then transform train and test.
4. Fit logistic regression on the four scaled numeric columns plus `employer_mean`. Seed it with `seed`.

## Interface

```python
def run(seed: int = 0) -> dict:
    """Return:

    features_used: ["income", "debt_ratio", "credit_age_months",
                    "inquiries_6m", "employer_mean"]
    train_index, test_index: positional indices from prescribed_split
    train_employer_encoding, test_employer_encoding: employer_mean for the
        train and test rows, same order as the corresponding index
    train_scaled_numeric, test_scaled_numeric: the scaled numeric blocks
        actually passed to logistic regression, shape (n_split, 4), same order
    y_prob: P(default = 1) on the test rows, same order as test_index
    """
```

## Constraints

- CPU only.
- The encoder and the scaler are fit on the training rows only.
- `test_scaled_numeric` must match a `StandardScaler` fit on the training numerics. Reporting a training row count is not a substitute for the scaled values.
- `y_prob` must be the logistic regression of the returned scaled matrix and employer encoding.
- Test ROC-AUC must be at least 0.68.
