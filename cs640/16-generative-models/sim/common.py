"""Shared pieces: the eight-petal garden (same recipe as the lecture film), seeded noise, export."""
import json, math
from pathlib import Path
import numpy as np
import torch

torch.set_num_threads(2)
HERE = Path(__file__).resolve().parent
DATA = HERE.parent / 'data'
DATA.mkdir(exist_ok=True)

# Eight radial Gaussian petals on a ring of radius 1.7 (videos/cs640/16-generative-models-v2/sim/garden.py)
K = 8
ANG = np.arange(K) * np.pi / 4
UNIT = np.stack([np.cos(ANG), np.sin(ANG)], 1)
CENTRES = 1.7 * UNIT
SR, ST = 0.33, 0.108  # radial and tangential standard deviations


def garden(n, rng, weights=None):
    w = np.full(K, 1 / K) if weights is None else np.asarray(weights) / np.sum(weights)
    k = rng.choice(K, size=n, p=w)
    u = rng.standard_normal((n, 2))
    perp = UNIT[:, ::-1] * [-1, 1]
    x = CENTRES[k] + u[:, :1] * SR * UNIT[k] + u[:, 1:] * ST * perp[k]
    return x.astype(np.float64), k


def covs():
    perp = UNIT[:, ::-1] * [-1, 1]
    return np.stack([SR**2 * np.outer(UNIT[k], UNIT[k]) + ST**2 * np.outer(perp[k], perp[k]) for k in range(K)])


def mixture_logpdf(x, a=1.0, weights=None):
    """log q(x) for the garden pushed through the diffusion kernel with retained signal a = alpha_t
    (a = 1 is the data itself): component k becomes N(sqrt(a) mu_k, a Sigma_k + (1 - a) I)."""
    w = np.full(K, 1 / K) if weights is None else np.asarray(weights) / np.sum(weights)
    S = a * covs() + (1 - a) * np.eye(2)
    out = []
    for k in range(K):
        d = x - math.sqrt(a) * CENTRES[k]
        Si = np.linalg.inv(S[k])
        q = np.einsum('ni,ij,nj->n', d, Si, d)
        out.append(np.log(w[k]) - 0.5 * q - 0.5 * np.log(np.linalg.det(S[k])) - np.log(2 * np.pi))
    out = np.stack(out, 1)
    m = out.max(1, keepdims=True)
    return (m + np.log(np.exp(out - m).sum(1, keepdims=True)))[:, 0]


def sector(x):
    """Nearest petal by angle (the sector a point falls in)."""
    return (x @ CENTRES.T).argmax(1)


def r(v, d=5):
    """Round for JSON."""
    a = np.asarray(v, dtype=np.float64)
    return np.round(a, d).tolist()


def weights_of(module):
    """Linear layers in order as {'W': out x in, 'b': out}."""
    out = []
    for m in module.modules():
        if isinstance(m, torch.nn.Linear):
            out.append({'W': r(m.weight.detach().numpy(), 5), 'b': r(m.bias.detach().numpy(), 5)})
    return out


def save(name, obj):
    p = DATA / name
    p.write_text(json.dumps(obj, separators=(',', ':')))
    print('wrote', p.relative_to(HERE.parent), f'{p.stat().st_size/1e3:.0f} kB')
