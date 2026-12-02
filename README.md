# ml-eval-bench

A small, runnable benchmark of ML engineering tasks. Each task is a self-contained evaluation item: instructions a solver would receive, a deterministic synthetic dataset, a reference solution, a flawed submission, an automated grader, and a human rubric with the same pass/fail rules.

Sai Rithwik Nooguri built this as a public work sample for ML engineering evaluation, including the kind of contractor work described by micro1's AI Trainer (ML Engineering) role: writing realistic tasks, reference solutions, and rubrics, and recognizing failures in model-written training code. The flawed submissions are hand-written examples of those failures. They are not transcripts of a particular model.

The stack is CPU-only and pinned: scikit-learn, XGBoost, LightGBM, and PyTorch. A full grade finishes in well under a minute after install.

Documentation: [docs/README.md](docs/README.md). Saved grader output: [output/bench_results.txt](output/bench_results.txt).

## Tasks

| Task | What the solver is asked to do | Failure the flawed submission commits | Library |
| --- | --- | --- | --- |
| `temporal_leakage` | Predict 14-day cancellation from a future holdout, using only columns known at `as_of_date` | Trains on `tickets_next_14d`, which counts tickets opened after the prediction time. Permuting that column moves test probabilities by 0.939, and ROC-AUC goes to 1.000 | scikit-learn |
| `preprocess_leakage` | Mean-encode `employer_id` and scale numerics on the training split only | Fits the target means and `StandardScaler` on the full table, then splits. Test encodings disagree with training-split means (max abs diff 0.667) and the scaled block disagrees with a training-only scaler (max abs diff 0.028) | scikit-learn |
| `grouped_cv` | Five-fold out-of-fold scores for hospital readmission, with no patient on both sides of a fold | Shuffled `KFold` over visits. All 1500 test rows share a `patient_id` with the training side of their fold | scikit-learn |
| `unstable_training` | A seeded PyTorch MLP: default `Linear` init, `BCEWithLogitsLoss`, Adam at `1e-2` | `N(0, 8)` initialization, `BCELoss` on a saturated sigmoid, SGD with step size 5, caller seed ignored. The loss stays above 0.45 (one run: 21.3) and this draw's test accuracy was 0.779 | PyTorch |
| `imbalance_metrics` | Fraud model reported with average precision. Threshold maximizes validation recall at precision ≥ 0.25, with `scale_pos_weight` set | Selects the threshold that maximizes accuracy on the test labels and reports accuracy. That cutoff is not the validation rule (threshold 0.05), and positive-class recall is 0.294. The reference reaches recall 0.873 and average precision 0.513 | XGBoost |
| `reproducibility` | Seeded LightGBM regression. Center four columns with a vectorized subtraction. Two `run(0)` calls must match | Recomputes each column sum in a Python loop once per row, and draws an unseeded permutation. Feature build took 4.2s against a 1.0s limit (reference: 0.001s). The two calls disagree | LightGBM |

Reference metrics on the fixed generators: cancellation ROC-AUC 0.776, default ROC-AUC 0.808, readmission out-of-fold ROC-AUC 0.804, inspection accuracy 0.929 with training loss 0.126, fraud recall 0.873 and average precision 0.513, yield R² 0.945.

The unseeded inspection run does not print the same loss twice. It stays above the 0.45 cap, which is what the grader requires. Feature-build time moves a little with the machine; on the development CPU the quadratic build was about four times the limit.

## Quick start

Python 3.11 or newer. The commands below were run on Python 3.12. PyTorch is the CPU wheel; `requirements.txt` points pip at that index.

```bash
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt

python -m bench list
python -m bench run --all
python -m bench run --task temporal_leakage
pytest
```

`python -m bench run --all` exits 0 when every reference solution passes and every flawed solution fails with the failure codes named in its grader. Any other pattern exits 1. GitHub Actions (`.github/workflows/ci.yml`) installs the pinned requirements, runs `pytest`, and runs the full grade.

