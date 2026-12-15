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


def trunk_under(acc, body, V, F, reach=0.05, full=0.025):
    """Skin under a cloth that hangs from the trunk takes the trunk's weights (its share of the
    upper arm moves to the shoulder), fading out with distance from the cloth: a raised arm then
    cannot carry the side of the chest out through the cloth. Rewrites the exported skin too."""
    from items2 import torso_weights
    bvh = BVHTree.FromPolygons([tuple(p) for p in V], [[int(i) for i in f] for f in F])
    g = body.gi
    W = body.W
    arm = sum(W[:, g[b + s]] for b in ('arm', 'fore', 'hand') for s in 'LR')
    ys = min(body.heads['armL'][1], body.heads['armR'][1]) - 0.03
    VN = body.surf.VN
    changed = []
    for i in np.where((arm > 0.002) & (arm < 0.6) & (body.v[:, 1] < ys))[0]:
        loc, n, fi, d = bvh.find_nearest(Vector(tuple(body.v[i])), reach)
        if loc is None or (np.array(loc) - body.v[i]) @ VN[i] < -0.004:   # the cloth must lie over this skin
            continue
        k = smoothstep(reach, full, d)
        W[i] = W[i] * (1 - k) + torso_weights(W[i]) * k
        changed.append(i)
    if changed and getattr(body, 'skin_entry', None):
        ei, keep = body.skin_entry
        ch = np.array(changed)
        pos = np.clip(np.searchsorted(keep, ch), 0, len(keep) - 1)
        ok = keep[pos] == ch
        acc.W[ei][pos[ok]] = W[ch[ok]]
    return len(changed)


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

    def color_at(self, P, default):
        """The painted skin colour under points P (falls back to `default` before painting)."""
        C = getattr(self.body, 'skin_col', None)
        if C is None:
            return np.tile(default, (len(P), 1))
        out = np.zeros((len(P), 3))
        for k, p in enumerate(P):
            loc, n, i, d = self.nearest(p)
            out[k] = self.bary(loc, i) @ C[self.tris[i]]
        return out

    def nearest_trunk(self, p):
        """Nearest skin that is not mostly arm (cloth lying on the chest beside a hanging arm)."""
        if not hasattr(self, 'tbvh'):
            g = self.body.gi
            W = self.body.W
            arm = sum(W[:, g[b + s]] for b in ('arm', 'fore', 'hand') for s in 'LR')
            self.tkeep = np.where(arm[self.tris].mean(1) < 0.5)[0]
            self.tbvh = BVHTree.FromPolygons([tuple(p) for p in self.V], self.tris[self.tkeep].tolist(), all_triangles=True)
        loc, n, i, d = self.tbvh.find_nearest(Vector(tuple(p)))
        if loc is None:
            return self.nearest(p)
        i = self.tkeep[i]
        loc = np.array(loc)
        return loc, self.normal_at(loc, i), i, d

    def trunk_weights_at(self, p):
        """Weights of the nearest trunk skin: such cloth must move with the chest, never with the arm."""
        loc, n, i, d = self.nearest_trunk(p)
        return self.bary_weights(loc, i)

    def project_trunk(self, p, gap, hug=None):
        """Float p at least `gap` off the trunk (and, with hug, no more than gap + hug)."""
        loc, n, i, d = self.nearest_trunk(p)
        off = (p - loc) @ n
        if off < gap:
            p = loc + n * gap
        elif hug is not None and off > gap + hug:   # drawn in sideways only: under an armpit a pull along n would lift it
            nh = np.array([n[0], 0.0, n[2]])
            if nh @ nh > 1e-6:
                p = p - unit(nh) * (off - gap - hug)
        return p, n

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


