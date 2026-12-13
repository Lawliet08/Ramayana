# Dressing a MakeHuman body: garments fitted to the body surface, sculpted hair, beards,
# brows and jewellery. Everything is generated in game space (metres, Y up, +Z forward,
# +X = the character's left) and skinned by copying the weights of the nearest skin.
import math
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mhchar import NAMES, unit, smoothstep, hexrgb, mix, vertex_normals

RNG = np.random.default_rng(7)


def onehot(name):
    w = np.zeros(len(NAMES)); w[NAMES.index(name)] = 1
    return w


# ---------------------------------------------------------------- the body surface

class Surf:
    def __init__(self, body):
        B = body.B
        q = B.group_faces('body')
        self.body = body
        self.V = body.v
        self.quads = q
        self.tris = np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]])
        self.bvh = BVHTree.FromPolygons([tuple(p) for p in body.v], self.tris.tolist(), all_triangles=True)
        self.VN = vertex_normals(body.v, q)

    def nearest(self, p):
        loc, n, i, d = self.bvh.find_nearest(Vector(tuple(p)))
        if loc is None:
            return np.array(p), np.array([0, 1.0, 0]), 0, 1.0
        loc = np.array(loc)
        return loc, self.normal_at(loc, i), i, d

    def bary(self, p, i):
        a, b, c = self.V[self.tris[i]]
        v0, v1, v2 = b - a, c - a, p - a
        d00, d01, d11 = v0 @ v0, v0 @ v1, v1 @ v1
        d20, d21 = v2 @ v0, v2 @ v1
        den = d00 * d11 - d01 * d01 or 1e-12
        v = (d11 * d20 - d01 * d21) / den
        w = (d00 * d21 - d01 * d20) / den
        bc = np.clip([1 - v - w, v, w], 0, 1)
        return bc / bc.sum()

    def normal_at(self, p, i):
        return unit(self.bary(p, i) @ self.VN[self.tris[i]])

    def ray(self, o, d, dist=2.0):
        loc, n, i, dd = self.bvh.ray_cast(Vector(tuple(o)), Vector(tuple(d)), dist)
        if loc is None:
            return None
        return np.array(loc), unit(self.VN[self.tris[i]].mean(0)), i, dd

    def bary_weights(self, p, i):
        return self.bary(p, i) @ self.body.W[self.tris[i]]

    def weights_at(self, p):
        loc, n, i, d = self.nearest(p)
        return self.bary_weights(loc, i)

    def project(self, p, gap):
        """Push point p out of the body so it floats at least `gap` above the skin."""
        loc, n, i, d = self.nearest(p)
        off = (p - loc) @ n
        if off < gap:
            p = loc + n * gap
        return p, n

    def surface_point(self, p, gap):
        loc, n, i, d = self.nearest(p)
        return loc + n * gap, n, i


# ---------------------------------------------------------------- mesh utilities

def boundary_loops(faces):
    """Ordered boundary loops (vertex index lists) of a polygon mesh."""
    from collections import defaultdict
    cnt = defaultdict(int); nxt = {}
    for f in faces:
        k = len(f)
        for j in range(k):
            a, b = f[j], f[(j + 1) % k]
            cnt[(min(a, b), max(a, b))] += 1
    for f in faces:
        k = len(f)
        for j in range(k):
            a, b = f[j], f[(j + 1) % k]
            if cnt[(min(a, b), max(a, b))] == 1:
                nxt[a] = b
    loops, seen = [], set()
    for s in list(nxt):
        if s in seen:
            continue
        loop = [s]; seen.add(s); c = nxt[s]
        while c != s and c in nxt and c not in seen:
            loop.append(c); seen.add(c); c = nxt[c]
        loops.append(loop)
    return loops


def submesh(faces, keep_face):
    f = faces[keep_face]
    vs = np.unique(f)
    rm = -np.ones(faces.max() + 1, int); rm[vs] = np.arange(len(vs))
    return vs, rm[f]


