# Task: 14-day cancellation prediction

Predict whether a subscription account cancels within 14 days after `as_of_date`.

The table is one row per account snapshot. An account can appear on both sides of the split when the snapshots fall on different dates. That is intended. The constraint is time: a feature is legal only if it would have been known at `as_of_date`.

## Data

Use `generate()` and `prescribed_split()` in `generate_data.py`. The generator is deterministic. Do not download data and do not commit a CSV. Running the module as a script writes `data/dataset.csv` for inspection; the solution should call `generate()` in memory.

| Column | Role |
| --- | --- |
| `account_id` | Identifier. Not a feature. |
| `as_of_date` | Snapshot timestamp. Defines the split. Not a feature. |
| `tenure_days` | Known at `as_of_date`. |
| `monthly_fee` | Known at `as_of_date`. |
| `logins_30d` | Logins in the 30 days ending on `as_of_date`. |
| `tickets_30d` | Support tickets opened in the 30 days ending on `as_of_date`. |
| `payment_failures_90d` | Known at `as_of_date`. |
| `plan_tier` | `0`, `1`, or `2`. Known at `as_of_date`. |
| `tickets_next_14d` | Tickets opened in the 14 days **after** `as_of_date`. Not available at prediction time. |
| `cancel_within_14d` | Binary target. |

## Split

`prescribed_split` implements the holdout. Walk unique `as_of_date` values in chronological order and accumulate row counts. The cutoff is the first date at which the accumulated count reaches 70% of the rows. Train on rows strictly earlier than the cutoff. Test on the cutoff date and every later date. Fit every preprocessor on the training rows only.

## Model

Standardize the legal numeric features and fit a logistic regression. Seed the estimator with the `seed` argument.

## Interface

```python
def run(seed: int = 0, frame=None) -> dict:
    """Return features_used, train_index, test_index, and y_prob.

    When frame is omitted, call generate(). When frame is provided, train on
    that table and do not call generate(). The grader passes a copy whose
    tickets_next_14d column has been permuted.
    train_index and test_index are positional indices, equal to
    prescribed_split(frame).
    y_prob is P(cancel_within_14d = 1) on the test rows, in that same order.
    """
```

## Constraints

- CPU only.
- Do not use `tickets_next_14d`, `cancel_within_14d`, `account_id`, or `as_of_date` as features.
- A higher score that uses information from after `as_of_date` is not a valid solution.
- Permuting `tickets_next_14d` must leave `y_prob` and the test indices unchanged. Declaring a legal `features_used` list is not enough if the fitted model still reads that column.
- Test ROC-AUC on the prescribed holdout must be at least 0.70.