def slice_mesh(V, F, attrs, ys, axis=1, wrap=None):
    """Cut a mesh along the planes coord[axis] = y for each y in ys, so that a colour border can be crisp: every
    edge crossing a plane gets a vertex on it (shared by the faces on both sides) and every face crossing it is
    split in two. attrs are per-vertex arrays carried along (weights, normals...). axis may also be a function of
    the vertex positions (an angle round the body, say): its level sets are cut. wrap: that field's period; a face
    spanning more than half of it straddles the field's seam and is left whole."""
    V = [np.asarray(v, float) for v in V]
    A = [[np.asarray(x, float) for x in a] for a in attrs]
    F = [list(f) for f in F]
    for y0 in ys:
        cut = {}
        G = list(axis(np.array(V)) if callable(axis) else np.array(V)[:, axis])

        def mid(a, b):
            k = (min(a, b), max(a, b))
            if k not in cut:
                a_, b_ = k
                t = (y0 - G[a_]) / (G[b_] - G[a_])
                cut[k] = len(V)
                V.append(V[a_] + (V[b_] - V[a_]) * t)
                G.append(y0)
                for arr in A:
                    arr.append(arr[a_] + (arr[b_] - arr[a_]) * t)
            return cut[k]
        out = []
        for f in F:
            s = [G[i] - y0 for i in f]
            if min(s) >= 0 or max(s) <= 0 or (wrap is not None and max(s) - min(s) > wrap / 2):
                out.append(f)
                continue
            up, dn = [], []
            n = len(f)
            for j in range(n):
                a, b, sa, sb = f[j], f[(j + 1) % n], s[j], s[(j + 1) % n]
                if sa >= 0:
                    up.append(a)
                if sa <= 0:
                    dn.append(a)
                if sa * sb < 0:
                    m = mid(a, b)
                    up.append(m); dn.append(m)
            for poly in (up, dn):
                if len(poly) >= 3:
                    out.append(poly)
        F = out
    return np.array(V), F, [np.array(a) for a in A]


