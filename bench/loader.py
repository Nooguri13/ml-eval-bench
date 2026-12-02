"""Load task modules by file path so each task folder stays self-contained."""

from __future__ import annotations

import importlib.util
import re
import sys
from pathlib import Path

_CACHE: dict[str, object] = {}


def load_module(path: Path):
    """Import ``path`` once and cache the module for this process."""

    resolved = path.resolve()
    key = str(resolved)
    cached = _CACHE.get(key)
    if cached is not None:
        return cached
    module_name = "benchmod_" + re.sub(r"[^0-9A-Za-z_]", "_", key)
    spec = importlib.util.spec_from_file_location(module_name, resolved)
    if spec is None or spec.loader is None:
        raise ImportError(f"cannot load module from {resolved}")
    module = importlib.util.module_from_spec(spec)
    sys.modules[module_name] = module
    spec.loader.exec_module(module)
    _CACHE[key] = module
    return module


def load_sibling(caller_file: str, filename: str):
    """Import a file that sits next to ``caller_file`` (usually ``__file__``)."""

    return load_module(Path(caller_file).resolve().with_name(filename))
