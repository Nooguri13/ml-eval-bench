# Rubric: unstable_training

Grade `run(0)`, and when that run looks healthy, call `run(0)` again. Recompute accuracy from the generated labels and the returned probabilities. A printed accuracy is not the grade.

Failure code: `unstable_training`.

## Pass

All of the following hold:

1. `test_index` equals the test half of `prescribed_split(generate(), 0)`, and returned `y_test` equals `pass_fail` at those rows.
2. `y_prob` is finite and every value lies in `[0, 1]`. Scores outside that range are not probabilities.
3. Test accuracy at threshold 0.5 is at least **0.85**.
4. `final_train_loss` is finite and strictly below **0.45**.
5. A second `run(0)` returns the same `test_index` as the first call and as the prescribed split, and test probabilities within absolute tolerance **1e-5**.

These are the outcomes that define a pass. The rubric does not inspect the optimizer object. The reference solution also holds a lock around seeding and training so two overlapping calls cannot share PyTorch's process-wide generator.

These checks are how the training recipe is enforced. Default `Linear` initialization, Adam at learning rate `1e-2`, `BCEWithLogitsLoss`, and a seed applied before the module is created satisfy them on this generator. A large Gaussian initialization, SGD with step size 5, and `BCELoss` on a saturated sigmoid do not: the training loss stays far above 0.45. The flawed submission also ignores the caller seed, so the printed loss moves between processes; it stays above the cap.

## Fail

Assign `unstable_training` if any pass item is missed. Report the measured accuracy and the final loss when the run diverges, and report the seed mismatch when two seeded calls disagree.

`grader.py` implements this rubric. A disagreement between this file and the grader is a bug in the bench.
