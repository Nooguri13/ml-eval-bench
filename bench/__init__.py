"""ml-eval-bench harness.

Thread caps are forced to one when this package is imported. Existing values
are overwritten. ``setdefault`` would leave a caller-provided value above 1
in place, and the native libraries would keep using it.
"""

from __future__ import annotations

import os

_THREAD_VARS = (
    "OMP_NUM_THREADS",
    "MKL_NUM_THREADS",
    "OPENBLAS_NUM_THREADS",
    "NUMEXPR_NUM_THREADS",
)
for _name in _THREAD_VARS:
    os.environ[_name] = "1"

# Libraries already imported in this process read the old value at load time.
# Hold the limiter for the life of the process so those pools drop to one thread.
try:
    from threadpoolctl import threadpool_limits
except ImportError:  # pragma: no cover - sklearn always installs threadpoolctl
    _thread_limits = None
else:
    _thread_limits = threadpool_limits(limits=1)
    _thread_limits.__enter__()

__version__ = "1.0.0"