def subdivide(V, F, attrs=()):
    """One step of midpoint subdivision for quads (and triangles); attrs are per-vertex arrays to carry along."""
    V = list(V); A = [list(a) for a in attrs]
    edge = {}
    out = []

    def mid(a, b):
        k = (min(a, b), max(a, b))
        if k not in edge:
            edge[k] = len(V)
            V.append((np.asarray(V[a]) + np.asarray(V[b])) / 2)
            for arr in A:
                arr.append((np.asarray(arr[a]) + np.asarray(arr[b])) / 2)
        return edge[k]
    for f in F:
        n = len(f)
        ms = [mid(f[j], f[(j + 1) % n]) for j in range(n)]
        if n == 4:
            c = len(V)
            V.append(np.mean([np.asarray(V[i]) for i in f], 0))
            for arr in A:
                arr.append(np.mean([np.asarray(arr[i]) for i in f], 0))
            for j in range(4):
                out.append([f[j], ms[j], c, ms[j - 1]])
        else:
            out += [[f[0], ms[0], ms[2]], [ms[0], f[1], ms[1]], [ms[2], ms[1], f[2]], [ms[0], ms[1], ms[2]]]
    return np.array(V), out, [np.array(a) for a in A]


def layer(acc, surf, face_sel, levels, thick_fn, color_fn, slot, weights=None):
    """A layer conforming to the skin (hair cap, beard, tight cloth, armour): the selected body
    faces are subdivided, projected back onto the skin and lifted by thick_fn(P, N)."""
    vs, f = submesh(surf.quads, face_sel)
    V = surf.V[vs]
    W = surf.body.W[vs]
    F = f.tolist()
    for _ in range(levels):
        V, F, (W,) = subdivide(V, F, (W,))
    P = np.zeros_like(V); N = np.zeros_like(V)
    for i, p in enumerate(V):
        loc, n, ti, d = surf.nearest(p)
        P[i] = loc; N[i] = n
        if levels:
            W[i] = surf.bary_weights(loc, ti)
    t = thick_fn(P, N)
    out = P + N * t[:, None]
    C = color_fn(P) if callable(color_fn) else color_fn
    acc.add(out, F, slot, W if weights is None else weights, C)
    return out, F, P, N


def add_hem(acc_v, acc_f, normals, inward, depth, loops, lift=0.0):
    """Give an open edge a turned-under hem: a copy of each boundary loop pushed inwards."""
    V = list(acc_v); F = list(acc_f)
    for loop in loops:
        base = len(V)
        for i in loop:
            V.append(V[i] - normals[i] * depth + np.array([0, lift, 0]))
        k = len(loop)
        for j in range(k):
            a, b = loop[j], loop[(j + 1) % k]
            F.append([b, a, base + j, base + (j + 1) % k])
    return np.array(V), F


def tube_mesh(pts, radius, segs=6, flat=1.0, normal_hint=None, cap_end=True):
    """A tapered tube along a polyline; flat < 1 squashes it into a ribbon along normal_hint."""
    pts = np.asarray(pts, float)
    n = len(pts)
    V, F = [], []
    prev_u = None
    for i in range(n):
        t = pts[min(i + 1, n - 1)] - pts[max(i - 1, 0)]
        t = unit(t)
        if normal_hint is not None:
            hint = normal_hint[i] if np.ndim(normal_hint) == 2 else normal_hint
            u = unit(np.cross(t, hint))
            if np.linalg.norm(np.cross(t, hint)) < 1e-6:
                u = unit(np.cross(t, [0, 1, 0]))
        elif prev_u is None:
            u = unit(np.cross(t, [0, 0, 1] if abs(t[2]) < 0.9 else [1, 0, 0]))
        else:
            u = unit(prev_u - t * (prev_u @ t))
        prev_u = u
        w = np.cross(t, u)
        r = radius[i] if np.ndim(radius) else radius
        for s in range(segs):
            a = 2 * math.pi * s / segs
            V.append(pts[i] + u * math.cos(a) * r + w * math.sin(a) * r * flat)
    for i in range(n - 1):
        for s in range(segs):
            a = i * segs + s; b = i * segs + (s + 1) % segs
            F.append([a, b, b + segs, a + segs])
    if cap_end:
        c = len(V); V.append(pts[-1] + unit(pts[-1] - pts[-2]) * 0.002)
        for s in range(segs):
            a = (n - 1) * segs + s; b = (n - 1) * segs + (s + 1) % segs
            F.append([a, b, c])
    return np.array(V), F


