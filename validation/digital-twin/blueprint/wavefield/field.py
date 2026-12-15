"""Exploratory 2-D scalar acoustic FDTD; never a calibrated room result."""
from pathlib import Path
import math
import sys
import numpy as np

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT.parent))
from geometry import at, parse

C = 343.0
DX = .02
FRAME_DT = .00025
SUBSTEPS = 8
DT = FRAME_DT / SUBSTEPS
FRAMES = 161
SOURCE_PEAK_S = .003
SOURCE_HZ = 420.0


def grid(size, dx):
    if not all(math.isfinite(a) and a > 0 for a in (*size, dx)):
        raise ValueError("Invalid metric grid")
    n = np.rint(np.array(size) / dx).astype(int)
    if not np.allclose(n * dx, size):
        raise ValueError("Grid does not cover the room exactly")
    return ((np.arange(n[0]) + .5) * dx)[None, :], ((np.arange(n[1]) + .5) * dx)[:, None]


def solids(plan, moved):
    z = plan["source"][2]
    sections = []
    for part in at(plan, moved):
        if part["group"] not in {"panel", "furniture"}:
            continue
        coords = np.asarray(part["triangles"]).reshape(-1, 3)
        low, high = coords.min(0), coords.max(0)
        if low[2] <= z < high[2]:
            sections.append((part["id"], (*low[:2], *high[:2])))
    return sections


def domain(plan, moved, dx):
    x, y = grid(plan["dimensions"][:2], dx)
    air = np.ones((y.size, x.size), dtype=bool)
    for _, (x0,y0,x1,y1) in solids(plan, moved):
        hits = (x >= x0) & (x < x1) & (y >= y0) & (y < y1)
        if not hits.any():
            raise ValueError("Solid is not resolved at this grid spacing")
        air &= ~hits
    return x, y, air


class Field:
    def __init__(self, air, dx=DX, dt=DT, initial=None, prior=None):
        self.r2 = (C * dt / dx)**2
        if not np.isfinite(self.r2) or not 0 < self.r2 <= .5:
            raise ValueError("FDTD step violates the two-dimensional CFL limit")
        self.air = air
        self.ex = air[:, 1:] & air[:, :-1]
        self.ey = air[1:, :] & air[:-1, :]
        self.p = np.where(air, 0 if initial is None else initial, 0).astype(np.float32)
        self.old = self.p.copy() if prior is None else np.where(air, prior, 0).astype(np.float32)
        self.new = np.zeros_like(self.p)
        self.fx = np.zeros(self.ex.shape, dtype=np.float32)
        self.fy = np.zeros(self.ey.shape, dtype=np.float32)

    def advance(self, src=None):
        # Shared-face flux, exactly zero at each blocked face and outer wall.
        np.subtract(self.p[:, 1:], self.p[:, :-1], out=self.fx)
        np.subtract(self.p[1:, :], self.p[:-1, :], out=self.fy)
        self.fx *= self.ex
        self.fy *= self.ey
        self.new[:] = self.p
        self.new += self.p - self.old
        self.fx *= self.r2
        self.fy *= self.r2
        self.new[:, :-1] += self.fx
        self.new[:, 1:] -= self.fx
        self.new[:-1, :] += self.fy
        self.new[1:, :] -= self.fy
        if src is not None:
            rows, cols, increment = src
            self.new[rows, cols] += increment
        self.old, self.p, self.new = self.p, self.new, self.old


def run(plan, moved, dx=DX, keep_frames=True):
    substeps = round(SUBSTEPS * DX / dx)
    dt = FRAME_DT / substeps
    x, y, air = domain(plan, moved, dx)
    sx, sy, sz = plan["source"]
    rx, ry, rz = plan["receiver"]
    if sz != rz:
        raise ValueError("Source and receiver must lie in the same plane")
    jj, ii = int(ry/dx), int(rx/dx)
    sigma = .043
    r2 = (x-sx)**2 + (y-sy)**2
    rows, cols = np.where(r2 <= (4*sigma)**2)
    if not len(rows) or not air[rows,cols].all() or not air[jj,ii]:
        raise ValueError("Source or receiver intersects a solid")
    weights = np.exp(-r2[rows,cols] / (2*sigma**2)).astype(np.float32) * (dt/DT)**2
    f = Field(air, dx, dt)
    frames = [f.p.copy()] if keep_frames else None
    trace = [float(f.p[jj,ii])]
    for k in range(1, (FRAMES-1)*substeps + 1):
        t = (k-1)*dt
        q = math.pi*SOURCE_HZ*(t-SOURCE_PEAK_S)
        f.advance((rows, cols, weights * ((1-2*q*q)*math.exp(-q*q))) if t < .008 else None)
        if k % substeps == 0:
            if frames is not None:
                frames.append(f.p.copy())
            trace.append(float(f.p[jj,ii]))
    if not np.isfinite(f.p).all() or not np.isfinite(trace).all():
        raise ValueError("Non-finite pressure")
    return {"field": None if frames is None else np.stack(frames), "trace": np.asarray(trace),
            "air": air, "sections": solids(plan, moved)}


def load_plan():
    return parse(ROOT.parent / "lokaal.svg")
