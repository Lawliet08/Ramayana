# Outfits, hair styles and jewellery assembled from the wardrobe tools, driven by the specs in mhspecs.py.
import math
import numpy as np
import wardrobe as Wd
from wardrobe import Surf, onehot, ring, band, beads, drape_path, comb_lock, lock_geometry, tube_mesh
from mhchar import NAMES, unit, smoothstep, hexrgb, mix


def levels(body):
    """Useful heights (y) on this body."""
    h = body.heads
    hip = h['hips'][1]
    return dict(hip=hip, waist=hip + 0.085 * body.height / 1.8,
                navel=hip + 0.11 * body.height / 1.8, chest=h['chest'][1], knee=(h['shinL'][1] + h['shinR'][1]) / 2,
                ankle=(h['footL'][1] + h['footR'][1]) / 2, neck=h['neck'][1], shoulder=(h['armL'][1] + h['armR'][1]) / 2)


def part_weights(body, idx):
    W = body.W[idx]; g = body.gi
    arms = sum(W[:, g[n]] for n in ('shL', 'armL', 'foreL', 'handL', 'shR', 'armR', 'foreR', 'handR'))
    legs = sum(W[:, g[n]] for n in ('thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR'))
    return arms, legs


def leg_angle(body, P):
    """Angle around the nearest leg's axis (for folds) and which side."""
    out = np.zeros(len(P))
    for i, p in enumerate(P):
        S = 'L' if p[0] > 0 else 'R'
        a, b, c = body.heads['thigh' + S], body.heads['shin' + S], body.heads['foot' + S]
        if p[1] > b[1]:
            t = (p[1] - b[1]) / max(a[1] - b[1], 1e-6); cen = b + (a - b) * t
        else:
            t = (p[1] - c[1]) / max(b[1] - c[1], 1e-6); cen = c + (b - c) * t
        out[i] = math.atan2(p[2] - cen[2], p[0] - cen[0])
    return out


# ---------------------------------------------------------------- lower garments