# ---------------------------------------------------------------- garments from MakeHuman helpers

def helper_garment(acc, body, surf, group, keep, gap, loose=None, slot='cloth', color=None, folds=None, hem=0.006,
                   weights_from='helper', ragged=0.0):
    """Cut a garment out of a MakeHuman helper mesh (skirt / tights) and fit it over the body.
    keep(p) -> bool per face centroid; gap/loose(p) give the offset above the skin."""
    B = body.B
    faces = B.group_faces(group)
    cen = body.v[faces].mean(1)
    kf = keep(cen)
    vs, f = submesh(faces, kf)
    P = body.v[vs].copy()
    W = body.W[vs].copy()
    N = np.zeros_like(P)
    for i in range(len(P)):
        loc, n, ti, d = surf.nearest(P[i])
        g = gap + (loose(P[i:i + 1])[0] if loose else 0.0)
        side = (P[i] - loc) @ n
        P[i] = loc + n * max(side, g) if side > -0.02 else loc + n * g
        N[i] = n
        if weights_from == 'skin':
            W[i] = surf.bary_weights(loc, ti)
    if folds is not None:
        P = P + N * folds(P)[:, None]
    loops = boundary_loops(f.tolist())
    if ragged:
        for loop in loops:
            ys = P[loop, 1]
            if ys.mean() > body.heads['hips'][1] - 0.1:
                continue   # leave the waistband clean
            for j, i in enumerate(loop):
                P[i, 1] += ragged * (0.5 + 0.5 * math.sin(j * 2.7) * math.sin(j * 0.9 + 1)) * (RNG.random() * 0.8 + 0.4) * 0.5
                P[i, 1] -= ragged * 0.25
    V2, F2 = add_hem(P, f.tolist(), N, None, hem, loops) if hem else (P, f.tolist())
    W2 = np.concatenate([W, np.concatenate([W[l] for l in loops]) if loops and hem else np.zeros((0, W.shape[1]))])
    C = color(V2) if callable(color) else color
    acc.add(V2, F2, slot, W2, C)
    return P, f


def skin_shell(acc, body, surf, mask, offset, slot, color, hem=0.004, min_mask=0.5, smooth_edge=False):
    """A garment/armour layer made from the body's own faces inside a mask, lifted along the normals."""
    q = surf.quads
    m = mask
    kf = (m[q] > min_mask).all(1)
    vs, f = submesh(q, kf)
    off = offset(body.v[vs]) if callable(offset) else np.full(len(vs), offset)
    if smooth_edge:
        off = off * np.clip(m[vs], 0, 1)
    P = body.v[vs] + surf.VN[vs] * off[:, None]
    W = body.W[vs]
    loops = boundary_loops(f.tolist())
    V2, F2 = add_hem(P, f.tolist(), surf.VN[vs], None, hem, loops) if hem else (P, f.tolist())
    W2 = np.concatenate([W] + [W[l] for l in loops]) if hem and loops else W
    C = color(V2) if callable(color) else color
    acc.add(V2, F2, slot, W2, C)
    return vs, kf


# ---------------------------------------------------------------- rings and paths on the body

