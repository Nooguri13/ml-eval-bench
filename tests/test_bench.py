"""Grader calibration: reference passes, flawed fails for the named reason."""

from __future__ import annotations

import os
import subprocess
import sys
from pathlib import Path

import pandas as pd
import pytest

from bench.loader import load_module
from bench.runner import Task, _grade_solution, discover, grade_task

ROOT = Path(__file__).resolve().parent.parent
TASKS = discover()


@pytest.fixture(scope="session")
def graded():
    return {task.task_id: grade_task(task) for task in TASKS}


def test_tasks_discovered():
    assert len(TASKS) == 6
    assert [task.task_id for task in TASKS] == [
        "temporal_leakage",
        "preprocess_leakage",
        "grouped_cv",
        "unstable_training",
        "imbalance_metrics",
        "reproducibility",
    ]


@pytest.mark.parametrize("task", TASKS, ids=lambda task: task.task_id)
def test_layout(task):
    required = [
        "task.md",
        "rubric.md",
        "generate_data.py",
        "reference_solution.py",
        "flawed_solution.py",
        "grader.py",
    ]
    for name in required:
        assert (task.folder / name).is_file(), name
    rubric = (task.folder / "rubric.md").read_text(encoding="utf-8")
    instructions = (task.folder / "task.md").read_text(encoding="utf-8")
    for code in task.expected_failure_codes:
        assert code in rubric
    assert "def run" in instructions


@pytest.mark.parametrize("task", TASKS, ids=lambda task: task.task_id)
def test_generator_is_deterministic(task):
    module = load_module(task.folder / "generate_data.py")
    first = module.generate()
    second = module.generate()
    pd.testing.assert_frame_equal(first, second)
    assert len(first) >= 1000


@pytest.mark.parametrize("task", TASKS, ids=lambda task: task.task_id)
def test_reference_passes(task, graded):
    reference = next(row for row in graded[task.task_id] if row.solution == "reference")
    assert reference.status == "PASS", reference.detail


@pytest.mark.parametrize("task", TASKS, ids=lambda task: task.task_id)
def test_flawed_fails_for_intended_reason(task, graded):
    flawed = next(row for row in graded[task.task_id] if row.solution == "flawed")
    assert flawed.status == "FAIL", flawed.detail
    assert flawed.failure_codes == list(task.expected_failure_codes)


def test_import_error_becomes_a_failed_grade(tmp_path):
    folder = tmp_path / "broken"
    folder.mkdir()
    (folder / "grader.py").write_text("raise RuntimeError('grader import failed')\n", encoding="utf-8")
    (folder / "reference_solution.py").write_text("def run(seed=0):\n    return {}\n", encoding="utf-8")
    task = Task(
        task_id="broken",
        title="broken",
        library="none",
        folder=folder,
        expected_failure_codes=("error",),
    )
    result = _grade_solution(task, "reference")
    assert result.passed is False
    assert result.failure_codes == ["error"]
    assert result.reasons[0].startswith("RuntimeError:")


def test_thread_caps_overwrite_existing_environment():
    env = os.environ.copy()
    for name in (
        "OMP_NUM_THREADS",
        "MKL_NUM_THREADS",
        "OPENBLAS_NUM_THREADS",
        "NUMEXPR_NUM_THREADS",
    ):
        env[name] = "8"
    completed = subprocess.run(
        [
            sys.executable,
            "-c",
            "import bench, os; "
            "print(os.environ['OMP_NUM_THREADS']); "
            "print(os.environ['OPENBLAS_NUM_THREADS'])",
        ],
        cwd=ROOT,
        env=env,
        check=False,
        capture_output=True,
        text=True,
    )
    assert completed.returncode == 0, completed.stderr
    assert completed.stdout.splitlines() == ["1", "1"]


def test_list_command():
    completed = subprocess.run(
        [sys.executable, "-m", "bench", "list"],
        cwd=ROOT,
        check=False,
        capture_output=True,
        text=True,
    )
    assert completed.returncode == 0, completed.stderr
    for task in TASKS:
        assert task.task_id in completed.stdout


def test_cli_run_all():
    completed = subprocess.run(
        [sys.executable, "-m", "bench", "run", "--all"],
        cwd=ROOT,
        check=False,
        capture_output=True,
        text=True,
        timeout=300,
    )
    assert completed.returncode == 0, completed.stdout + "\n" + completed.stderr
    assert "reference passed: 6/6" in completed.stdout
    assert "flawed failed as intended: 6/6" in completed.stdout