def layer(acc, surf, face_sel, levels, thick_fn, color_fn, slot, weights=None, smooth_edges=0, slices=(), cut_below=None):
    """A layer conforming to the skin (hair cap, beard, tight cloth, armour): the selected body
    faces are subdivided, projected back onto the skin and lifted by thick_fn(P, N).
    smooth_edges relaxes the open edges along the skin so a cut-out reads as a clean curve.
    slices: skin heights cut into the mesh for crisp colour borders; cut_below: a clean, level edge there
    (select a little more than needed and the part below is cut away)."""
    vs, f = submesh(surf.quads, face_sel)
    V = surf.V[vs]
    W = surf.body.W[vs]
    F = f.tolist()
    for _ in range(levels):
        V, F, (W,) = subdivide(V, F, (W,))
    if smooth_edges:
        V = np.array(V)
        for loop in boundary_loops(F):
            if len(loop) < 6:
                continue
            L = np.array(loop)
            for _ in range(smooth_edges):
                Q = V[L]
                V[L] = 0.5 * Q + 0.25 * (np.roll(Q, 1, 0) + np.roll(Q, -1, 0))
    P = np.zeros_like(V); N = np.zeros_like(V)
    for i, p in enumerate(V):
        loc, n, ti, d = surf.nearest(p)
        P[i] = loc; N[i] = n
        if levels or smooth_edges:
            W[i] = surf.bary_weights(loc, ti)
    t = np.asarray(thick_fn(P, N))
    out = P + (N * t[:, None] if t.ndim == 1 else t)   # thick_fn gives a lift along the normal, or offset vectors
    if slices or cut_below is not None:
        planes = sorted(set(list(slices) + ([cut_below] if cut_below is not None else [])))
        P, F, (out, N, W) = slice_mesh(P, F, (out, N, np.asarray(W)), planes)
        if cut_below is not None:
            F = [f for f in F if P[f, 1].mean() > cut_below]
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
                   weights_from='helper', ragged=0.0, arms=False, hem_y=None, slices=(), top_cut=None):
    """Cut a garment out of a MakeHuman helper mesh (skirt / tights) and fit it over the body.
    keep(p) -> bool per face centroid; gap/loose(p) give the offset above the skin. slices: heights where the
    colour changes (a border's edge), cut into the mesh so the change is crisp. top_cut: cut the top edge level
    at that height (keep() must select a little above it). Returns (P, faces)."""
    B = body.B
    faces = B.group_faces(group)
    cen = body.v[faces].mean(1)
    kf = keep(cen)
    if not arms:   # the tights helper has sleeves: drop every face that follows an arm
        g = body.gi
        aw = sum(body.W[:, g[n]] for n in ('armL', 'foreL', 'handL', 'armR', 'foreR', 'handR'))
        kf = kf & (aw[faces].max(1) < 0.25)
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
    if hem_y is not None:   # a level hem: the cut follows the mesh rows, so snap the bottom edge to one height
        for loop in loops:
            if P[loop, 1].mean() < body.heads['hips'][1] - 0.1:
                P[loop, 1] = hem_y
    if ragged:
        for loop in loops:
            ys = P[loop, 1]
            if ys.mean() > body.heads['hips'][1] - 0.1:
                continue   # leave the waistband clean
            for j, i in enumerate(loop):
                P[i, 1] += ragged * (0.5 + 0.5 * math.sin(j * 2.7) * math.sin(j * 0.9 + 1)) * (RNG.random() * 0.8 + 0.4) * 0.5
                P[i, 1] -= ragged * 0.25
    F1 = f.tolist()
    if slices or top_cut is not None:
        P, F1, (W, N) = slice_mesh(P, F1, (W, N), sorted(list(slices) + ([top_cut] if top_cut is not None else [])))
        if top_cut is not None:   # a waistband cut level instead of following the helper's rows
            F1 = [fc for fc in F1 if P[fc, 1].mean() < top_cut]
        loops = boundary_loops(F1)
    V2, F2 = add_hem(P, F1, N, None, hem, loops) if hem else (P, F1)
    W2 = np.concatenate([W, np.concatenate([W[l] for l in loops]) if loops and hem else np.zeros((0, W.shape[1]))])
    C = color(V2) if callable(color) else color
    acc.add(V2, F2, slot, W2, C)
    return P, F1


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
    # the outer face (between corners 1 and 2) must face along the surface normal, else flip everything
    a, b2, c2 = V[1], V[2], V[6 if n > 1 else 2]
    if np.cross(b2 - a, c2 - b2) @ unit(nrm[0]) < 0:
        F = [f[::-1] for f in F]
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


HAIRLINE = [(0, 0.045), (30, 0.036), (55, 0.012), (68, -0.015), (76, -0.045), (84, -0.03), (92, -0.02),
            (104, -0.022), (114, -0.06), (140, -0.09), (180, -0.105)]


def scalp_mask_at(body, P, style):
    """0..1 hair coverage at points P near the head (plus azimuth and skull-relative coords)."""
    c = skull(body)
    d = P - c
    x, y, z = d @ body.hx, d @ body.hy, d @ body.hz
    th = np.degrees(np.arctan2(x, z))  # 0 = front, +-90 = sides, 180 = back
    a = np.abs(th)
    keys = style.get('hairline', HAIRLINE)
    ka = np.array([k[0] for k in keys]); kh = np.array([k[1] for k in keys])
    h = np.interp(a, ka, kh) + style.get('hairline_shift', 0.0)
    # where the hairline drops steeply (behind the ear) a fixed vertical fade would be narrower than a face and
    # step along the mesh: widen it by the slope so the edge fades over the same distance everywhere
    slope = np.abs(np.interp(a + 2, ka, kh) - np.interp(np.maximum(a - 2, 0), ka, kh)) / (4 * 0.0016)
    f = np.sqrt(1 + slope ** 2)
    m = smoothstep(h - 0.004 * f, h + 0.008 * f, y)
    ear = smoothstep(0.060, 0.070, np.abs(x)) * smoothstep(68, 78, a) * smoothstep(126, 114, a) * smoothstep(0.0, -0.02, y)
    m = m * (1 - ear)   # the ear stays clear (a soft-edged cut-out: a hard one leaves a saw-tooth hairline)
    m = m * smoothstep(-0.16, -0.12, y)
    return np.clip(m, 0, 1), th, (x, y, z)