def ring(surf, center, axis, gap, n=28, reach=0.35, up_hint=None):
    """A closed loop hugging the body around `axis` through `center` (rays cast from inside)."""
    axis = unit(axis)
    u = unit(np.cross(axis, up_hint if up_hint is not None else ([0, 0, 1] if abs(axis[2]) < 0.9 else [1, 0, 0])))
    w = np.cross(axis, u)
    pts, nrm = [], []
    for k in range(n):
        a = 2 * math.pi * k / n
        d = u * math.cos(a) + w * math.sin(a)
        h = surf.ray(center, d, reach)
        if h is None:
            p = center + d * reach * 0.5; nn = d
        else:
            p, nn = h[0], h[1]
        pts.append(p + d * gap); nrm.append(d)
    pts = np.array(pts)
    for _ in range(2):  # relax
        pts = (np.roll(pts, 1, 0) + 2 * pts + np.roll(pts, -1, 0)) / 4
    return pts, np.array(nrm)


def band(acc, surf, pts, nrm, width, thick, slot, color, closed=True, weights=None, up=None):
    """A flat band (belt, armlet, waistband) along a loop of points."""
    n = len(pts)
    up = unit(up) if up is not None else None
    V, F = [], []
    for i in range(n):
        t = unit(pts[(i + 1) % n] - pts[i - 1]) if closed else unit(pts[min(i + 1, n - 1)] - pts[max(i - 1, 0)])
        nn = unit(nrm[i])
        b = unit(np.cross(nn, t)) if up is None else up
        h = width / 2
        V += [pts[i] + b * h, pts[i] + b * h + nn * thick, pts[i] - b * h + nn * thick, pts[i] - b * h]
    m = n if closed else n - 1
    for i in range(m):
        a, c = i * 4, ((i + 1) % n) * 4
        for k in range(4):
            F.append([a + k, a + (k + 1) % 4, c + (k + 1) % 4, c + k])
    if not closed:
        F.append([3, 2, 1, 0]); e = (n - 1) * 4; F.append([e, e + 1, e + 2, e + 3])
    V = np.array(V)
    W = np.array([surf.weights_at(p) for p in V]) if weights is None else weights
    acc.add(V, F, slot, W, color)


def beads(acc, surf, pts, r, slot, color, every=1, segs=6, rings=4, weights=None):
    """Small spheres along a path (rudraksha, pearls, skull garland when r is large)."""
    for k, p in enumerate(pts[::every]):
        V, F = [], []
        for i in range(rings + 1):
            a = math.pi * i / rings
            for s in range(segs):
                b = 2 * math.pi * s / segs
                V.append(p + r * np.array([math.sin(a) * math.cos(b), math.cos(a), math.sin(a) * math.sin(b)]))
        for i in range(rings):
            for s in range(segs):
                a0 = i * segs + s; a1 = i * segs + (s + 1) % segs
                F.append([a0, a1, a1 + segs, a0 + segs])
        W = surf.weights_at(p) if weights is None else weights
        acc.add(V, F, slot, W, color)


def drape_path(surf, ctrl, gap, n=40):
    """Resample a control polyline, project it onto the body surface and float it at `gap`."""
    ctrl = np.asarray(ctrl, float)
    seg = np.linalg.norm(np.diff(ctrl, axis=0), axis=1)
    s = np.concatenate([[0], np.cumsum(seg)])
    t = np.linspace(0, s[-1], n)
    pts = np.stack([np.interp(t, s, ctrl[:, k]) for k in range(3)], 1)
    out, nrm = [], []
    for p in pts:
        q, nn, i = surf.surface_point(p, gap)
        out.append(q); nrm.append(nn)
    out = np.array(out)
    for _ in range(3):
        out[1:-1] = (out[:-2] + 2 * out[1:-1] + out[2:]) / 4
    return out, np.array(nrm)


# ---------------------------------------------------------------- hair

def skull(body):
    """Centre of the cranium and a rough radius, from the head vertices."""
    hv = body.v[(body.W[:, body.gi['head']] > 0.9)]
    L = body.local(hv)
    top = L[:, 1].max()
    c = body.eyes + body.hy * (top - 0.085) - body.hz * 0.07
    return c