Each `generate_data.py` can also be executed directly. It writes `tasks/<task>/data/dataset.csv`. That directory is gitignored. Graders and solutions call `generate()` in memory, so the suite does not need the CSV and does not download data.

## How grading works

`python -m bench run` discovers every directory under `tasks/` that contains a `grader.py`. For each task it loads `reference_solution.py` and `flawed_solution.py` and calls `grade(solution)`.

A grader calls `run(0)`, then recomputes the decision from the generated table and the arrays the submission returns: indices, probabilities, hard predictions, fold membership, scaled numeric blocks, or employer encodings. Printed scores are not the grade. A declared feature list or a reported sample count is not evidence that the fitted model used those inputs. Where a submission must name its headline metric (`average_precision`), the grader checks the string and checks that the reported number matches the recomputed one.

Each grader returns a `GradeResult`:

- `passed` is true only when `failure_codes` is empty.
- `failure_codes` are stable ids (`temporal_leakage`, `preprocess_leakage`, `group_leakage`, `unstable_training`, `metric_misuse`, `performance`, `reproducibility`).
- `reasons` are the sentences in the results table.
- `metrics` are the recomputed numbers.

The runner's `result` column is `PASS` or `FAIL` only when the outcome matches the contract: the reference passes with no codes, and the flawed submission fails with exactly `EXPECTED_FAILURE_CODES`, in that order. Anything else is `UNEXPECTED` and the process exits 1. That includes a flawed submission that fails for a different reason, and a reference that fails.

`rubric.md` states the same thresholds in prose. `grader.py` is the executable copy. A disagreement between them is a bug in the bench.

## Sample results

This is the contract the runner enforces. Numbers are from one CPU run of `python -m bench run --all`.

| Task | Solution | Result | Evidence |
| --- | --- | --- | --- |
| temporal_leakage | reference | PASS | ROC-AUC 0.776, inside [0.70, 0.90] |
| temporal_leakage | flawed | FAIL `temporal_leakage` | Permuting `tickets_next_14d` moves probabilities by 0.939; ROC-AUC 1.000 |
| preprocess_leakage | reference | PASS | ROC-AUC 0.808; scaled block matches a training-only scaler |
| preprocess_leakage | flawed | FAIL `preprocess_leakage` | Encoding max abs diff 0.667; scaled block max abs diff 0.028 |
| grouped_cv | reference | PASS | 0 overlapping rows; out-of-fold ROC-AUC 0.804 |
| grouped_cv | flawed | FAIL `group_leakage` | 1500 test rows share a patient with their training fold |
| unstable_training | reference | PASS | Accuracy 0.929; final train loss 0.126 |
| unstable_training | flawed | FAIL `unstable_training` | Loss above 0.45 (one draw: 21.250) and accuracy 0.779 |
| imbalance_metrics | reference | PASS | Recall 0.873; average precision 0.513 |
| imbalance_metrics | flawed | FAIL `metric_misuse` | Primary metric `accuracy`; predictions are not the validation rule; recall 0.294 |
| reproducibility | reference | PASS | Feature build 0.001s; R² 0.945; two calls match |
| reproducibility | flawed | FAIL `performance`, `reproducibility` | Feature build ~4.2s; two calls disagree; test index is not the seeded holdout |

```
reference passed: 6/6
flawed failed as intended: 6/6
```

## Evaluation methodology

Each item has three layers.

1. **Task instructions** (`task.md`) state the decision the solver is allowed to make: which columns exist at prediction time, what the split unit is, which metric matches the decision, and which training conditions are in bounds.
2. **A human rubric** (`rubric.md`) turns those instructions into pass/fail checks a reviewer can apply with a calculator and the returned arrays. The thresholds match the grader.
3. **An automated grader** recomputes those checks. A submission cannot pass by printing a score.

The paired solutions validate the grader. The reference solution is a direct implementation of the instructions. The flawed solution is a pipeline that still trains and still emits a number, and that misses the decision the task asked for. A grader is accepted in this repo when the reference passes and the flawed submission fails on the named failure code. That is a check on the grader.

