"""ml-eval-bench harness.

Thread caps are set before NumPy and the gradient-boosting libraries load so
CPU runs stay single-threaded and repeatable.
"""

from __future__ import annotations

import os

os.environ.setdefault("OMP_NUM_THREADS", "1")
os.environ.setdefault("MKL_NUM_THREADS", "1")
os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")
os.environ.setdefault("NUMEXPR_NUM_THREADS", "1")

__version__ = "1.0.0"
