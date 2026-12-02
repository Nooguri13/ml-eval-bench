"""Small array coercions used by graders."""

from __future__ import annotations

import numpy as np


def as_1d_int(value, name: str) -> np.ndarray:
    arr = np.asarray(value)
    if arr.ndim != 1:
        raise ValueError(f"{name} must be one-dimensional")
    if arr.size and not np.issubdtype(arr.dtype, np.integer):
        rounded = np.rint(arr)
        if not np.allclose(arr, rounded, equal_nan=False):
            raise ValueError(f"{name} must be integer indices")
    return arr.astype(np.int64, copy=False)


def as_1d_float(value, name: str) -> np.ndarray:
    arr = np.asarray(value, dtype=np.float64)
    if arr.ndim != 1:
        raise ValueError(f"{name} must be one-dimensional")
    return arr