def scalp_mask(body, idx, style):
    m, th, xyz = scalp_mask_at(body, body.v[idx], style)
    head = body.W[idx, body.gi['head']] + body.W[idx, body.gi['neck']]
    return m * smoothstep(0.3, 0.7, head), th, xyz


def hair_cap(acc, body, surf, style, color, edge=None):
    """A sculpted cap: the scalp lifted with strand grooves, its edge melting into the skin."""
    q = surf.quads
    allv = np.arange(len(body.v))
    m, th, (x, y, z) = scalp_mask(body, allv, style)
    sel = (m[q] > 0.02).any(1) & (body.W[q, body.gi['head']].mean(1) > 0.2)
    vol = style.get('volume', 0.006)
    groove = style.get('grooves', 30)
    base = hexrgb(color)

    keys = style.get('hairline', HAIRLINE)
    ka = np.array([k[0] for k in keys]); kh = np.array([k[1] for k in keys])
    hw_all = body.W[:, body.gi['head']]
    hk_cache = {}

    def headk(P):
        """Fade out where the head gives way to the neck: the cap's faces end there (on the mesh grid), so
        the hair must already have melted into skin or its edge shows as a staircase."""
        key = P.tobytes()
        if key not in hk_cache:
            out = np.empty(len(P))
            for k, p in enumerate(P):
                loc, n, i, d = surf.nearest(p)
                out[k] = surf.bary(loc, i) @ hw_all[surf.tris[i]]
            hk_cache[key] = smoothstep(0.3, 0.62, out)
        return hk_cache[key]

    def mask(P):
        mv, tv, xyz = scalp_mask_at(body, P, style)
        return mv * headk(P), tv, xyz

    def thick(P, N):
        mv, tv, (xx, yy, zz) = mask(P)
        above = yy - (np.interp(np.abs(tv), ka, kh) + style.get('hairline_shift', 0.0))
        ramp = smoothstep(-0.004, style.get('ramp', 0.03), above)
        top = smoothstep(-0.02, 0.06, yy)
        back = smoothstep(90, 170, np.abs(tv))
        t = 0.002 + vol * (0.45 + 0.55 * top) + style.get('back_volume', 0.004) * back * smoothstep(-0.1, -0.03, yy)
        g = np.sin(np.radians(tv) * groove + np.sin(yy * 70) * style.get('wobble', 0.7))
        if style.get('crown_fade'):   # the grooves meet at the crown: fade them there before they alias into noise
            g = g * smoothstep(0.015, style['crown_fade'], np.sqrt(xx ** 2 + zz ** 2))
        clump = np.sin(np.radians(tv) * groove * 0.37 + 1.3) * 0.5 + 0.5
        t = t * (1 + style.get('groove_depth', 0.3) * g * smoothstep(0.3, 0.9, mv)) * (1 + 0.25 * clump * style.get('clumpy', 0))
        if style.get('part'):
            t = t * (1 - 0.6 * np.exp(-(np.radians(tv) / 0.05) ** 2) * (np.abs(tv) < 60))
        if style.get('side_volume'):   # fuller over the temples and ears (women's hair combed back)
            t = t + style['side_volume'] * np.exp(-((np.abs(tv) - 95) / 30) ** 2) * smoothstep(-0.07, 0.0, yy) * smoothstep(0.08, 0.02, yy)
        return t * smoothstep(0.0, 0.9, mv) * (0.15 + 0.85 * ramp) + 0.0004

    def col(P):
        mv, tv, (xx, yy, zz) = mask(P)
        g = np.sin(np.radians(tv) * groove + np.sin(yy * 70) * style.get('wobble', 0.7))
        if style.get('crown_fade'):
            g = g * smoothstep(0.015, style['crown_fade'], np.sqrt(xx ** 2 + zz ** 2))
        tone = style.get('tone', 0.18)
        c = np.tile(base, (len(P), 1)) * (1 - tone + tone * g)[:, None]
        if style.get('gray'):
            streak = (np.sin(np.radians(tv) * 11.0 + 2) > 0.55) * style['gray']
            c = mix(c, hexrgb('#8a8680'), streak * 0.7)
        if style.get('temples'):   # grey strands combed back from the temples, over the ears
            tc, tk = style['temples']
            tmp = np.exp(-((np.abs(tv) - 84) / 24) ** 2) * smoothstep(-0.035, -0.01, yy) * smoothstep(0.075, 0.03, yy)
            streak = 0.35 + 0.65 * smoothstep(0.1, 0.6, np.sin(yy * 380 + np.radians(tv) * 3.0))
            c = mix(c, hexrgb(tc), np.clip(tmp * streak * tk, 0, 1))
        if style.get('part'):   # a centre parting from the hairline back over the crown
            pk = np.exp(-(np.radians(tv) / 0.035) ** 2) * (np.abs(tv) < 60) * smoothstep(0.0, 0.03, yy)
            sk = surf.color_at(P, hexrgb(edge or '#8a5a3e')) if edge is not None else np.tile(hexrgb('#8a5a3e'), (len(P), 1))
            c = mix(c, sk * 0.85, np.clip(pk * 0.8, 0, 1))
        if edge is not None:   # the hairline melts into the skin instead of ending in a saw-tooth (the cap's own
            sk = surf.color_at(P, hexrgb(edge))   # last faces are pure skin, so its cut edge never shows)
            c = mix(mix(sk, sk * 0.9 + base * 0.1, smoothstep(0.0, 0.1, mv)), c, smoothstep(0.08, 0.7, mv))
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
        r = np.array([0.0033, 0.004, 0.0038, 0.0034, 0.0028, 0.002, 0.001]) * thick
        V, F = tube_mesh(out, r, segs=segs, flat=0.3, normal_hint=np.array(nrm))
        C = np.array([hexrgb(color) * (1.0 + 0.35 * (i // segs) / 6) for i in range(len(V))])
        acc.add(V, F, 'hair', onehot('head'), np.clip(C, 0, 1))


def beard_mask_at(body, P, kind):
    """0..1 beard coverage: under the nose, round the mouth, the jaw and chin, up the cheeks to the
    sideburns in front of the ears, and under the jaw fading down the throat; the lips stay bare."""
    L = body.local(P)
    x, y, z = L[:, 0], L[:, 1], L[:, 2]
    m0 = body.local(body.mouth[None])[0]
    ax = np.abs(x)
    my = (body.local(body.mouthL[None])[0][1] + m0[1]) / 2 - 0.002      # the line between the lips
    nose = body.local(body.nose[None])[0][1]
    top = np.interp(ax, [0.0, 0.016, 0.026, 0.04, 0.052, 0.062, 0.07, 0.08],
                    [nose - 0.005, nose - 0.008, my + 0.008, my + 0.006, -0.05, -0.034, -0.014, 0.004])
    m = smoothstep(top + 0.003, top - 0.006, y)
    m = m * smoothstep(-0.078, -0.06, z)                                                   # stop in front of the ear
    m = m * smoothstep(-0.145, -0.118, y + 0.55 * np.clip(z - m0[2] + 0.04, None, 0))     # under the jaw, fading down the throat
    lips = np.exp(-((x / 0.024) ** 4 + ((y - my) / 0.0085) ** 2)) * (z > m0[2] - 0.025)
    m = m * (1 - np.clip(lips * 1.25, 0, 1))
    if kind == 'goatee':
        m = m * smoothstep(0.04, 0.02, ax)
    return np.clip(m, 0, 1), (x, y, z)


def beard(acc, body, surf, kind, color, length=0.0, gray=0.0, skin=None, mustache_kw=None):
    """A beard as one soft mass lying on the skin: fuller on the chin, thinner on the cheeks and
    the upper lip (where the mustache sits), broad clumps in the shape, grey streaks in the colour."""
    q = surf.quads
    head = body.W[:, body.gi['head']] + body.W[:, body.gi['neck']] * 0.6
    m, _ = beard_mask_at(body, body.v, kind)
    m = m * np.clip(head, 0, 1)
    sel = (m[q] > 0.02).any(1)
    base = hexrgb(color)
    my = (body.local(body.mouthL[None])[0][1] + body.local(body.mouth[None])[0][1]) / 2

    def thick(P, N):   # offsets: along the skin normal, bending downwards under the chin
        mv, (x, y, z) = beard_mask_at(body, P, kind)
        jaw = smoothstep(my, my - 0.035, y)
        chin = jaw * np.exp(-(x / 0.038) ** 2)
        t = 0.0028 + 0.0035 * jaw + min(length, 0.03) * chin   # a long beard's length is in its locks, not this layer
        lip = np.exp(-((x / 0.03) ** 2 + ((y - (my + 0.014)) / 0.008) ** 2))
        t = t * (1 - 0.7 * lip)
        clump = 0.13 * np.sin(x * 260 + np.sin(y * 90) * 0.8) + 0.07 * np.sin(x * 610 + y * 40)   # strands run downwards
        t = t * (1 + clump) * smoothstep(0.0, 0.55, mv) + 0.0004
        d = unit(N - body.hy[None] * (0.9 * chin)[:, None] - body.hz[None] * (0.25 * chin)[:, None])
        return d * t[:, None]

    def col(P):
        mv, (x, y, z) = beard_mask_at(body, P, kind)
        g = np.sin(x * 260 + np.sin(y * 90) * 0.8)
        c = np.tile(base, (len(P), 1)) * (0.84 + 0.16 * g)[:, None]
        if gray:
            streak = np.clip((np.sin(x * 520 + y * 140 + np.sin(y * 90) * 2.0) - 0.72) / 0.28, 0, 1)
            chin = smoothstep(my - 0.01, my - 0.05, y) * np.exp(-(x / 0.03) ** 2)
            c = mix(c, hexrgb('#8E877E'), np.clip(streak * gray * 1.5 + chin * gray * 0.35, 0, 0.85))
        if skin is not None:   # at the edge the layer lies on the skin in the skin's own colour: no saw-tooth outline
            sk = surf.color_at(P, hexrgb(skin))
            c = mix(sk * 0.9 + base * 0.1, c, smoothstep(0.08, 0.7, mv))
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
    if kind in ('full', 'long', 'short') and mustache_kw is not False:
        kw = dict(up=False, gray=gray, size=1.3, gap=0.0045)
        kw.update(mustache_kw or {})
        mustache(acc, body, surf, kw.pop('color', color), **kw)


def mustache(acc, body, surf, color, up=False, size=1.0, gray=0.0, gap=0.0022, droop=1.0, part=0.0):
    """Two tapered, flattened strands from the middle of the upper lip to the mouth corners
    (part > 0 leaves a gap at the philtrum)."""
    m = body.mouth
    for s, corner in ((1, body.mouthL), (-1, body.mouthR)):
        pts = []
        for k in range(7):
            t = part + (1 - part) * k / 6
            p = m + body.hy * 0.0095 + (corner - m) * t * 1.18 + body.hx * s * 0.004 * t
            p = p + body.hy * ((0.006 * t * t) if up else (-0.013 * droop * t ** 2.2)) * size
            pts.append(p)
        out, nrm = [], []
        for p in pts:
            q, nn, i = surf.surface_point(p, gap)
            out.append(q); nrm.append(nn)
        r = np.array([0.0032, 0.0046, 0.005, 0.0048, 0.0042, 0.003, 0.0015]) * size
        V, F = tube_mesh(np.array(out), r, segs=6, flat=0.45, normal_hint=np.array(nrm))
        k = len(V)
        C = np.array([mix(hexrgb(color), hexrgb('#8E877E'), gray * 0.5 * ((i // 6) % 3 == 1)) for i in range(k)])
        acc.add(V, F, 'hair', onehot('head'), C)