def dhoti(acc, body, surf, o):
    """Kachha dhoti: fitted at the waist, loose and folded over the thighs, gathered below the knee."""
    lv = levels(body)
    top = lv['waist'] + o.get('rise', 0.0)
    hem = lv['knee'] + (lv['ankle'] - lv['knee']) * o.get('length', 0.45)
    knee = lv['knee']

    def keep(cen):
        idx_ok = (cen[:, 1] < top) & (cen[:, 1] > hem)
        return idx_ok

    gather = o.get('gather', 0.8)

    def loose(P):   # fitted at the waist, baggy over thigh and knee, gathered in at the hem with a soft overhang
        y = P[:, 1]
        L = o.get('loose', 0.028)
        g = 1 - gather * smoothstep(hem + 0.1, hem + 0.01, y)
        puff = 0.15 * L * np.exp(-((y - (hem + 0.07)) / 0.04) ** 2) * gather
        return L * smoothstep(top - 0.02, top - 0.3, y) * g + puff

    def folds(P):
        y = P[:, 1]
        a = leg_angle(body, P)
        amp = 0.006 * smoothstep(top - 0.05, top - 0.25, y) * (1 - 0.6 * smoothstep(hem + 0.08, hem, y))
        g = 0.0025 * smoothstep(top - 0.06, top, y) * np.sin(np.arctan2(P[:, 0], P[:, 2]) * 26)
        return amp * np.sin(a * 7 + y * 9) + amp * 0.5 * np.sin(a * 13 - y * 23) + g

    base, border = hexrgb(o['color']), hexrgb(o.get('border', o['color']))

    bw = o.get('border_w', 0.04)
    yb, yt = hem + bw, hem + bw + 0.012   # the border's upper edge, a trim line's centre

    def color(V):
        y = V[:, 1]
        c = np.tile(base, (len(V), 1)) * np.clip(1 + 12 * folds(V), 0.8, 1.12)[:, None]   # darker in the folds
        c = mix(c, border, smoothstep(yb + 0.003, yb, y))   # the mesh is cut at both heights: a crisp edge
        if o.get('trim'):
            t = smoothstep(yt + 0.006, yt + 0.0045, y) * smoothstep(yt - 0.006, yt - 0.0045, y)
            c = mix(c, hexrgb(o['trim']), np.clip(t, 0, 1))
        if o.get('dirt'):
            c = c * (1 - o['dirt'] * smoothstep(hem + 0.25, hem, y))[:, None]
        if False and o.get('patch'):   # (now geometry, see patch())
            S = o['patch']
            th = body.heads['thigh' + S]
            cx, cy = th[0] - 0.005 * (1 if S == 'L' else -1), knee + (top - knee) * 0.38
            pw, ph = 0.075, 0.095
            dx, dy = np.abs(V[:, 0] - cx) / (pw / 2), np.abs(V[:, 1] - cy) / (ph / 2)
            inside = (np.maximum(dx, dy) < 1) & (V[:, 2] > th[2])
            c = np.where(inside[:, None], c * hexrgb(o.get('patch_color', '#cdbf9c')) / np.maximum(base, 1e-3), c)
            edge = inside & (np.maximum(dx, dy) > 0.8)
            stitch = edge & (np.sin((V[:, 0] - V[:, 1]) * 700) > -0.2)
            c = np.where(stitch[:, None], c * 0.55, c)
        return np.clip(c, 0, 1)
    cuts = ([yb, yb + 0.003] if o.get('border', o['color']) != o['color'] else []) + \
        ([yt - 0.006, yt - 0.0045, yt + 0.0045, yt + 0.006] if o.get('trim') else [])
    P, f = Wd.helper_garment(acc, body, surf, 'helper-tights', keep,
                             o.get('gap', 0.006), loose=loose, slot=o.get('slot', 'cloth'), color=color, folds=folds,
                             ragged=o.get('ragged', 0.0), hem_y=hem, slices=() if o.get('ragged') else cuts)
    if o.get('patch'):
        patch(acc, body, P, f, o['patch'], knee + (top - knee) * 0.4, o)
    if o.get('pleat', True):
        pleat(acc, body, surf, top, top + (knee - top) * o.get('pleat_to', 0.95), o)
    if o.get('tuck'):    # the back end passed between the legs and tucked in at the back of the waist
        pleat(acc, body, surf, top, top + (knee - top) * o['tuck'], o, back=True)
    return top


def patch(acc, body, P, f, S, cy, o, w=0.07, h=0.085):
    """A darned square of coarser cloth sewn onto the garment over one thigh, its edges stitched."""
    from mathutils import Vector
    from mathutils.bvhtree import BVHTree
    bvh = BVHTree.FromPolygons([tuple(p) for p in P], [list(x) for x in f])
    cx = body.heads['thigh' + S][0]
    n = 9
    V, C, Wt = [], [], []
    base = hexrgb(o.get('patch_color', '#cfc2a0'))
    for j in range(n):
        for i in range(n):
            u, v = i / (n - 1) - 0.5, j / (n - 1) - 0.5
            org = np.array([cx + u * w, cy - v * h, 0.5])
            loc, nn, fi, d = bvh.ray_cast(Vector(tuple(org)), Vector((0, 0, -1.0)), 1.0)
            p = np.array(loc) if loc is not None else org - np.array([0, 0, 0.35])
            V.append(p + np.array([0, 0, 0.0025]))
            edge = max(abs(u), abs(v)) > 0.4
            c = base * (0.55 if edge and (i + j) % 2 == 0 else 1.0) * (0.95 + 0.05 * ((i * 7 + j * 3) % 3))
            C.append(c)
            Wt.append(body.surf.weights_at(p))
    F = [[j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i][::-1] for j in range(n - 1) for i in range(n - 1)]
    acc.add(np.array(V), F, o.get('slot', 'cloth'), np.array(Wt), np.array(C))


