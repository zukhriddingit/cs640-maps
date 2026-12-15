"""Autoencoder and VAE on 12 x 12 pictures of single petals (the garden's petals drawn as images).

Each picture is one petal: an elongated blob pointing along one of the eight petal directions,
with jittered angle, distance and size. 144 pixels go through a 2-number bottleneck.
Three models share one architecture and differ only in the KL weight of the loss
    loss = reconstruction (binary cross-entropy over pixels) + beta * KL(q(z|x) || N(0, I))
  beta = 0  : plain autoencoder (deterministic, the encoder's mean is the code)
  beta = 1  : the standard VAE (maximises the ELBO)
  beta = 6  : over-regularised (KL dominates; codes crowd the origin and decodings blur)
Run from maps/: ../.venv/bin/python cs640/16-generative-models/sim/vae.py
"""
import math
import numpy as np
import torch
from torch import nn
from common import r, weights_of, save, K

torch.manual_seed(160)
rng = np.random.default_rng(160)
S = 12
yy, xx = np.mgrid[0:S, 0:S] + .5
cx = cy = S / 2


def petals(n):
    k = rng.integers(K, size=n)
    ang = k * np.pi / 4 + rng.normal(0, .09, n)
    rad = rng.uniform(2.6, 3.5, n)
    sr = rng.uniform(1.3, 1.9, n)
    st = rng.uniform(.65, .85, n)
    u = np.stack([np.cos(ang), -np.sin(ang)], 1)  # image y grows downward; angle counter-clockwise
    px, py = cx + rad * u[:, 0], cy + rad * u[:, 1]
    dx, dy = xx[None] - px[:, None, None], yy[None] - py[:, None, None]
    a = dx * u[:, 0, None, None] + dy * u[:, 1, None, None]
    b = -dx * u[:, 1, None, None] + dy * u[:, 0, None, None]
    img = np.exp(-.5 * ((a / sr[:, None, None]) ** 2 + (b / st[:, None, None]) ** 2))
    return img.reshape(n, S * S).clip(0, 1), k


Xtr, Ktr = petals(6000)
Xte, Kte = petals(400)
X = torch.tensor(Xtr, dtype=torch.float32)


class VAE(nn.Module):
    def __init__(s):
        super().__init__()
        s.enc = nn.Sequential(nn.Linear(S * S, 64), nn.ReLU(), nn.Linear(64, 32), nn.ReLU(), nn.Linear(32, 4))
        s.dec = nn.Sequential(nn.Linear(2, 32), nn.ReLU(), nn.Linear(32, 64), nn.ReLU(), nn.Linear(64, S * S))

    def forward(s, x, sample=True):
        h = s.enc(x)
        mu, logvar = h[:, :2], h[:, 2:]
        z = mu + torch.exp(.5 * logvar) * torch.randn_like(mu) if sample else mu
        return torch.sigmoid(s.dec(z)), mu, logvar


def train(beta, steps=4000):
    torch.manual_seed(161)
    m = VAE()
    opt = torch.optim.Adam(m.parameters(), lr=2e-3)
    for i in range(steps):
        xb = X[torch.randint(len(X), (128,))]
        y, mu, lv = m(xb, sample=beta > 0)
        rec = nn.functional.binary_cross_entropy(y, xb, reduction='sum') / len(xb)
        kl = (-.5 * (1 + lv - mu ** 2 - lv.exp()).sum(1)).mean()
        loss = rec + beta * kl
        opt.zero_grad(); loss.backward(); opt.step()
    with torch.no_grad():
        xt = torch.tensor(Xte, dtype=torch.float32)
        y, mu, lv = m(xt, sample=False)
        rec = nn.functional.binary_cross_entropy(y, xt, reduction='sum').item() / len(xt)
        kl = (-.5 * (1 + lv - mu ** 2 - lv.exp()).sum(1)).mean().item()
        # decode prior samples: how many look like a petal at all (peak pixel above .5)?
        zs = torch.randn(2000, 2)
        ys = torch.sigmoid(m.dec(zs))
        sharp = (ys.max(1).values > .5).float().mean().item()
        spread = mu.abs().max().item()
    print(f'beta {beta}: test reconstruction {rec:.2f} nats, KL {kl:.2f}, prior samples with a clear petal {sharp:.2f}, |mu| max {spread:.1f}')
    return m, dict(beta=beta, rec=rec, kl=kl, sharp=sharp, spread=spread)


models = []
refs = []
xin = torch.tensor(Xte[:3], dtype=torch.float32)
for beta in (0, 1, 6):
    m, stats = train(beta)
    with torch.no_grad():
        h = m.enc(xin)
        yz = torch.sigmoid(m.dec(torch.tensor([[0., 0.], [1., -1.], [-2, .5]])))
    models.append(dict(**stats, enc=weights_of(m.enc), dec=weights_of(m.dec)))
    refs.append(dict(h=r(h.numpy(), 5), dec=r(yz.numpy()[:, ::17], 5)))
assert models[0]['spread'] > 2 * models[1]['spread'], 'the plain autoencoder should spread its codes far beyond the prior'
assert models[1]['sharp'] > models[0]['sharp'] and models[1]['sharp'] > models[2]['sharp']
assert models[2]['kl'] < models[1]['kl'] and models[2]['rec'] > models[1]['rec']
save('vae.json', dict(size=S, test=r(Xte[:120], 3), testk=Kte[:120].tolist(), models=models, ref=refs))
