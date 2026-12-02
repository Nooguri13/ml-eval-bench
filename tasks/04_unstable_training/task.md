# Task: pass/fail inspection with a small MLP

Eight sensor readings predict `pass_fail`. Fit a PyTorch MLP on CPU. The run must converge, and calling it twice with the same seed must return the same test probabilities.

## Data

Call `generate()` and `prescribed_split(df, seed)` in `generate_data.py`. The split is a stratified 80/20 holdout with `random_state=seed`.

| Column | Role |
| --- | --- |
| `s0` … `s7` | Sensor readings. |
| `pass_fail` | Binary target. |

Running the module as a script writes `data/dataset.csv`. The solution should call `generate()` in memory.

## Training

- Standardize the sensors with the training mean and standard deviation. Apply that same transform to the test rows.
- Architecture: `Linear(8, 32)`, `ReLU`, `Linear(32, 1)`. Leave the default `Linear` initialization in place.
- Loss: `BCEWithLogitsLoss`. Optimizer: Adam, learning rate `1e-2`.
- 60 epochs, batch size 64, shuffled with a `torch.Generator` seeded with `seed`.
- Before the module is created, seed the `random` module, NumPy, and PyTorch with `seed`. Set `torch.set_num_threads(1)`.
- CPU only. Do not move the module to CUDA.

## Interface

```python
def run(seed: int = 0) -> dict:
    """Return:

    test_index: positional test indices from prescribed_split
    y_test: labels for those rows
    y_prob: P(pass_fail = 1) after a sigmoid, same order as test_index
    final_train_loss: mean training loss over the last epoch
    """
```

## Constraints

- `y_prob` is a probability: every value is finite and inside `[0, 1]`.
- Test accuracy at the 0.5 threshold is at least 0.85.
- The last-epoch training loss is finite and below 0.45.
- `run(0)` and a second `run(0)` return the same `test_index` and test probabilities within absolute tolerance `1e-5`.

The grade is the outcomes above. Two calls are serialized inside the reference solution because PyTorch seeding uses one process-wide generator.
