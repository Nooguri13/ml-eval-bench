"""Discover tasks and grade the reference and flawed submissions."""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path

from bench.loader import load_module
from bench.result import GradeResult

TASKS_ROOT = Path(__file__).resolve().parent.parent / "tasks"


@dataclass(frozen=True)
class Task:
    task_id: str
    title: str
    library: str
    folder: Path
    expected_failure_codes: tuple[str, ...]


@dataclass
class Row:
    task_id: str
    solution: str
    status: str
    failure_codes: list[str]
    detail: str


def discover() -> list[Task]:
    tasks: list[Task] = []
    if not TASKS_ROOT.is_dir():
        return tasks
    for folder in sorted(path for path in TASKS_ROOT.iterdir() if path.is_dir()):
        grader_path = folder / "grader.py"
        if not grader_path.is_file():
            continue
        grader = load_module(grader_path)
        tasks.append(
            Task(
                task_id=str(grader.TASK_ID),
                title=str(grader.TITLE),
                library=str(grader.LIBRARY),
                folder=folder,
                expected_failure_codes=tuple(grader.EXPECTED_FAILURE_CODES),
            )
        )
    ids = [task.task_id for task in tasks]
    if len(ids) != len(set(ids)):
        raise RuntimeError(f"duplicate task ids: {ids}")
    return tasks


def task_by_id(task_id: str) -> Task:
    matches = [
        task
        for task in discover()
        if task.task_id == task_id or task.folder.name == task_id
    ]
    if not matches:
        known = ", ".join(task.task_id for task in discover()) or "(none)"
        raise KeyError(f"unknown task {task_id!r}. known tasks: {known}")
    return matches[0]


def _error_result(exc: Exception) -> GradeResult:
    return GradeResult(
        passed=False,
        failure_codes=["error"],
        reasons=[f"{type(exc).__name__}: {exc}"],
        metrics={},
    )


def _grade_solution(task: Task, solution_name: str) -> GradeResult:
    try:
        grader = load_module(task.folder / "grader.py")
        solution = load_module(task.folder / f"{solution_name}_solution.py")
    except Exception as exc:  # noqa: BLE001 — a broken import is a failed grade
        return _error_result(exc)
    try:
        result = grader.grade(solution)
    except Exception as exc:  # noqa: BLE001 — a crashed submission is a failed grade
        return _error_result(exc)
    if not isinstance(result, GradeResult):
        raise TypeError(f"{task.task_id} grader returned {type(result).__name__}")
    return result


def _format_metrics(metrics: dict) -> str:
    parts: list[str] = []
    for key, value in metrics.items():
        if isinstance(value, float):
            parts.append(f"{key}={value:.3f}")
        else:
            parts.append(f"{key}={value}")
    return " ".join(parts)


def _detail(result: GradeResult) -> str:
    if result.passed:
        return _format_metrics(result.metrics) or "ok"
    head = ",".join(result.failure_codes)
    body = "; ".join(result.reasons)
    return f"{head}: {body}" if body else head


def _status(task: Task, solution_name: str, result: GradeResult) -> str:
    if solution_name == "reference":
        expected_pass = result.passed and result.failure_codes == []
        return "PASS" if expected_pass else "UNEXPECTED"
    expected = list(task.expected_failure_codes)
    failed_as_intended = (not result.passed) and result.failure_codes == expected
    return "FAIL" if failed_as_intended else "UNEXPECTED"


def grade_task(task: Task) -> list[Row]:
    rows: list[Row] = []
    for solution_name in ("reference", "flawed"):
        result = _grade_solution(task, solution_name)
        rows.append(
            Row(
                task_id=task.task_id,
                solution=solution_name,
                status=_status(task, solution_name, result),
                failure_codes=list(result.failure_codes),
                detail=_detail(result),
            )
        )
    return rows


def run_tasks(tasks: list[Task]) -> list[Row]:
    rows: list[Row] = []
    for task in tasks:
        rows.extend(grade_task(task))
    return rows


def exit_code(rows: list[Row]) -> int:
    if not rows:
        return 1
    return 0 if all(row.status in {"PASS", "FAIL"} for row in rows) else 1


def _wrap(text: str, width: int) -> list[str]:
    if len(text) <= width:
        return [text]
    lines: list[str] = []
    current = ""
    for word in text.split(" "):
        piece = word if not current else f"{current} {word}"
        if len(piece) <= width:
            current = piece
            continue
        if current:
            lines.append(current)
        current = word
    if current:
        lines.append(current)
    return lines or [""]


def render_table(rows: list[Row]) -> str:
    header = ["task", "solution", "result", "detail"]
    identities = [[row.task_id, row.solution, row.status] for row in rows]
    widths = [
        max(len(header[col]), *(len(row[col]) for row in identities))
        for col in range(3)
    ]
    detail_width = 88

    def emit(cells: list[str], detail_lines: list[str]) -> list[str]:
        first = "  ".join(
            cell.ljust(width) for cell, width in zip(cells, widths)
        )
        pad = " " * (sum(widths) + 2 * len(widths))
        rendered = [f"{first}  {detail_lines[0]}".rstrip()]
        rendered.extend(f"{pad}{extra}".rstrip() for extra in detail_lines[1:])
        return rendered

    lines = emit(header, ["detail"])
    lines.append("  ".join("-" * width for width in widths) + "  " + "-" * len("detail"))
    for row in rows:
        lines.extend(
            emit(
                [row.task_id, row.solution, row.status],
                _wrap(row.detail, detail_width),
            )
        )
    return "\n".join(lines)


def summary(rows: list[Row]) -> str:
    reference = [row for row in rows if row.solution == "reference"]
    flawed = [row for row in rows if row.solution == "flawed"]
    ref_ok = sum(row.status == "PASS" for row in reference)
    flaw_ok = sum(row.status == "FAIL" for row in flawed)
    return (
        f"reference passed: {ref_ok}/{len(reference)}\n"
        f"flawed failed as intended: {flaw_ok}/{len(flawed)}"
    )
