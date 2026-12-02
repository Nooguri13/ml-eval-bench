"""Flawed submission: huge Gaussian initialization and an unstable loss.

Weights are drawn from N(0, 8), the seed argument is ignored, and the loss is
BCE on a sigmoid. Those logits saturate, so the loss stays large under SGD
with step size 5.
"""

from __future__ import annotations

import math

import numpy as np
import torch
from torch import nn
from torch.utils.data import DataLoader, TensorDataset

from bench.loader import load_sibling

FEATURES = [f"s{i}" for i in range(8)]
N_EPOCHS = 25
LEARNING_RATE = 5.0
BATCH_SIZE = 64


def run(seed: int = 0) -> dict:
    del seed  # the submission never applies the seed
    torch.set_num_threads(1)
    data = load_sibling(__file__, "generate_data.py")
    frame = data.generate()
    train_index, test_index = data.prescribed_split(frame, 0)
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

    model = nn.Sequential(nn.Linear(len(FEATURES), 32), nn.ReLU(), nn.Linear(32, 1))
    for layer in model:
        if isinstance(layer, nn.Linear):
            nn.init.normal_(layer.weight, mean=0.0, std=8.0)
            nn.init.normal_(layer.bias, mean=0.0, std=8.0)
    optimizer = torch.optim.SGD(model.parameters(), lr=LEARNING_RATE)
    loss_fn = nn.BCELoss()
    dataset = TensorDataset(
        torch.tensor(train_x, dtype=torch.float32),
        torch.tensor(train_y, dtype=torch.float32).unsqueeze(1),
    )
    loader = DataLoader(dataset, batch_size=BATCH_SIZE, shuffle=True)

    final_loss = float("inf")
    model.train()
    for _ in range(N_EPOCHS):
        total = 0.0
        counted = 0
        for batch_x, batch_y in loader:
            optimizer.zero_grad(set_to_none=True)
            probabilities = torch.sigmoid(model(batch_x))
            loss = loss_fn(probabilities, batch_y)
            loss.backward()
            optimizer.step()
            total += float(loss.detach()) * len(batch_x)
            counted += len(batch_x)
        final_loss = total / max(counted, 1)
        if not math.isfinite(final_loss):
            break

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
