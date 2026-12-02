"""Grader return type shared by every task."""

from __future__ import annotations

from dataclasses import dataclass, field


@dataclass
class GradeResult:
    """Outcome of grading one submission.

    ``passed`` is true only when ``failure_codes`` is empty. Reasons are
    sentences a reviewer can read. Metrics are recomputed by the grader.
    """

    passed: bool
    failure_codes: list[str] = field(default_factory=list)
    reasons: list[str] = field(default_factory=list)
    metrics: dict[str, float | int | str] = field(default_factory=dict)

    def __post_init__(self) -> None:
        if self.passed and self.failure_codes:
            raise ValueError("a passing grade cannot carry failure codes")
        if not self.passed and not self.failure_codes:
            raise ValueError("a failing grade needs at least one failure code")
