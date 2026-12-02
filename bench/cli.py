"""Command line entry for the bench."""

from __future__ import annotations

import argparse
import sys

from bench.runner import discover, exit_code, render_table, run_tasks, summary, task_by_id


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="bench",
        description="Grade reference and flawed solutions for the ML engineering bench.",
    )
    sub = parser.add_subparsers(dest="command", required=True)

    list_parser = sub.add_parser("list", help="List tasks")
    list_parser.set_defaults(command="list")

    run_parser = sub.add_parser("run", help="Grade one task or every task")
    run_parser.add_argument(
        "--all",
        action="store_true",
        help="Grade every task",
    )
    run_parser.add_argument(
        "--task",
        default=None,
        help="Grade a single task id (for example temporal_leakage)",
    )
    return parser


def main(argv: list[str] | None = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)
    if args.command == "list":
        tasks = discover()
        if not tasks:
            print("no tasks found")
            return 1
        for task in tasks:
            print(f"{task.task_id:24}  {task.library:16}  {task.title}")
        return 0

    if args.all and args.task:
        parser.error("pass either --all or --task, not both")
    if not args.all and not args.task:
        parser.error("pass --all or --task")

    if args.task:
        try:
            tasks = [task_by_id(args.task)]
        except KeyError as exc:
            print(str(exc), file=sys.stderr)
            return 2
    else:
        tasks = discover()
        if not tasks:
            print("no tasks found", file=sys.stderr)
            return 1

    rows = run_tasks(tasks)
    print(render_table(rows))
    print(summary(rows))
    return exit_code(rows)
