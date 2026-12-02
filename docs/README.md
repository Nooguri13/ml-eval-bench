# ml-eval-bench documentation

This is the documentation for the public benchmark. The repository root [README](../README.md) is the short tour. This file is the operating guide: how to install, how to run a grade, where the saved output lives, and how each task is judged.

Author: Sai Rithwik Nooguri.

## Install

Python 3.11 or newer. The pinned stack is CPU-only. PyTorch comes from the CPU wheel index listed in `requirements.txt`.

```bash
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

## Run

From the repository root:

```bash
python -m bench list
python -m bench run --all
python -m bench run --task temporal_leakage
python -m pytest
```

`python -m bench run --all` exits 0 only when every reference solution passes and every flawed solution fails with the failure codes named in its grader. Any other pattern exits 1.

A captured run is checked in at [output/bench_results.txt](../output/bench_results.txt). That file is the stdout of `python -m bench run --all` on the development CPU. Re-running the command regenerates the same pass/fail column. Two numbers can move between machines or processes: the unseeded inspection loss, and the wall time of the quadratic feature build. Both stay on the failing side of their caps (loss above 0.45, feature build above 1.0 seconds).

## What a task contains

Each directory under `tasks/` is one evaluation item.

| File | Role |
| --- | --- |
| `task.md` | Instructions a solver receives |
| `rubric.md` | Human pass/fail criteria. Same thresholds as the grader |
| `generate_data.py` | Deterministic synthetic table. `generate()` is what solutions call. Running the file writes `data/dataset.csv`, which is gitignored |
| `reference_solution.py` | Implementation that satisfies the rubric |
| `flawed_solution.py` | Hand-written miss. It still trains and still returns a number |
| `grader.py` | Calls `run(0)`, recomputes metrics, returns a `GradeResult` |

The grader does not trust a printed score. It recomputes from returned indices, probabilities, fold membership, scaled blocks, or the fitted model.

## Tasks

| Id | Library | Failure code | Instructions | Rubric |
| --- | --- | --- | --- | --- |
| `temporal_leakage` | scikit-learn | `temporal_leakage` | [task.md](../tasks/01_temporal_leakage/task.md) | [rubric.md](../tasks/01_temporal_leakage/rubric.md) |
| `preprocess_leakage` | scikit-learn | `preprocess_leakage` | [task.md](../tasks/02_preprocess_leakage/task.md) | [rubric.md](../tasks/02_preprocess_leakage/rubric.md) |
| `grouped_cv` | scikit-learn | `group_leakage` | [task.md](../tasks/03_grouped_cv/task.md) | [rubric.md](../tasks/03_grouped_cv/rubric.md) |
| `unstable_training` | PyTorch | `unstable_training` | [task.md](../tasks/04_unstable_training/task.md) | [rubric.md](../tasks/04_unstable_training/rubric.md) |
| `imbalance_metrics` | XGBoost | `metric_misuse` | [task.md](../tasks/05_imbalance_metrics/task.md) | [rubric.md](../tasks/05_imbalance_metrics/rubric.md) |
| `reproducibility` | LightGBM | `performance`, `reproducibility` | [task.md](../tasks/06_reproducibility/task.md) | [rubric.md](../tasks/06_reproducibility/rubric.md) |

## How a grade is decided

`GradeResult` lives in `bench/result.py`.

- `passed` is true only when `failure_codes` is empty.
- `failure_codes` are stable ids. A flawed submission must fail with exactly `EXPECTED_FAILURE_CODES`, in that order.
- `reasons` are the sentences in the results table.
- `metrics` are recomputed by the grader.

The runner prints `PASS` or `FAIL` when that contract holds. Anything else is `UNEXPECTED` and the process exits 1.

Checks that do not accept a self-report:

- Cancellation: permuting `tickets_next_14d` must leave test probabilities within `1e-6`. ROC-AUC above 0.90 also fails.
- Loan default: returned encodings and the scaled numeric block are compared with statistics fit on the training rows only. Logistic regression is refit on the returned matrix and must reproduce `y_prob`.
- Readmission: no `patient_id` may appear on both sides of a fold, every row is tested once, and each fold's training indices are exactly the rows outside that fold.
- Inspection MLP: recomputed accuracy at least 0.85, final training loss finite and below 0.45, and two `run(0)` calls agree within `1e-5`.
- Fraud: the fitted model's validation probabilities pick the threshold (precision at least 0.25, then highest recall). If no cutoff qualifies, the grade fails. `scale_pos_weight` must equal the fit-row class ratio. Test labels are not an input to that choice. Replacing held-out row features must not change the fitted model. `run(1)` must follow the same rules for seed 1. The headline metric is `average_precision`.
- Loan default: `run(1)` must use the seed-1 split. Training encodings leave each row out of its own category mean.
- Yield: `build_features` on the full table finishes in under 1.0 seconds, two `run(0)` calls match, and `test_index` equals `train_test_split(..., test_size=0.25, random_state=0)`.

Importing `bench` sets `OMP_NUM_THREADS`, `MKL_NUM_THREADS`, `OPENBLAS_NUM_THREADS`, and `NUMEXPR_NUM_THREADS` to `1`, including when those variables were already set higher.

## Adding a task

1. Create `tasks/NN_short_name/` with the six files in the table above.
2. `generate()` returns a deterministic frame and does not download data.
3. Solutions expose `run(seed: int = 0) -> dict` with every array the rubric needs.
4. `grader.py` defines `TASK_ID`, `TITLE`, `LIBRARY`, `EXPECTED_FAILURE_CODES`, and `grade(solution) -> GradeResult`.
5. The reference passes with no failure codes. The flawed solution fails with exactly `EXPECTED_FAILURE_CODES`.
6. `python -m bench run --all` discovers the directory with no registry edit.
7. Add a row to the root README and to the table in this file. Keep the rubric thresholds identical to the grader.