Several tasks grade the split or the preprocessor directly, because a leaked score is not the only trace of the bug:

- Temporal holdout indices must equal the prescribed future split. The grader also permutes `tickets_next_14d` and requires the test probabilities to stay within `1e-6`. ROC-AUC above 0.90 is a further signal: the allowed columns on this generator do not reach it.
- Employer encodings are compared to training-split target means with absolute tolerance `1e-8`. The returned scaled numeric block is compared to a `StandardScaler` fit on the training rows only, and logistic regression is refit on that returned matrix to confirm it is what produced `y_prob`.
- Grouped folds are checked for patient overlap and for covering each row once. The out-of-fold AUC floor only rejects a model that did not fit.
- The inspection MLP is graded on recomputed accuracy, a finite loss under 0.45, and agreement of two `run(0)` calls within `1e-5`. Those outcomes are how the learning rate, initialization, and seed are enforced.
- Fraud decisions are graded on recall, average precision, and the metric name. The hard predictions must be the validation rule (precision at least 0.25, then highest recall) applied to the fitted model's own probabilities. Accuracy is available to the submission and is the wrong objective, including when the cutoff is chosen on the test labels.
- The yield task times `build_features` on the generated table, compares two seeded runs, and requires `test_index` to equal `train_test_split(..., test_size=0.25, random_state=0)`. R² is recomputed from `yield_kg` at that holdout.

Data generators use `numpy.random.Generator` with seed 0. Estimators take `random_state` or `manual_seed` from `run(seed)`. Native libraries are pinned to one thread (`n_jobs=1`, `torch.set_num_threads(1)`, and `bench` overwrites `OMP_NUM_THREADS`, `MKL_NUM_THREADS`, `OPENBLAS_NUM_THREADS`, and `NUMEXPR_NUM_THREADS` to `1` on import). The reproducibility task checks seeding directly.

Scope of the bench, so the results stay easy to read:

- The tables are synthetic and small. They are built to expose one failure mode each.
- Each flawed submission plants one defect class. The reproducibility task plants two, and the grader reports both codes.
- Thresholds are fixed for these generators and written down in the rubrics. A change to a generator has to come with a rubric change.
- The graders are public, in the same repo as the solutions. They are worked examples of how a hidden test would be specified, not a hidden test.

## Adding a task

1. Create `tasks/NN_short_name/` with `task.md`, `rubric.md`, `generate_data.py`, `reference_solution.py`, `flawed_solution.py`, and `grader.py`.
2. `generate()` returns a deterministic `DataFrame` and does not download data. A `main()` that writes `data/dataset.csv` is enough for local inspection.
3. The solution modules expose `run(seed: int = 0) -> dict`. Put every array the rubric needs in that dict (indices, probabilities, fold membership, preprocessor statistics).
4. `grader.py` defines `TASK_ID`, `TITLE`, `LIBRARY`, `EXPECTED_FAILURE_CODES`, and `grade(solution) -> GradeResult`. Append failure codes in the order listed in `EXPECTED_FAILURE_CODES`. Recompute metrics from the generated data. Catching a crash is the runner's job: an exception becomes failure code `error`.
5. The reference solution passes with an empty failure list. The flawed solution fails with exactly `EXPECTED_FAILURE_CODES`.
6. `python -m bench run --all` picks the directory up with no registry edit. The tests in `tests/test_bench.py` discover tasks the same way.
7. Add a row to the task table in this README, and keep `rubric.md` and the grader thresholds identical.

## Layout

```
docs/README.md          operating guide
output/bench_results.txt
                        captured stdout of python -m bench run --all
bench/                  runner, CLI, GradeResult
tasks/<NN_name>/
  task.md               instructions for the solver
  rubric.md             human pass/fail criteria
  generate_data.py      deterministic table
  reference_solution.py
  flawed_solution.py
  grader.py
tests/test_bench.py
requirements.txt
.github/workflows/ci.yml
```

## License

MIT. See [LICENSE](LICENSE).