def scalp_mask_at(body, P, style):
    """0..1 hair coverage at points P near the head (plus azimuth and skull-relative coords)."""
    c = skull(body)
    d = P - c
    x, y, z = d @ body.hx, d @ body.hy, d @ body.hz
    th = np.degrees(np.arctan2(x, z))  # 0 = front, +-90 = sides, 180 = back
    a = np.abs(th)
    keys = style.get('hairline', [(0, 0.045), (30, 0.036), (55, 0.012), (68, -0.015), (76, -0.045), (84, -0.03), (92, -0.02),
                                  (104, -0.022), (114, -0.06), (140, -0.09), (180, -0.105)])
    ka = np.array([k[0] for k in keys]); kh = np.array([k[1] for k in keys])
    h = np.interp(a, ka, kh) + style.get('hairline_shift', 0.0)
    m = smoothstep(h - 0.004, h + 0.008, y)
    ear = (np.abs(x) > 0.066) & (a > 74) & (a < 118) & (y < 0.0)
    m = m * np.where(ear, smoothstep(-0.02, 0.0, y), 1.0)
    m = m * smoothstep(-0.16, -0.12, y)
    return np.clip(m, 0, 1), th, (x, y, z)


def scalp_mask(body, idx, style):
    m, th, xyz = scalp_mask_at(body, body.v[idx], style)
    head = body.W[idx, body.gi['head']] + body.W[idx, body.gi['neck']]
    return m * smoothstep(0.3, 0.7, head), th, xyz


def hair_cap(acc, body, surf, style, color):
    """A sculpted cap: the scalp lifted with strand grooves, its edge melting into the skin."""
    q = surf.quads
    allv = np.arange(len(body.v))
    m, th, (x, y, z) = scalp_mask(body, allv, style)
    sel = (m[q] > 0.02).any(1) & (body.W[q, body.gi['head']].mean(1) > 0.2)
    vol = style.get('volume', 0.006)
    groove = style.get('grooves', 30)
    base = hexrgb(color)

    def thick(P, N):
        mv, tv, (xx, yy, zz) = scalp_mask_at(body, P, style)
        top = smoothstep(-0.02, 0.06, yy)
        back = smoothstep(90, 170, np.abs(tv))
        t = 0.002 + vol * (0.45 + 0.55 * top) + style.get('back_volume', 0.004) * back * smoothstep(-0.1, -0.03, yy)
        g = np.sin(np.radians(tv) * groove + np.sin(yy * 70) * 0.7)
        clump = np.sin(np.radians(tv) * groove * 0.37 + 1.3) * 0.5 + 0.5
        t = t * (1 + style.get('groove_depth', 0.3) * g * smoothstep(0.3, 0.9, mv)) * (1 + 0.25 * clump * style.get('clumpy', 0))
        return t * smoothstep(0.0, 0.9, mv)

    def col(P):
        mv, tv, (xx, yy, zz) = scalp_mask_at(body, P, style)
        g = np.sin(np.radians(tv) * groove + np.sin(yy * 70) * 0.7)
        c = np.tile(base, (len(P), 1)) * (0.82 + 0.18 * g)[:, None]
        if style.get('gray'):
            streak = (np.sin(np.radians(tv) * 11.0 + 2) > 0.55) * style['gray']
            c = mix(c, hexrgb('#8a8680'), streak * 0.7)
        return np.clip(c, 0, 1)
    layer(acc, surf, sel, style.get('levels', 1), thick, col, 'hair')
    return m


def comb_lock(surf, root, n_root, direction, length, steps, gap, gravity=0.6, stiff=0.8, avoid=None, curl=0.0, seed=0):
    """Grow a lock of hair from a root along the scalp, then let it fall, staying outside the body."""
    rng = np.random.default_rng(seed)
    p = root + n_root * gap
    d = unit(direction)
    pts = [p]
    h = length / steps
    for i in range(steps):
        t = i / steps
        g = np.array([0, -1.0, 0])
        d = unit(d * stiff + g * gravity * (0.25 + t) * (1 - stiff) * 3 + rng.normal(0, 0.05, 3))
        if curl:
            d = unit(d + np.cross(d, [0, 1, 0]) * curl * math.sin(i * 1.3 + seed))
        p = p + d * h
        q, nn = surf.project(p, gap * (1 + 0.6 * t))
        p = q
        pts.append(p)
    return np.array(pts)