def arm_free(body, cen):
    """Face centroids that are not on the arms (the tights helper covers the arms too)."""
    out = np.ones(len(cen), bool)
    for S, s in (('L', 1), ('R', -1)):
        sh = body.heads['arm' + S]
        out &= ~((cen[:, 0] * s > abs(sh[0]) * 0.72) & (cen[:, 1] > body.heads['hips'][1] - 0.06))
    return out


def pleat(acc, body, surf, top, bottom, o, back=False):
    """The fan of pleats tucked at the navel that hangs between the legs (or the narrow tuck at the back)."""
    rows, cols = 9, 9
    V, F, W = [], [], []
    front = body.heads['hips'] + np.array([0, 0, 0.0])
    sz = -1.0 if back else 1.0
    loose = o.get('loose', 0.028)
    zprev = None
    for r in range(rows):
        t = r / (rows - 1)
        y = top - 0.01 + (bottom - top) * t
        hit = surf.ray(np.array([0, y, 0.0]) + np.array([0, 0, 0.25 * sz]), np.array([0, 0, -sz]), 0.5)
        zs = hit[0][2] if hit else None
        if zs is None or (zprev is not None and (zs - zprev) * sz < -0.01):
            zs = zprev if zprev is not None else front[2] + 0.1 * sz    # between the legs: keep falling straight
        zprev = zs
        z0 = zs + sz * (0.01 + (0.004 if back else 0.006 + loose * 0.5) * t)
        width = ((0.022 + 0.012 * t) if back else (0.04 + 0.014 * t)) * o.get('pleat_w', 1.0)
        for c in range(cols):
            u = c / (cols - 1) - 0.5
            zig = (0.012 + 0.008 * t) * (1 if c % 2 else -1) * (0.5 if back else 1.0)
            dy = o.get('pleat_zig', 0.0) * (c % 2) * (r == rows - 1) * (not back)   # the folded edges end in points
            V.append([u * width * 2, y - dy, z0 + zig * 0.5 * sz])
        W.append(None)
    V = np.array(V)
    for r in range(rows - 1):
        for c in range(cols - 1):
            a = r * cols + c
            F.append([a, a + 1, a + 1 + cols, a + cols] if back else [a, a + 1, a + 1 + cols, a + cols][::-1])   # facing away from the body
    Wt = []
    for v in V:
        t = (top - v[1]) / max(top - bottom, 1e-6)
        w = onehot('hips') * (1 - 0.5 * t) + (onehot('thighL') + onehot('thighR')) * 0.25 * t
        Wt.append(w)
    base = hexrgb(o.get('pleat_color', o['color']))
    C = np.array([base * (0.8 + 0.2 * ((i % cols) % 2)) for i in range(len(V))])
    if o.get('pleat_border', True):
        C[-cols:] = hexrgb(o.get('border', o['color']))
    acc.add(V, F, o.get('slot', 'cloth'), np.array(Wt), C)


def lungi(acc, body, surf, o):
    """A wrapped skirt (lungi / lower saree / long robe) from the MakeHuman skirt helper."""
    lv = levels(body)
    top = lv['waist'] + o.get('rise', 0.0)
    hem = lv['knee'] + (lv['ankle'] - lv['knee']) * o.get('length', 1.0)
    base, border = hexrgb(o['color']), hexrgb(o.get('border', o['color']))

    def color(V):
        y = V[:, 1]
        c = np.tile(base, (len(V), 1))
        c = mix(c, border, smoothstep(hem + 0.06, hem + 0.045, y))
        if o.get('trim'):
            c = mix(c, hexrgb(o['trim']), np.clip(np.exp(-((y - (hem + 0.075)) / 0.006) ** 2), 0, 1))
        return np.clip(c, 0, 1)

    def folds(P):
        a = np.arctan2(P[:, 0], P[:, 2])
        y = P[:, 1]
        amp = 0.007 * smoothstep(top - 0.1, hem, y) + 0.002
        return amp * np.sin(a * 11 + np.sin(y * 7) * 0.8) + amp * 0.4 * np.sin(a * 23)
    Wd.helper_garment(acc, body, surf, 'helper-skirt', lambda c: (c[:, 1] < top) & (c[:, 1] > hem), o.get('gap', 0.008),
                      loose=lambda P: o.get('flare', 0.02) * smoothstep(top, hem, P[:, 1]), slot=o.get('slot', 'cloth'),
                      color=color, folds=folds, ragged=o.get('ragged', 0.0))
    return top


