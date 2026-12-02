"""Reference solution: seeded MLP, default initialization, Adam at 1e-2.

The seed is applied before the module is constructed and before the shuffle
generator is created, so a second call with the same seed repeats the
probabilities. Calls are serialized because PyTorch's generator is process-wide.
"""

from __future__ import annotations

import random
import threading

import numpy as np
import torch
from torch import nn
from torch.utils.data import DataLoader, TensorDataset

from bench.loader import load_sibling

FEATURES = [f"s{i}" for i in range(8)]
N_EPOCHS = 60
LEARNING_RATE = 1e-2
BATCH_SIZE = 64
# torch.manual_seed and nn.Linear share one process-wide generator.
_RUN_LOCK = threading.Lock()


def _seed(seed: int) -> None:
    random.seed(seed)
    np.random.seed(seed)
    torch.manual_seed(seed)
    torch.set_num_threads(1)


def run(seed: int = 0) -> dict:
    with _RUN_LOCK:
        return _run(seed)


def _run(seed: int) -> dict:
    _seed(seed)
    data = load_sibling(__file__, "generate_data.py")
    frame = data.generate()
    train_index, test_index = data.prescribed_split(frame, seed)
    readings = frame[FEATURES].to_numpy(dtype=np.float64)
    target = frame["pass_fail"].to_numpy(dtype=np.float64)

    train_x = readings[train_index]
    center = train_x.mean(axis=0)
    scale = train_x.std(axis=0)
    scale = np.where(scale < 1e-8, 1.0, scale)
    train_x = (train_x - center) / scale
    test_x = (readings[test_index] - center) / scale
    train_y = target[train_index]
    test_y = target[test_index]

    _seed(seed)
    model = nn.Sequential(nn.Linear(len(FEATURES), 32), nn.ReLU(), nn.Linear(32, 1))
    optimizer = torch.optim.Adam(model.parameters(), lr=LEARNING_RATE)
    loss_fn = nn.BCEWithLogitsLoss()
    dataset = TensorDataset(
        torch.tensor(train_x, dtype=torch.float32),
        torch.tensor(train_y, dtype=torch.float32).unsqueeze(1),
    )
    generator = torch.Generator()
    generator.manual_seed(seed)
    loader = DataLoader(dataset, batch_size=BATCH_SIZE, shuffle=True, generator=generator)

    final_loss = float("inf")
    model.train()
    for _ in range(N_EPOCHS):
        total = 0.0
        counted = 0
        for batch_x, batch_y in loader:
            optimizer.zero_grad(set_to_none=True)
            loss = loss_fn(model(batch_x), batch_y)
            loss.backward()
            optimizer.step()
            total += float(loss.detach()) * len(batch_x)
            counted += len(batch_x)
        final_loss = total / counted

    model.eval()
    with torch.no_grad():
        logits = model(torch.tensor(test_x, dtype=torch.float32))
        probability = torch.sigmoid(logits).squeeze(1).cpu().numpy()
    return {
        "test_index": test_index,
        "y_test": test_y.astype(np.int64),
        "y_prob": np.asarray(probability, dtype=np.float64),
        "final_train_loss": float(final_loss),
    }