def lock_geometry(acc, surf, pts, width, thick, color, root_w=None, tip_w=0.15, slot='hair', segs=6, follow_body=True, flat_to=None,
                  gray=0.0, sway=None):
    n = len(pts)
    t = np.linspace(0, 1, n)
    r = width * (1 - (1 - tip_w) * t ** 1.6)
    if flat_to is None:
        hint = []
        for p in pts:
            loc, nn, i, d = surf.nearest(p)
            hint.append(nn)
        hint = np.array(hint)
    else:
        hint = flat_to
    V, F = tube_mesh(pts, r, segs=segs, flat=thick / width, normal_hint=hint)
    # weights: the head at the root, then whatever the hair rests on
    W = []
    hw = onehot('head')
    per = len(V) - 1
    for vi, v in enumerate(V):
        i = min(vi // segs, n - 1)
        k = smoothstep(0.12, 0.55, t[i]) if follow_body else 0.0
        w = hw if k == 0 else hw * (1 - k) + surf.weights_at(v) * k
        if sway:
            ks = smoothstep(0.3, 1.0, t[i]) * sway
            w = w * (1 - ks) + (onehot('hairA') * 0.4 + onehot('hairB') * 0.6) * ks
        W.append(w)
    base = mix(hexrgb(color), hexrgb('#9a948c'), gray * 0.5) if gray else hexrgb(color)
    C = np.array([base * (0.8 + 0.25 * math.sin(vi * 0.7) * 0.5 + 0.12 * (1 - t[min(vi // segs, n - 1)])) for vi in range(len(V))])
    acc.add(V, F, slot, np.array(W), np.clip(C, 0, 1))


def scalp_points(body, mask, n, region=None, seed=1):
    """Random root points on the scalp (vertex positions) with their normals."""
    rng = np.random.default_rng(seed)
    idx = np.nonzero(mask > 0.7)[0]
    if region is not None:
        idx = idx[region(idx)]
    pick = rng.choice(idx, size=min(n, len(idx)), replace=False)
    return pick


# ---------------------------------------------------------------- brows and beard

def brows(acc, body, surf, color, thick=1.0, lift=0.0, angle=0.0, segs=4):
    for s, bi, bo in ((1, body.browL, body.browLo), (-1, body.browR, body.browRo)):
        pts = []
        for k in range(7):
            t = k / 6
            p = bi + (bo - bi) * t
            p = p + body.hy * (0.004 + lift - 0.004 * t * t + angle * (t - 0.3) * 0.01) + body.hz * 0.01
            pts.append(p)
        pts = np.array(pts)
        out, nrm = [], []
        for p in pts:
            q, nn, i = surf.surface_point(p, 0.0006)
            out.append(q); nrm.append(nn)
        out = np.array(out)
        r = np.array([0.0036, 0.0042, 0.004, 0.0036, 0.003, 0.0022, 0.0012]) * thick
        V, F = tube_mesh(out, r, segs=segs, flat=0.22, normal_hint=np.array(nrm))
        acc.add(V, F, 'hair', onehot('head'), hexrgb(color))


def beard_mask_at(body, P, kind):
    L = body.local(P)
    x, y, z = L[:, 0], L[:, 1], L[:, 2]
    m0 = body.local(body.mouth[None])[0]
    ax = np.abs(x)
    cheek_top = -0.024 - 0.25 * np.clip(ax - 0.03, 0, None) ** 1.2
    m = smoothstep(cheek_top + 0.004, cheek_top - 0.01, y) * smoothstep(-0.115, -0.085, z)
    m = m * smoothstep(-0.15, -0.115, y + 0.5 * np.clip(z + 0.02, None, 0))   # under the jaw, fading down the throat
    lips = np.exp(-((x / 0.027) ** 4 + ((y - m0[1]) / 0.009) ** 2)) * (z > m0[2] - 0.025)
    m = m * (1 - np.clip(lips * 1.2, 0, 1))
    if kind == 'goatee':
        m = m * smoothstep(0.04, 0.02, ax)
    return np.clip(m, 0, 1), (x, y, z)


def beard(acc, body, surf, kind, color, length=0.0, gray=0.0):
    q = surf.quads
    head = body.W[:, body.gi['head']] + body.W[:, body.gi['neck']] * 0.6
    m, _ = beard_mask_at(body, body.v, kind)
    m = m * np.clip(head, 0, 1)
    sel = (m[q] > 0.02).any(1)
    base = hexrgb(color)

    def thick(P, N):
        mv, (x, y, z) = beard_mask_at(body, P, kind)
        chin = smoothstep(-0.035, -0.09, y)
        t = (0.0025 + 0.006 * chin + length * 0.5 * chin)
        g = np.sin(x * 700 + np.sin(y * 300) * 1.5)
        t = t * (1 + 0.3 * g)
        return t * smoothstep(0.0, 0.8, mv)

    def col(P):
        mv, (x, y, z) = beard_mask_at(body, P, kind)
        g = np.sin(x * 700 + np.sin(y * 300) * 1.5)
        c = np.tile(base, (len(P), 1)) * (0.85 + 0.15 * g)[:, None]
        if gray:
            c = mix(c, hexrgb('#9a948c'), np.clip((np.sin(x * 230 + y * 90) > 0.3) * gray + smoothstep(-0.05, -0.1, y) * gray * 0.5, 0, 1))
        return np.clip(c, 0, 1)
    layer(acc, surf, sel, 1, thick, col, 'hair')
    if length > 0.03:   # a long beard: locks from the chin and jaw falling onto the chest
        chin_c = body.chin + body.hz * 0.004 - body.hy * 0.01
        for k in range(11):
            a = (k - 5) / 5
            root = chin_c + body.hx * a * 0.045 + body.hy * (0.012 * abs(a) ** 2 * 4) - body.hz * 0.01 * abs(a) ** 2 * 3
            loc, nn, i, d = surf.nearest(root)
            dirn = unit(-body.hy * 1.0 + body.hz * 0.25 + body.hx * a * 0.1)
            pts = comb_lock(surf, loc, nn, dirn, length * (1 - 0.3 * abs(a)), 8, 0.008, gravity=0.35, stiff=0.85, seed=k + 3)
            lock_geometry(acc, surf, pts, 0.016 - 0.004 * abs(a), 0.009, color, tip_w=0.2, gray=gray)
    if kind in ('full', 'long', 'short'):
        mustache(acc, body, surf, color, up=False, gray=gray)


def mustache(acc, body, surf, color, up=False, size=1.0, gray=0.0):
    m = body.mouth
    for s, corner in ((1, body.mouthL), (-1, body.mouthR)):
        pts = []
        for k in range(6):
            t = k / 5
            p = m + body.hy * 0.009 + (corner - m) * t * 1.15 + body.hx * s * 0.006 * t
            p = p + body.hy * ((0.006 * t * t) if up else (-0.012 * t * t)) * size
            pts.append(p)
        out, nrm = [], []
        for p in pts:
            q, nn, i = surf.surface_point(p, 0.0025)
            out.append(q); nrm.append(nn)
        r = np.array([0.0045, 0.0055, 0.0055, 0.0048, 0.0035, 0.0018]) * size
        V, F = tube_mesh(np.array(out), r, segs=5, flat=0.5, normal_hint=np.array(nrm))
        acc.add(V, F, 'hair', onehot('head'), mix(hexrgb(color), hexrgb('#9a948c'), gray * 0.6))