# ---------------------------------------------------------------- upper garments, wraps and belts

def sash(acc, body, surf, y, color, width=0.06, knot=True, ends=0.25, slot='cloth2'):
    c = np.array([0, y, body.heads['hips'][2] + 0.0])
    pts, nrm = ring(surf, c, [0, 1, 0], 0.012, n=32, reach=0.4)
    band(acc, surf, pts, nrm, width, 0.008, slot, hexrgb(color), up=[0, 1, 0])
    if knot:
        front = pts[np.argmax(pts[:, 2])]
        k = front + np.array([0.045, 0, 0.012])
        V, F = Wd.tube_mesh(np.array([k + [0, 0.02, 0], k, k - [0, 0.02, 0]]), np.array([0.018, 0.024, 0.018]), segs=7, flat=0.7,
                            normal_hint=np.array([0, 0, 1.0]))
        acc.add(V, F, slot, onehot('hips'), hexrgb(color))
        for s in (-1, 1):
            p0 = k + np.array([0.012 * s, -0.015, 0.006])
            pts2 = np.array([p0 + np.array([0.01 * s * t, -ends * t, 0.02 * t * (1 - t)]) for t in np.linspace(0, 1, 6)])
            V, F = Wd.tube_mesh(pts2, np.linspace(0.022, 0.026, 6), segs=6, flat=0.18, normal_hint=np.array([0, 0, 1.0]))
            W = np.array([onehot('hips') * (1 - 0.4 * (i // 6) / 6) + onehot('thighL') * 0.4 * (i // 6) / 6 for i in range(len(V))])
            acc.add(V, F, slot, W, hexrgb(color) * 0.92)


def shawl(acc, body, surf, color, width=0.2, tilt=38, gap=0.01, rows=5, hang=0.42, slot='cloth2', ragged=False, side=1):
    """Uttariya: a broad cloth over one shoulder, across the chest and back, its end hanging behind."""
    h = body.heads
    c = (h['chest'] + h['spine']) / 2 + np.array([0, 0.0, 0.0])
    ax = np.array([math.sin(math.radians(tilt)) * side, math.cos(math.radians(tilt)), 0])
    pts, nrm = ring(surf, c, ax, gap, n=40, reach=0.5)
    n = len(pts)
    V, F, C = [], [], []
    base = hexrgb(color)
    for i in range(n):
        p, nn = pts[i], unit(nrm[i])
        for j in range(rows):
            u = (j / (rows - 1) - 0.5) * width
            q = p + ax * u
            q2, n2, ti = surf.surface_point(q, gap + 0.004 * math.sin(j * 2.4 + i * 0.5) + 0.006 * (1 - abs(j / (rows - 1) - 0.5) * 2))
            V.append(q2)
            C.append(base * (0.86 + 0.14 * math.sin(j * 2.4 + i * 0.5)))
    for i in range(n):
        for j in range(rows - 1):
            a = i * rows + j; b = ((i + 1) % n) * rows + j
            F.append([a, b, b + 1, a + 1])
    V = np.array(V)
    W = np.array([surf.weights_at(v) for v in V])
    acc.add(V, F, slot, W, np.array(C))
    # the hanging end behind the shoulder
    top = max(range(n), key=lambda i: pts[i][1] * 0.6 + (-pts[i][2]) * 0.4 if pts[i][0] * side > 0 else -9)
    p0 = pts[top] + np.array([0, -0.02, -0.03])
    hang_pts = []
    for k in range(7):
        t = k / 6
        q = p0 + np.array([0.02 * side * t, -hang * t, -0.02 * t])
        q, nn = surf.project(q, 0.02)
        hang_pts.append(q)
    hang_pts = np.array(hang_pts)
    V2, F2 = Wd.tube_mesh(hang_pts, np.linspace(width * 0.45, width * 0.5, 7), segs=8, flat=0.08, normal_hint=np.array([0, 0, 1.0]))
    if ragged:
        V2[-8:, 1] -= np.array([0.0, 0.03, 0.01, 0.05, 0.0, 0.04, 0.02, 0.06])
    W2 = np.array([surf.weights_at(v) for v in V2])
    acc.add(V2, F2, slot, W2, base * 0.9)


def thread(acc, body, surf, color='#e8e0cc', side=1):
    """Yajnopavita: the sacred thread from the left shoulder to the right hip."""
    h = body.heads
    c = (h['chest'] + h['spine']) / 2
    ax = np.array([math.sin(math.radians(42)) * side, math.cos(math.radians(42)), 0])
    pts, nrm = ring(surf, c, ax, 0.003, n=48, reach=0.5)
    pts = np.concatenate([pts, pts[:1]])
    V, F = Wd.tube_mesh(pts, 0.0018, segs=4, cap_end=False)
    W = np.array([surf.weights_at(v) for v in V])
    acc.add(V, F, 'white', W, hexrgb(color))


def wraps(acc, body, surf, part, y0, y1, color, gap=0.003, turns=9):
    """Bandage wraps on a limb between heights y0 and y1 (spiral stripes)."""
    idx = np.arange(len(body.v))
    w = sum(body.W[:, body.gi[p]] for p in part)
    y = body.v[:, 1]
    m = (w > 0.5) & (y > min(y0, y1)) & (y < max(y0, y1))
    base = hexrgb(color)

    def col(V):
        a = np.arctan2(V[:, 2], V[:, 0] - np.sign(V[:, 0]) * 0.2)
        s = np.sin(a + V[:, 1] * turns * 2 * math.pi / abs(y1 - y0) * 0.5)
        return np.clip(np.tile(base, (len(V), 1)) * (0.78 + 0.22 * np.abs(s))[:, None], 0, 1)
    Wd.skin_shell(acc, body, surf, m.astype(float), gap, 'white', col, hem=0.002)


def armlet(acc, body, surf, S, t, color, width=0.022, gap=0.004, slot='gold'):
    a, b = body.heads['arm' + S], body.heads['fore' + S]
    c = a + (b - a) * t
    pts, nrm = ring(surf, c, b - a, gap, n=24, reach=0.12)
    band(acc, surf, pts, nrm, width, 0.005, slot, hexrgb(color), up=unit(b - a))


def bracelet(acc, body, surf, S, color, t=0.9, width=0.02, gap=0.004, slot='gold', n=1):
    a, b = body.heads['fore' + S], body.heads['hand' + S]
    for k in range(n):
        c = a + (b - a) * (t - k * 0.06)
        pts, nrm = ring(surf, c, b - a, gap + 0.001 * k, n=20, reach=0.1)
        band(acc, surf, pts, nrm, width if n == 1 else 0.006, 0.004, slot, hexrgb(color), up=unit(b - a))


def necklace(acc, body, surf, color, drop=0.09, r=0.006, kind='beads', slot='gold'):
    h = body.heads
    base = h['neck'] + np.array([0, -0.035, 0.0])
    ctrl = []
    for k in range(25):
        a = math.pi * 2 * k / 24
        x = math.sin(a) * 0.075
        z = math.cos(a) * 0.06 - 0.01
        y = -drop * max(0, math.cos(a)) ** 1.5
        ctrl.append(base + np.array([x, y, z]) + np.array([0, 0, 0.03]) * max(0, math.cos(a)))
    pts, nrm = drape_path(surf, ctrl, r * 1.1, n=48)
    if kind == 'beads':
        beads(acc, surf, pts[:-1], r, slot, hexrgb(color), every=1)
    else:
        V, F = Wd.tube_mesh(pts, r * 0.5, segs=4, cap_end=False)
        acc.add(V, F, slot, np.array([surf.weights_at(v) for v in V]), hexrgb(color))
    return pts


# ---------------------------------------------------------------- hair styles

def hair(acc, body, surf, o, rng_seed=3):
    color = o.get('color', '#141010')
    style = o.get('style', 'short')
    m = Wd.hair_cap(acc, body, surf, o, color)
    c = Wd.skull(body)
    allv = np.arange(len(body.v))
    mask, th, (x, y, z) = Wd.scalp_mask(body, allv, o)
    rng = np.random.default_rng(rng_seed)
    top = c + body.hy * 0.085
    if style in ('jata', 'topknot', 'bun'):
        knot_c = c + body.hy * (0.105 if style != 'bun' else 0.03) - body.hz * (0.005 if style != 'bun' else 0.085)
        size = o.get('knot', 0.045)
        # coils of matted hair piled into a knot
        for k in range(6 if style == 'jata' else 4):
            a0 = k * 1.1
            pts = []
            for i in range(14):
                t = i / 13
                a = a0 + t * 5.5
                r = size * (0.95 - 0.55 * t)
                pts.append(knot_c + body.hx * math.cos(a) * r + body.hz * math.sin(a) * r * 0.9 + body.hy * (t * size * 1.1 - size * 0.25))
            V, F = tube_mesh(np.array(pts), np.linspace(size * 0.42, size * 0.18, 14), segs=7)
            acc.add(V, F, 'hair', onehot('head'), hexrgb(color) * (0.9 + 0.1 * (k % 2)))
        if o.get('knot_band'):
            pts, nrm = [], []
            for i in range(20):
                a = 2 * math.pi * i / 20
                pts.append(knot_c + body.hx * math.cos(a) * size * 0.75 + body.hz * math.sin(a) * size * 0.7 - body.hy * size * 0.15)
                nrm.append(body.hx * math.cos(a) + body.hz * math.sin(a))
            band(acc, surf, np.array(pts), np.array(nrm), size * 0.35, 0.004, 'gold', hexrgb(o['knot_band']), weights=np.tile(onehot('head'), (80, 1)))
    if style in ('jata', 'long', 'wild'):
        n = o.get('locks', 24)
        cand = np.nonzero((mask > 0.85) & (np.abs(th) > o.get('from_angle', 50)) & (y < 0.06) & (y > -0.07))[0]
        pick = rng.choice(cand, size=min(n, len(cand)), replace=False)
        for k, vi in enumerate(pick):
            root = body.v[vi]; nn = surf.VN[vi]
            back = -body.hz if abs(th[vi]) > 100 else unit(-body.hz * 0.6 + body.hx * np.sign(x[vi]) * 0.4)
            dirn = unit(-body.hy * 0.6 + back * 0.5 + nn * 0.2)
            ln = o.get('length', 0.42) * (0.75 + 0.4 * rng.random())
            pts = comb_lock(surf, root, nn, dirn, ln, 9, o.get('lock_gap', 0.008), gravity=0.7, stiff=0.75, seed=k + rng_seed * 31,
                            curl=o.get('curl', 0.0))
            wdt = o.get('lock_w', 0.013) * (0.8 + 0.45 * rng.random())
            lock_geometry(acc, surf, pts, wdt, wdt * o.get('lock_flat', 0.75), color, tip_w=o.get('tip', 0.35), segs=6)
    if style == 'ponytail' or style == 'braid':
        root = c - body.hz * 0.09 + body.hy * 0.01
        loc, nn, i, d = surf.nearest(root)
        pts = comb_lock(surf, loc, nn, unit(-body.hy - body.hz * 0.3), o.get('length', 0.4), 10, 0.012, gravity=0.8, stiff=0.6, seed=5)
        if style == 'braid':
            for s in range(3):
                ph = s * 2 * math.pi / 3
                bp = np.array([p + body.hx * 0.008 * math.sin(i * 2.2 + ph) - body.hz * 0.006 * math.cos(i * 2.2 + ph) for i, p in enumerate(pts)])
                lock_geometry(acc, surf, bp, 0.011, 0.009, color, tip_w=0.5, segs=6)
        else:
            lock_geometry(acc, surf, pts, 0.028, 0.02, color, tip_w=0.2, segs=8)
    return m
