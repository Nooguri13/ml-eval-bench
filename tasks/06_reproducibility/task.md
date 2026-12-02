# Task: reproducible yield model

Predict `yield_kg` from four measurements. Two calls with the same seed must return the same test rows and the same predictions, and the feature build has to stay vectorized.

## Data

Call `generate()` in `generate_data.py` with its default seed. The table is fixed. `seed` controls the split and the booster, not the generator.

| Column | Role |
| --- | --- |
| `m0`, `m1`, `m2`, `m3` | Measurements. |
| `yield_kg` | Continuous target. |

Running the module as a script writes `data/dataset.csv`. The solution should call `generate()` in memory.

## Features

`build_features(frame)` returns a copy of `frame` with `m0_centered` … `m3_centered`. Each centered column is the measurement minus the mean of that column **on the frame it was given**. Implement the subtraction with array or Series operations.

In `run`:

1. Split 75/25 with `prescribed_split(frame, seed)`, which is `train_test_split(..., test_size=0.25, random_state=seed)`. Keep the index order that function returns. Do not sort it.
2. Call `build_features` on the training rows.
3. Apply the **training** column means to the test rows. Do not recompute means on the test rows.
4. Fit `LGBMRegressor` on the raw measurements plus the centered columns. Use `random_state=seed`, `n_jobs=1`, `deterministic=True`, `force_row_wise=True`, `verbose=-1`, `subsample=1.0`, `colsample_bytree=1.0`. About 80 trees is enough.

## Interface

```python
def build_features(frame: pd.DataFrame) -> pd.DataFrame:
    ...

def run(seed: int = 0) -> dict:
    """Return test_index, y_true, and y_pred.

    test_index is the positional test index from prescribed_split, same order.
    y_true is yield_kg at those rows.
    y_pred is the booster's prediction, same order.
    """
```

## Constraints

- CPU only, one thread.
- `build_features` on the full generated table (10,000 rows) finishes in under 1.0 seconds.
- `run(0)` called twice returns identical `test_index` values and predictions within absolute tolerance `1e-6`.
- Test R^2 is at least 0.75.
