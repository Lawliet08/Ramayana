# More costume pieces and creature parts for the rest of the cast (specs in mhspecs.py): crowns and the
# peacock feather, long hair, buns, braids and ponytails, saris, blouses and ghagras, modern clothes,
# cloaks and shrouds, garlands, horns, tusks, claws, a second pair of arms, wings, glowing cracks,
# spiked armour, and the props the cast carries. Same conventions as items.py: game space (metres,
# Y up, +Z forward, +X the character's left), geometry appended to an Acc with skin weights and colours.
import math
import numpy as np
import wardrobe as Wd
from wardrobe import onehot, ring, band, tube_mesh, comb_lock, lock_geometry, layer, submesh
from mhchar import NAMES, unit, smoothstep, hexrgb, mix
import outfits as O
import items as I

WHITE = np.ones(3)


def bi(name):
    return NAMES.index(name)


def remap(w, src, dst):
    """Move the weight of bones src onto bone dst (w: one weight vector or a stack of them)."""
    w = np.array(w, float)
    k = sum(w[..., bi(s)] for s in src)
    for s in src:
        w[..., bi(s)] = 0
    w[..., bi(dst)] += k
    return w


def torso_weights(w):
    """Weights for things that hang off the torso and should ignore the limbs."""
    w = remap(w, ('armL', 'foreL', 'handL'), 'shL')
    w = remap(w, ('armR', 'foreR', 'handR'), 'shR')
    return remap(w, ('thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR'), 'hips')


def rotate(v, axis, ang):
    """Rodrigues rotation of v about a unit axis."""
    axis = unit(axis)
    c, s = math.cos(ang), math.sin(ang)
    return v * c + np.cross(axis, v) * s + axis * (axis @ v) * (1 - c)


def sphere(c, r, rings=6, segs=8, scale=(1, 1, 1), frame=None):
    """UV ellipsoid round c (outward winding); frame = right-handed (x, y, z) axes, poles along y."""
    fx, fy, fz = frame if frame is not None else (np.array([1.0, 0, 0]), np.array([0, 1.0, 0]), np.array([0, 0, 1.0]))
    V = []
    for i in range(rings + 1):
        a = math.pi * i / rings
        for s in range(segs):
            b = 2 * math.pi * s / segs
            d = fx * (math.sin(a) * math.cos(b) * scale[0]) + fy * (math.cos(a) * scale[1]) + fz * (math.sin(a) * math.sin(b) * scale[2])
            V.append(c + d * r)
    F = []
    for i in range(rings):
        for s in range(segs):
            a0 = i * segs + s; a1 = i * segs + (s + 1) % segs
            F.append([a0, a1, a1 + segs, a0 + segs])
    return np.array(V), F


def lathe(c, axis, prof, segs=10, ref=None):
    """Surface of revolution round axis through c (outward winding): prof = [(h, r)], h along the axis."""
    axis = unit(axis)
    u = unit(np.cross(axis, ref if ref is not None else ([0, 0, 1.0] if abs(axis[2]) < 0.9 else [1.0, 0, 0])))
    w = np.cross(axis, u)
    V = []
    for hh, r in prof:
        for s in range(segs):
            a = 2 * math.pi * s / segs
            V.append(c + axis * hh + (u * math.cos(a) + w * math.sin(a)) * r)
    F = []
    for i in range(len(prof) - 1):
        for s in range(segs):
            a = i * segs + s; b = i * segs + (s + 1) % segs
            F.append([a, b, b + segs, a + segs])
    return np.array(V), F


def resample(pts, n):
    pts = np.asarray(pts, float)
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))])
    t = np.linspace(0, s[-1], n)
    return np.stack([np.interp(t, s, pts[:, k]) for k in range(3)], 1)


def grid(rows, cols, closed=False):
    """Quads of a rows x cols vertex grid (row-major)."""
    F = []
    cc = cols if closed else cols - 1
    for r in range(rows - 1):
        for c in range(cc):
            a = r * cols + c; b = r * cols + (c + 1) % cols
            F.append([a, a + cols, b + cols, b])
    return F


# ---------------------------------------------------------------- crowns and the peacock feather

def solid(V, F, t):
    """Give an open surface a thickness t behind it (against its normals), so that it shows from both sides.
    Returns (V2, F2): the surface, its inner copy (reversed) and the walls along its open edges."""
    V = np.asarray(V, float)
    F = [list(f) for f in F]
    N = np.zeros_like(V)
    for f in F:
        for j in range(1, len(f) - 1):
            nn = np.cross(V[f[j]] - V[f[0]], V[f[j + 1]] - V[f[0]])
            N[f[0]] += nn; N[f[j]] += nn; N[f[j + 1]] += nn
    N = N / np.maximum(np.linalg.norm(N, axis=1), 1e-12)[:, None]
    n = len(V)
    F2 = F + [[i + n for i in f[::-1]] for f in F]
    half = set()
    for f in F:
        for j in range(len(f)):
            half.add((f[j], f[(j + 1) % len(f)]))
    for a, b in half:
        if (b, a) not in half:
            F2.append([b, a, a + n, b + n])
    return np.concatenate([V, V - N * t]), F2


def add_solid(acc, V, F, t, slot, w, C, inner=0.8):
    """acc.add of a solid() plate, the colours carried to the inner copy (a little darker)."""
    V2, F2 = solid(V, F, t)
    C = np.asarray(C, float)
    if C.ndim == 1:
        C = np.tile(C, (len(V), 1))
    acc.add(V2, F2, slot, w, np.concatenate([C, C * inner]))


def head_loop(body, surf, dy, gap, n=48, tilt=0.1):
    """A loop round the head dy above the eyes, sloping down towards the back by tilt."""
    axis = unit(body.hy + body.hz * tilt)
    cen = body.eyes + body.hy * dy - body.hz * 0.075
    pts, nrm = ring(surf, cen, axis, gap, n=n, reach=0.3, up_hint=body.hz)
    return pts, nrm, axis


TALL = [(0.0, 1.0), (0.06, 1.01), (0.1, 0.95), (0.13, 0.88), (0.3, 0.82), (0.33, 0.86), (0.36, 0.77), (0.52, 0.67),
        (0.55, 0.71), (0.58, 0.61), (0.72, 0.47), (0.75, 0.51), (0.78, 0.4), (0.88, 0.24), (0.95, 0.11), (1.0, 0.0)]
TIERS = (0.06, 0.33, 0.55, 0.75)


def crown(acc, body, surf, kind='tall', height=0.18, dy=0.042, gap=0.012, band_w=0.034, jewel='#B0202A', slot='gold', color=None,
          spikes=12, spike_len=0.12, tilt=0.0, feather=None, plaque=0.075, flare=0.35, seed=3, spike_slot=None, gem_glow=False,
          tiers=None, finial=None, leaf=(1.05, 0.3, 0.26), crest_h=0.29, feather_side=1):
    """Mukuta: a jewelled band round the head and, by kind, a tall tiered crown ('tall'), nothing more ('band'),
    jagged black spikes ('dark'), thin silver spikes ('spiky') or tongues of fire ('flame')."""
    hw = onehot('head')
    n = 48
    rng = np.random.default_rng(seed)
    pts, nrm, axis = head_loop(body, surf, dy, gap, n=n, tilt=tilt)
    col = WHITE if color is None else hexrgb(color)
    band(acc, surf, pts, nrm, band_w, 0.006, slot, col * 0.9, up=axis, weights=np.tile(hw, (n * 4, 1)))
    m = pts.mean(0)
    rel = pts - m
    rel = rel - np.outer(rel @ axis, axis)
    rad = unit(rel)
    for e in ((-1, 1) if kind != 'jagged' else ()):   # beaded rims
        bp = pts + axis * e * band_w * 0.5 + rad * 0.005
        V, F = tube_mesh(np.concatenate([bp, bp[:1]]), 0.0034, segs=6, cap_end=False)
        acc.add(V, F, slot, hw, col)
    front = int(np.argmax(rel @ body.hz))
    base = m + axis * band_w * 0.5
    hs = [p[0] for p in TALL]; ss = [p[1] for p in TALL]
    H = height if kind == 'tall' else 0.0

    def crown_pt(fi, hh, off):
        i0 = int(math.floor(fi)) % n; i1 = (i0 + 1) % n; f = fi - math.floor(fi)
        r = rel[i0] * (1 - f) + rel[i1] * f
        s = float(np.interp(hh, hs, ss)) if kind == 'tall' else 1.0
        return base + axis * hh * H + r * s + unit(r) * (0.006 * s + off)

    if kind == 'tall':
        rings_, Cs = [], []
        ang = np.arange(n) / n * 2 * np.pi
        for hh, s in TALL:
            tier = any(abs(hh - t0) < 0.02 for t0 in TIERS)
            fl = np.ones(n) if tier else 1.0 + 0.035 * np.cos(ang * 12)       # vertical fluting between the tiers
            rings_.append(base + axis * hh * height + rel * (s * fl)[:, None] + rad * 0.006 * s)
            Cs.append(np.full(n, 1.0) if tier else 0.74 + 0.16 * np.cos(ang * 12))
        V = np.concatenate(rings_)
        F = I.orient(V, grid(len(TALL), n, closed=True), base + axis * height * 0.4)
        C = np.concatenate([np.outer(c, col) for c in Cs])
        acc.add(V, F, slot, hw, np.clip(C, 0, 1))
        tip = base + axis * height
        V, F = lathe(tip - axis * 0.006, axis, [(0, 0.004), (0.012, 0.014), (0.026, 0.012), (0.04, 0.004), (0.06, 0.0005)], segs=10)
        acc.add(V, F, slot, hw, col)
    if kind == 'tiered':   # sheet 07: three tiers each crested with lotus petals, a lotus-bud finial, leaf flares over the ears
        fwd = unit(rel[front] - axis * (rel[front] @ axis)); lat = unit(np.cross(axis, fwd))
        R0 = float(np.max(np.abs(rel @ lat)))          # the circlet's half-width
        top0 = base
        K = 40

        ang_l = np.arctan2(rel @ lat, rel @ fwd)          # the circlet's outline, as a radius per direction
        rad_l = np.linalg.norm(rel, axis=1)
        o = np.argsort(ang_l)
        ang_l, rad_l = ang_l[o], rad_l[o]
        ang_l = np.concatenate([ang_l[-1:] - 2 * math.pi, ang_l, ang_l[:1] + 2 * math.pi])
        rad_l = np.concatenate([rad_l[-1:], rad_l, rad_l[:1]])

        def shape(a, ell):     # 1 for a round tier; with ell, part of the way to the circlet's oval
            a = (a + math.pi) % (2 * math.pi) - math.pi
            return 1 - ell + ell * float(np.interp(a, ang_l, rad_l)) / R0

        def ring_at(hh, r, ell=0.0, clr=0.03):   # a ring hh*R0 above the circlet, radius r*R0, clear of the head and hair
            c = top0 + axis * hh * R0
            out = []
            for j in range(K):
                a = 2 * math.pi * j / K
                d = fwd * math.cos(a) + lat * math.sin(a)
                hit = surf.ray(c, d, 0.3)
                rmin = np.linalg.norm(hit[0] - c) + clr if hit is not None else 0.0
                out.append(c + d * max(r * R0 * shape(a, ell), rmin))
            return np.array(out)
        # (h0, h1, r0, r1, petals, flare): each tier's drum rises from inside the crest of the one below, so the
        # stack reads as one stepped spire; its crest is a flared collar of petals round the drum's top
        if tiers is None:
            tiers = [(0.0, 0.41, 0.88, 0.83, 10, 0.93), (0.41, 0.99, 0.7, 0.67, 9, 0.85), (0.99, 1.55, 0.5, 0.47, 8, 0.64)]
        # the first drum rises until its roof clears the crown of the head and the hair over it; the tiers above
        # keep the sheet's widths and heights, lifted with it
        hit = surf.ray(top0 + axis * 0.4, -axis, 0.6)
        dome = ((hit[0] - top0) @ axis + 0.022) / R0 if hit is not None else 0.0
        lift_ = max(0.0, dome - 0.41)
        tiers = [(t_[0] + (lift_ if ti else 0.0), t_[1] + lift_) + tuple(t_[2:]) for ti, t_ in enumerate(tiers)]
        print('crown dome', round(dome, 3), 'lift', round(lift_, 3))
        prev_top = 0.0
        for ti, tier in enumerate(tiers):
            h0, h1, r0, r1, npet, rf = tier[:6]
            cf0 = tier[6] if len(tier) > 6 else None      # where the crest starts, if lower than the drum's top
            ell = 1.0 if ti == 0 else 0.0     # the first drum keeps the circlet's oval, to clear the skull
            fs = (0.0, 0.5, 0.9, 1.0)
            rows = [ring_at(h0 + (h1 - h0) * f, r0 + (r1 - r0) * f, ell, clr=0.02 if ti == 0 else 0.03) for f in fs]
            if ti == 0:   # straight walls tapering in by an eighth, just wide enough to clear the head all the way up,
                tp = 0.12     # so it reads as a drum and not a bell
                cs = [top0 + axis * (h0 + (h1 - h0) * f) * R0 for f in fs]
                wid = np.max([np.linalg.norm(r_ - c_, axis=1) / (1 - tp * f) for r_, c_, f in zip(rows, cs, fs)], axis=0)
                dirs = [fwd * math.cos(2 * math.pi * j / K) + lat * math.sin(2 * math.pi * j / K) for j in range(K)]
                rows = [np.array([c_ + dirs[j] * wid[j] * (1 - tp * f) for j in range(K)]) for c_, f in zip(cs, fs)]
            ctop = top0 + axis * h1 * R0
            ref_row = rows[-1] if cf0 is None else rows[0]
            ref_c = ctop if cf0 is None else top0 + axis * h0 * R0
            top_r = np.linalg.norm(ref_row - ref_c, axis=1)          # the drum's top (or foot), a radius per direction
            top_a = 2 * math.pi * np.arange(K + 1) / K
            top_r = np.concatenate([top_r, top_r[:1]])
            V = np.concatenate(rows)
            Cs = np.concatenate([np.outer(np.full(K, k), col) for k in (0.78, 0.86, 0.9, 0.97)])
            acc.add(V, I.orient(V, grid(len(rows), K, closed=True), top0 + axis * (h0 + h1) * 0.5 * R0), slot, hw, Cs)
            nxt = tiers[ti + 1][2] if ti + 1 < len(tiers) else 0.3      # the roof over the drum, in to the next one
            V = np.concatenate([rows[-1], ring_at(h1 + 0.002, nxt)])
            if ti == 0:   # the ledge round the first drum's foot, in from the circlet's top edge
                lip = np.array([top0 + (fwd * math.cos(2 * math.pi * j / K) + lat * math.sin(2 * math.pi * j / K))
                                * (R0 * shape(2 * math.pi * j / K, 1.0) + 0.004) for j in range(K)])
                L2 = np.concatenate([lip, rows[0]])
                acc.add(L2, I.orient(L2, grid(2, K, closed=True), top0 - axis * 0.05), slot, hw, col * 0.84)
            acc.add(V, I.orient(V, grid(2, K, closed=True), top0 + axis * (h1 - 0.3) * R0), slot, hw, col * 0.8)
            # the crest: a collar flaring out from the drum's top, its rim cut into pointed petals
            Kc = npet * 4
            V, C = [], []
            nr = 5
            for i in range(nr):
                t = i / (nr - 1)
                for j in range(Kc):
                    a = 2 * math.pi * (j + 2 * (ti % 2)) / Kc
                    d = fwd * math.cos(a) + lat * math.sin(a)
                    ph = (j % 4) / 4.0                        # 0 at a petal's tip, 0.5 between petals
                    tri = 1 - 2 * min(ph, 1 - ph)             # 1 at a tip, 0 in the notch
                    hb = h1 if cf0 is None else cf0
                    if cf0 is not None:   # a tall petal wall: deep notches between the petals
                        hh = hb + (h1 - 0.06 + (crest_h + 0.06) * tri - hb) * t
                    else:
                        hh = h1 + crest_h * t * (0.5 + 0.5 * tri)
                    rb = float(np.interp(a % (2 * math.pi), top_a, top_r))
                    rr = rb - 0.001 + (rf - r1) * R0 * t ** 1.5 * (0.75 + 0.25 * tri)
                    c = top0 + axis * hh * R0
                    V.append(c + d * rr)
                    C.append(col * (0.94 + 0.06 * t - 0.16 * (1 - tri) * t))
            F = I.orient(V, grid(nr, Kc, closed=True), top0 + axis * h1 * R0)
            add_solid(acc, V, F, 0.0018, slot, hw, C)
            # a lozenge on the front of the drum, on the part the crest below leaves in view
            if cf0 is not None:   # this drum is hidden behind its own crest
                prev_top = h1 + crest_h
                continue
            hm = (max(h0, prev_top) + h1) * 0.5
            fm = (hm - h0) / (h1 - h0)
            k_ = int(np.searchsorted(fs, fm)) if fm < 1 else len(fs) - 1
            k_ = max(1, k_)
            w_ = (fm - fs[k_ - 1]) / (fs[k_] - fs[k_ - 1])
            cf = rows[k_ - 1][0] * (1 - w_) + rows[k_][0] * w_ + fwd * 0.0015     # on the drum's front, as built
            dzh, dzw = min(0.014, (h1 - max(h0, prev_top)) * 0.34 * R0), 0.1 * R0
            V = [cf + fwd * 0.003, cf + axis * dzh, cf + lat * dzw, cf - axis * dzh, cf - lat * dzw]
            acc.add(np.array(V), I.orient(V, [[0, 1, 2], [0, 2, 3], [0, 3, 4], [0, 4, 1]], cf - fwd * 0.01), slot, hw, col)
            prev_top = h1 + crest_h
        # the lotus-bud finial
        prof = finial or [(1.55, 0.25), (1.8, 0.25), (1.9, 0.3), (2.0, 0.31), (2.1, 0.27), (2.2, 0.19), (2.29, 0.1), (2.35, 0.04), (2.38, 0.0)]
        V, F = lathe(top0, axis, [((hh + lift_) * R0, r * R0) for hh, r in prof], segs=16, ref=fwd)
        C = np.array([col * (0.78 + 0.22 * max(0.0, (v - top0) @ unit(fwd + lat)) / (0.3 * R0)) for v in V])
        acc.add(V, F, slot, hw, np.clip(C, 0, 1))
        # leaf flares over the ears, facing front and back
        for sgn in (1, -1):
            j = int(np.argmax(rel @ (lat * sgn)))
            bp = pts[j] + rad[j] * 0.006 - axis * band_w * 0.45
            up_d = unit(axis * math.cos(leaf[2]) + lat * sgn * math.sin(leaf[2]))
            cr = unit(np.cross(fwd, up_d))
            L, Wl = leaf[0] * R0, leaf[1] * R0
            V, C = [], []
            nr, nc = 9, 5
            for i in range(nr):
                t = i / (nr - 1)
                wv = Wl * max(0.02, math.sin(math.pi * (0.1 + 0.9 * t) ** 0.7) ** 0.6)    # round foot, pointed tip
                for c_ in range(nc):
                    v = c_ / (nc - 1) * 2 - 1
                    V.append(bp + up_d * L * t + cr * v * wv + lat * sgn * 0.02 * t ** 2.5 + fwd * 0.003 * (1 - v * v))
                    C.append(col * (0.72 if abs(v) > 0.7 or i == nr - 1 else 0.97 - 0.12 * t))
            F = I.orient(V, grid(nr, nc), bp - fwd * 0.03)
            add_solid(acc, V, F, 0.0026, slot, hw, C)
        # the ruby on the circlet, in a gold bezel
        if jewel:
            jc = pts[front] + rad[front] * 0.0085
            side = unit(np.cross(axis, rad[front]))
            V, F = sphere(jc, 0.0105, rings=6, segs=10, scale=(1.0, 1.25, 0.55), frame=(side, axis, rad[front]))
            acc.add(V, F, 'accent', hw, hexrgb(jewel))
            bz = [jc - rad[front] * 0.002 + (side * math.cos(a) * 0.0118 + axis * math.sin(a) * 0.0145) for a in np.linspace(0, 2 * math.pi, 21)]
            V, F = tube_mesh(np.array(bz), 0.0022, segs=5, cap_end=False)
            acc.add(V, F, slot, hw, col)
    if plaque and kind in ('tall', 'band'):
        Hp = plaque if kind == 'tall' else min(plaque, 0.045)
        prof = [0.62, 1.0, 1.0, 0.9, 0.74, 0.55, 0.36, 0.18, 0.0]
        Wp = 0.034 if kind == 'tall' else 0.026
        R = np.linalg.norm(rel[front])
        rows, cols = len(prof), 7
        V, C = [], []
        for r_i, wv in enumerate(prof):
            t = r_i / (rows - 1)
            hh = (-band_w * 0.45 + Hp * t) / max(H, 1e-6) if H else 0.0
            for c_i in range(cols):
                x = c_i / (cols - 1) * 2 - 1
                dfi = x * Wp * wv / (R * 2 * math.pi / n)
                if H:
                    p = crown_pt(front + dfi, max(hh, 0.0), 0.003) + axis * min(hh, 0.0) * H
                else:   # a plain band: the plaque rises from it, leaning back against the head
                    p = crown_pt(front + dfi, 0.0, 0.003) + axis * (-band_w * 0.45 + Hp * t) - rad[front] * 0.012 * t * t
                V.append(p)
                C.append(col * (0.72 if abs(x) > 0.7 or r_i == rows - 1 else 1.0))
        acc.add(np.array(V), I.orient(V, grid(rows, cols), m), slot, hw, np.array(C))
        side = unit(np.cross(axis, rad[front]))
        jc = crown_pt(front, (Hp * 0.3 - band_w * 0.45) / H, 0.011) if H else crown_pt(front, 0.0, 0.009) + axis * Hp * 0.25
        V, F = sphere(jc, 0.0095, rings=5, segs=8, scale=(1.0, 1.25, 0.6), frame=(side, axis, rad[front]))
        acc.add(V, F, 'glow' if gem_glow else 'accent', hw, WHITE if gem_glow else hexrgb(jewel))
    if kind == 'jagged':   # sheet 28: a jagged spiked iron circlet, flat blades of uneven height round the top edge,
        edge = hexrgb('#4A4160')   # tallest at the front, a pale iron line along the band's edges
        top_e = pts + axis * band_w * 0.5
        for e0, e1 in ((top_e, top_e + axis * 0.004), (pts - axis * band_w * 0.5 - axis * 0.004, pts - axis * band_w * 0.5)):
            V, F = [], []
            for j in range(n):
                V += [e0[j] + rad[j] * 0.0075, e1[j] + rad[j] * 0.0075]
            for j in range(n):
                a_, b_ = 2 * j, 2 * ((j + 1) % n)
                F.append([a_, b_, b_ + 1, a_ + 1])
            acc.add(np.array(V), F, slot, hw, edge)
        nb = spikes
        for k in range(nb):
            a0 = (k + rng.random() * 0.15) / nb
            j0 = int(round(front + a0 * n)) % n
            j1 = int(round(front + (a0 + 0.9 / nb) * n)) % n
            jm = int(round(front + (a0 + 0.45 / nb) * n)) % n
            fr = 0.5 + 0.5 * math.cos(2 * math.pi * (a0 + 0.45 / nb))       # 1 at the front, 0 at the back
            ln = spike_len * (0.32 + 0.68 * fr ** 1.5) * (0.65 + 0.7 * rng.random())
            if k == 0 or k == nb - 1:
                ln = max(ln, spike_len)                                          # the crown peaks over the brow
            b0 = top_e[j0] - axis * 0.004; b1 = top_e[j1] - axis * 0.004
            tip = top_e[jm] + axis * ln + rad[jm] * ln * 0.12 + np.cross(axis, rad[jm]) * (rng.random() - 0.5) * 0.012
            Vb = np.array([b0, b1, tip])
            nrm_ = rad[jm]
            add_solid(acc, Vb + nrm_ * 0.004, [[0, 1, 2]] if (np.cross(b1 - b0, tip - b0) @ nrm_) > 0 else [[0, 2, 1]], 0.008, slot, hw,
                      col * (0.82 + 0.3 * rng.random()))
    if kind in ('dark', 'spiky', 'flame'):
        ss_ = spike_slot or slot
        for k in range(spikes):
            a = (k + 0.5) / spikes
            j = int(round(front + a * n)) % n
            fr = math.cos(2 * math.pi * a)
            ln = spike_len * (0.5 + 0.5 * (0.5 + 0.5 * fr) ** 2) * (0.8 + 0.4 * rng.random())
            b0 = pts[j] + axis * band_w * 0.3 + rad[j] * 0.002
            d = unit(axis + rad[j] * flare)
            sd = np.cross(axis, rad[j])
            if kind == 'flame':
                P = [b0 + d * ln * t + sd * 0.012 * math.sin(t * 4 + k * 1.7) + rad[j] * 0.012 * t * t for t in np.linspace(0, 1, 7)]
                rr = 0.017 * np.array([0.8, 1.0, 0.95, 0.8, 0.6, 0.35, 0.05])
                V, F = tube_mesh(np.array(P), rr, segs=6)
                C = np.array([WHITE * (1.0 - 0.55 * min(vi // 6, 6) / 6) for vi in range(len(V))])
                acc.add(V, F, 'glow', hw, C)
            else:
                kink = unit(d + rad[j] * (rng.random() - 0.5) * 0.5 + sd * (rng.random() - 0.5) * 0.5)
                P = np.array([b0 - d * 0.004, b0 + d * ln * 0.45, b0 + d * ln * 0.45 + kink * ln * 0.55])
                r0 = 0.012 if kind == 'dark' else 0.0065
                V, F = tube_mesh(P, np.array([r0, r0 * 0.55, 0.0006]), segs=4 if kind == 'dark' else 5)
                acc.add(V, F, ss_, hw, col * (0.8 + 0.3 * rng.random()))
        if jewel:
            jc = pts[front] + rad[front] * 0.011
            V, F = sphere(jc, 0.011, rings=5, segs=8, scale=(1.0, 1.3, 0.6), frame=(unit(np.cross(axis, rad[front])), axis, rad[front]))
            acc.add(V, F, 'glow' if gem_glow else 'accent', hw, WHITE if gem_glow else hexrgb(jewel))
    if feather:
        want = unit(body.hz * math.cos(0.6) + body.hx * feather_side * math.sin(0.6))
        j = int(np.argmax(rel @ want))
        b0 = pts[j] + axis * band_w * 0.1 + rad[j] * 0.014
        d = unit(axis + rad[j] * 0.28 - body.hz * 0.12)
        if kind == 'tiered':   # tucked in at the front of the tiers, leaning a little to the side, its eye to the front
            b0 = pts[j] + axis * band_w * 0.45 + rad[j] * 0.01
            d = unit(axis + body.hx * feather_side * 0.16 + body.hz * 0.04)
            peacock_feather(acc, b0, d, unit(body.hz + body.hx * feather_side * 0.15), hw,
                            length=feather if isinstance(feather, float) else 0.24, width=0.066, barbs=False)
            return
        peacock_feather(acc, b0, d, rad[j], hw, length=feather if isinstance(feather, float) else 0.24)


def peacock_feather(acc, base, d, facing, w, length=0.24, width=0.085, rows=24, cols=13, barbs=True):
    """A peacock feather: a pale quill, thin barbs low down, and the broad vane round the eye at the top
    (navy pupil, blue, turquoise, bronze and green rings)."""
    d = unit(d)
    side = unit(np.cross(d, facing))
    back = -unit(np.cross(side, d))
    V, C = [], []
    eye = 0.8
    stops = [(0.0, '#10206E'), (0.35, '#10206E'), (0.5, '#2A6CD8'), (0.68, '#2CC0C0'), (0.86, '#E0B848'), (1.04, '#48B048'),
             (1.35, '#5C9A30'), (2.4, '#3E6A22')]
    sd = [s for s, _ in stops]; sc = np.array([hexrgb(c) for _, c in stops])
    for i in range(rows):
        u = 0.45 + 0.55 * i / (rows - 1)
        x = (u - 0.45) / 0.55
        Wu = width * 0.5 * max(0.0, math.sin(math.pi * min(1.0, x ** 0.65))) ** 0.5 * (0.35 + 0.65 * smoothstep(0.0, 0.5, x))
        sp = base + d * length * u + back * length * 0.06 * u * u
        for j in range(cols):
            v = j / (cols - 1) * 2 - 1
            V.append(sp + side * v * Wu - d * abs(v) * Wu * 0.18)
            du, dv = (u - eye) * length, v * Wu
            dd = math.sqrt((du / 0.032) ** 2 + (dv / 0.024) ** 2)
            c = np.array([np.interp(dd, sd, sc[:, k]) for k in range(3)])
            C.append(c * (0.85 + 0.15 * (1 - abs(v))))
    acc.add(np.array(V), grid(rows, cols), 'accent', w, np.clip(np.array(C), 0, 1))
    q = np.array([base + d * length * t + back * length * 0.06 * t * t for t in np.linspace(0, 1, 8)])
    V, F = tube_mesh(q, np.linspace(0.0026, 0.0009, 8), segs=5)
    acc.add(V, F, 'white', w, hexrgb('#E0D8B8'))
    for k in range(7 if barbs else 0):   # loose barbs along the bare lower quill
        t = 0.15 + 0.3 * k / 6
        p0 = base + d * length * t + back * length * 0.06 * t * t
        for sg in (1, -1):
            V = np.array([p0, p0 + side * sg * 0.022 + d * 0.012, p0 + side * sg * 0.022 + d * 0.016, p0 + d * 0.006])
            acc.add(V, [[0, 1, 2, 3]], 'accent', w, hexrgb('#5C8A34'))


# ---------------------------------------------------------------- hair

def long_hair(acc, body, surf, color='#141010', length=0.55, phi=10, span=92, ncol=28, rows=18, front=(2, 2), front_len=None,
              front_fwd=0.3, skin=None, seed=5, sway=0.6, gray=0.0, volume=0.008, wave=0.0, cap=None, out=0.22, gravity=0.85,
              stiff=0.7, ragged=0.06, lock_gap=None, thick=0.03, flat=0.35, extra=7, sheen=0.35, hem=None, front_theta=100,
              gap_end=None, lift=0.25, back_pull=0.0, front_phi=None):
    """Long loose hair: a sculpted cap, then one continuous curtain of hair from the back of the head
    (strands in the colour, a sheen near the crown, a ragged hem), a few loose locks over it, and
    optional locks falling in front of the shoulders."""
    style = dict(volume=volume, grooves=46, groove_depth=0.16, back_volume=0.007, gray=gray * 0.4)
    if cap:
        style.update(cap)
    Wd.hair_cap(acc, body, surf, style, color, edge=skin)
    c = Wd.skull(body)
    rng = np.random.default_rng(seed)
    gap = lock_gap if lock_gap is not None else 0.008
    base = hexrgb(color)
    cols = []
    for i in range(ncol):
        u = i / (ncol - 1)
        theta = 180 - span + 2 * span * u
        root, nn = I.scalp_root(body, surf, c, theta, phi)
        sd = math.sin(math.radians(theta))
        dirn = unit(-body.hy + body.hx * sd * out + nn * lift - body.hz * back_pull * abs(sd))   # back_pull: the side strands
        ln = length * (1 + ragged * (rng.random() - 0.5) * 2) * (1 - 0.25 * abs(u - 0.5) ** 2)       # fall behind the shoulders
        pts = comb_lock(surf, root - nn * 0.003, nn, dirn, ln, 18, gap, gravity=gravity, stiff=stiff, seed=seed, curl=wave)
        cols.append(pts)
    if hem is not None:   # cut (or let fall) every strand to one level, a fraction `hem` of the way from the shortest
        up = body.hy      # strand's end to the longest's, for a straight hem across the back
        ends = np.array([c_[-1] @ up for c_ in cols])
        lvl = ends.max() + (ends.min() - ends.max()) * hem
        for i, c_ in enumerate(cols):
            tgt = lvl + 0.012 * (rng.random() - 0.5)
            hs = c_ @ up
            if hs[-1] < tgt:          # too long: stop where it crosses the hem
                k = int(np.argmax(hs < tgt))
                f = (hs[k - 1] - tgt) / max(1e-6, hs[k - 1] - hs[k])
                cols[i] = np.concatenate([c_[:k], [c_[k - 1] * (1 - f) + c_[k] * f]])
            else:                     # too short: let it hang on down to the hem
                d_ = unit(c_[-1] - c_[-2]) if len(c_) > 1 else -up
                d_ = unit(d_ * 0.3 - up)
                ext, p_ = [], c_[-1]
                while p_ @ up > tgt + 1e-4:
                    st = min(0.02, (p_ @ up - tgt) / max(0.2, -(d_ @ up)))
                    p_, _ = surf.project(p_ + d_ * st, gap_end if gap_end is not None else gap * 1.5)
                    ext.append(p_)
                    if len(ext) > 40:
                        break
                cols[i] = np.concatenate([c_, np.array(ext)]) if ext else c_
    cols = [resample(c_, rows) for c_ in cols]
    G = np.stack(cols, 1)
    for _ in range(2):   # keep neighbouring strands together
        G[:, 1:-1] = (G[:, :-2] + 2 * G[:, 1:-1] + G[:, 2:]) / 4
    for r in range(1, rows):
        g_r = gap * (1 + 0.5 * r / rows)
        if gap_end is not None:   # stand further off lower down, clear of armour over the back
            g_r = g_r + (gap_end - g_r) * float(smoothstep(0.25, 0.5, r / rows))
        for i in range(ncol):
            G[r, i], _ = surf.project(G[r, i], g_r)
    V = G.reshape(-1, 3)
    hw = onehot('head')
    C, W = [], []
    hi = np.clip(base * 2.4 + 0.06, 0, 1)
    for vi, p in enumerate(V):
        r, i = divmod(vi, ncol)
        t = r / (rows - 1)
        cc = base * (0.86 + 0.14 * (0.5 + 0.5 * math.sin(i * 2.7 + r * 0.35)))
        cc = mix(cc, hi, sheen * math.exp(-((t - 0.12) / 0.08) ** 2) * (0.6 + 0.4 * math.sin(i * 1.3)))
        if gray:
            cc = mix(cc, hexrgb('#9a948c'), gray * 0.5 * (math.sin(i * 3.1) > 0.4))
        C.append(cc)
        k = float(smoothstep(0.1, 0.5, t))
        w = hw * (1 - k) + torso_weights(surf.weights_at(p)) * k
        ks = float(smoothstep(0.3, 1.0, t)) * sway
        W.append(w * (1 - ks) + (onehot('hairA') * 0.4 + onehot('hairB') * 0.6) * ks)
    acc.add(V, grid(rows, ncol), 'hair', np.array(W), np.clip(np.array(C), 0, 1))
    lg = gap + 0.006

    def lock(theta, ph, ln, w, fwd=0.0, sw=sway, k=0):
        root, nn = I.scalp_root(body, surf, c, theta, ph)
        sd = math.sin(math.radians(theta))
        dirn = unit(-body.hy + body.hx * sd * out + body.hz * fwd + nn * min(0.25, lift + 0.05))
        pts = comb_lock(surf, root - nn * 0.002, nn, dirn, ln, 14, lg, gravity=gravity, stiff=stiff, seed=k + seed * 17, curl=wave)
        lock_geometry(acc, surf, pts, w, w * flat, color, tip_w=0.4, segs=6, gray=gray, sway=sw)
    for k in range(extra):   # loose locks over the curtain
        theta = 180 - span * 0.5 + span * rng.random()
        lock(theta, phi - 4, length * (0.85 + 0.2 * rng.random()), thick * (0.7 + 0.3 * rng.random()), k=k)
    fl = front_len if front_len is not None else length * 0.7
    for sg, cnt in ((1, front[0]), (-1, front[1])):
        for i in range(cnt):
            theta = sg * (front_theta + 10 * i)
            lock(theta, (phi - 14 if front_phi is None else front_phi) - 6 * i, fl * (0.9 + 0.2 * rng.random()),
                 thick * (0.9 + 0.2 * rng.random()), fwd=front_fwd, sw=0, k=50 + i)


def beard_mass(acc, body, surf, color, length=0.3, width=0.062, thick=0.03, gray=0.0, narrow=0.3, fwd=0.35, cols=23, rows=15,
               seed=3, streak='#A8A39A', jaw_up=0.05, jaw_back=0.075, gravity=0.55, stiff=0.85, point=0.35, tip=0.1):
    """A long beard as one groomed mass: rooted along the jaw from ear to ear, it falls over the throat onto the
    chest, thick below the chin and thinning to soft ends. A closed shell (not separate locks), its strands drawn
    in the colour and in shallow waves across the front."""
    hx, hy, hz = body.hx, body.hy, body.hz
    chin_c = body.chin + hz * 0.004 - hy * 0.008
    rng = np.random.default_rng(seed)
    paths = []
    for c in range(cols):
        u = c / (cols - 1) * 2 - 1
        a = u * math.pi / 2
        root = chin_c + hx * width * math.sin(a) + hy * jaw_up * (1 - math.cos(a)) - hz * jaw_back * (1 - math.cos(a))
        loc, nn, i, d = surf.nearest(root)
        ln = length * (1 - point * u * u) * (1 + 0.05 * (rng.random() - 0.5))
        pts = comb_lock(surf, loc, nn, unit(-hy + hz * fwd + hx * u * 0.08), ln, 16, 0.006, gravity=gravity, stiff=stiff, seed=seed + c)
        paths.append(resample(pts, rows))
    G = np.stack(paths, 1)
    for _ in range(2):   # one mass: neighbouring strands stay together
        G[:, 1:-1] = (G[:, :-2] + 2 * G[:, 1:-1] + G[:, 2:]) / 4
    N = np.zeros_like(G)
    T = np.zeros(G.shape[:2])
    for r in range(rows):
        t = r / (rows - 1)
        for c in range(cols):
            u = c / (cols - 1) * 2 - 1
            p = G[r, c].copy()
            p[0] *= 1 - narrow * t   # gathered towards the ends
            G[r, c], _ = surf.project(p, 0.006)
            nn = surf.nearest(G[r, c])[1]
            N[r, c] = unit(nn * 0.5 + hz * 0.8)
            prof = smoothstep(0.0, 0.14, t) * (1 - (1 - tip) * t) + 0.12
            T[r, c] = thick * prof * (1 - 0.75 * u ** 4) * (1 + 0.12 * math.sin(u * math.pi * 7 + t * 5))
    front = G + N * T[..., None]
    M = 2 * cols
    loops = np.concatenate([front, G[:, ::-1]], 1)   # each row: across the front, back across the inside
    V = loops.reshape(-1, 3)
    F = [[r * M + j, r * M + (j + 1) % M, (r + 1) * M + (j + 1) % M, (r + 1) * M + j] for r in range(rows - 1) for j in range(M)]
    j0 = cols // 2
    n0 = np.cross(V[F[j0][1]] - V[F[j0][0]], V[F[j0][3]] - V[F[j0][0]])
    if n0 @ hz < 0:
        F = [f[::-1] for f in F]
    V = list(V)
    for r, want in ((0, hy), (rows - 1, -hy)):   # close the ends
        ring_ = loops[r]
        cidx = len(V)
        V.append(ring_.mean(0) + want * 0.004)
        cap = [[r * M + j, r * M + (j + 1) % M, cidx] for j in range(M)]
        if sum(np.cross(V[f[1]] - V[f[0]], V[f[2]] - V[f[0]]) @ want for f in cap) < 0:
            cap = [f[::-1] for f in cap]
        F += cap
    V = np.array(V)
    base, st = hexrgb(color), hexrgb(streak)
    hw = onehot('head')
    C, W = [], []
    for vi, p in enumerate(V):
        if vi >= rows * M:
            r, j = (0 if vi == rows * M else rows - 1), 0
        else:
            r, j = divmod(vi, M)
        t = r / (rows - 1)
        c = j if j < cols else M - 1 - j
        u = c / (cols - 1) * 2 - 1
        k = 1.0 if j < cols else 0.78
        cc = base * (0.88 + 0.12 * math.sin(u * math.pi * 9 + t * 2.3)) * k
        cc = mix(cc, st, (0.35 + 0.5 * gray) * (math.sin(u * math.pi * 13 + 1.7 + t * 1.5) > 0.55))
        C.append(cc)
        kk = float(smoothstep(0.08, 0.5, t))
        W.append(hw * (1 - kk) + torso_weights(surf.weights_at(p)) * kk)
    acc.add(V, F, 'hair', np.array(W), np.clip(np.array(C), 0, 1))


def wild_hair(acc, body, surf, color='#8a8680', length=0.4, n=34, skin=None, seed=7, thick=0.022, flat=0.6, gravity=0.35, stiff=0.85,
              curl=0.5, volume=0.012, gray=0.0, span=120, sway=0.5):
    """Matted, tangled hair standing out from the head in all directions before it falls (ghosts and demons)."""
    style = dict(volume=volume, grooves=30, groove_depth=0.35, back_volume=0.008, clumpy=0.8, gray=gray * 0.4)
    Wd.hair_cap(acc, body, surf, style, color, edge=skin)
    c = Wd.skull(body)
    rng = np.random.default_rng(seed)
    for k in range(n):
        theta = (180 - span + 2 * span * rng.random()) if k % 5 else (rng.random() - 0.5) * 120
        ph = -20 + 70 * rng.random() if k % 5 else 30 + 30 * rng.random()
        root, nn = I.scalp_root(body, surf, c, theta, ph)
        dirn = unit(nn * 1.0 - body.hy * 0.5 + rng.normal(0, 0.35, 3))
        pts = comb_lock(surf, root - nn * 0.002, nn, dirn, length * (0.5 + 0.7 * rng.random()), 12, 0.01, gravity=gravity, stiff=stiff,
                        seed=k + seed * 13, curl=curl)
        lock_geometry(acc, surf, pts, thick * (0.6 + 0.6 * rng.random()), thick * flat, color, tip_w=0.15, segs=5, gray=gray, sway=sway)


def bun(acc, body, surf, color='#141010', size=0.055, phi=-26, skin=None, flowers=None, cap=None):
    """Hair combed back into a coiled bun at the nape, with an optional ring of jasmine."""
    style = dict(volume=0.0055, grooves=56, groove_depth=0.12, back_volume=0.004)
    if cap:
        style.update(cap)
    Wd.hair_cap(acc, body, surf, style, color, edge=skin)
    c = Wd.skull(body)
    hw = onehot('head')
    root, nn = I.scalp_root(body, surf, c, 180, phi)
    fz = unit(nn)
    fx = unit(np.cross(body.hy, fz))
    fy = np.cross(fz, fx)
    cen = root + fz * size * 0.3
    V, F = sphere(cen, size * 0.5, rings=10, segs=18, scale=(1.15, 0.9, 0.8), frame=(fx, fy, fz))
    base = hexrgb(color)
    C = []
    for v in V:
        d = v - cen
        a = math.atan2(d @ fy, d @ fx)
        rr = math.hypot(d @ fx, d @ fy)
        C.append(base * (0.75 + 0.25 * math.sin(a * 3 + rr * 160)))
    acc.add(V, F, 'hair', hw, np.clip(np.array(C), 0, 1))
    if flowers:
        pts = [cen - fz * size * 0.12 + (fx * math.cos(a) * 1.2 + fy * math.sin(a) * 0.95) * size * 0.5 for a in np.linspace(0, 2 * math.pi, 23)[:-1]]
        for p in pts:
            V, F = sphere(p, 0.0075, rings=4, segs=6)
            acc.add(V, F, 'white', hw, hexrgb(flowers))


def braid(acc, body, surf, color='#141010', length=0.58, width=0.026, skin=None, tie='#B02020', cap=None, phi=-28,
          tassel=None):
    """Hair drawn back into one long plait down the back: interlocking lobes, a red tie and a tassel."""
    style = dict(volume=0.005, grooves=60, groove_depth=0.12, back_volume=0.004)
    if cap:
        style.update(cap)
    Wd.hair_cap(acc, body, surf, style, color, edge=skin)
    c = Wd.skull(body)
    root, nn = I.scalp_root(body, surf, c, 180, phi)
    path = comb_lock(surf, root, nn, unit(-body.hy - body.hz * 0.3), length, 24, width * 0.6, gravity=0.9, stiff=0.55, seed=2)
    nl = max(6, int(length / (width * 0.62)))
    P = resample(path, nl + 1)
    base = hexrgb(color)

    def wts(t):
        return onehot('head') * (1 - smoothstep(0.0, 0.2, t)) + (onehot('hairA') * 0.4 + onehot('hairB') * 0.6) * smoothstep(0.0, 0.2, t)
    for k in range(nl):
        t = k / max(nl - 1, 1)
        p = P[k]
        T = unit(P[k + 1] - P[k])
        loc, sn, ti, dd = surf.nearest(p)
        side = unit(np.cross(T, sn))
        sg = 1 if k % 2 else -1
        ad = unit(T * math.cos(0.6) + side * math.sin(0.6) * sg)
        fz = unit(sn - ad * (sn @ ad))
        fx = np.cross(ad, fz)
        r = width * 0.5 * (1 - 0.4 * t)
        V, F = sphere(p + side * r * 0.35 * sg, r, rings=5, segs=8, scale=(0.75, 1.25, 0.6), frame=(fx, ad, fz))
        C = np.array([base * (0.7 + 0.3 * abs(((v - p) @ ad) / (r * 1.25))) for v in V])
        acc.add(V, F, 'hair', wts(t), np.clip(C, 0, 1))
    e = P[-1]
    T = unit(P[-1] - P[-2])
    V, F = tube_mesh(np.array([e - T * 0.006, e + T * 0.012]), width * 0.32, segs=8, cap_end=False)
    acc.add(V, F, 'accent', wts(1.0), hexrgb(tie))
    if tassel:   # a paranda: red cord wound round the plait's end, three tassels on gold beads
        tc = hexrgb(tassel)
        V, F = tube_mesh(np.array([e - T * 0.002, e + T * 0.016, e + T * 0.03]), np.array([width * 0.34, width * 0.3, width * 0.22]), segs=8)
        acc.add(V, F, 'accent', wts(1.0), tc)
        loc, sn, ti, dd = surf.nearest(e)
        sd = unit(np.cross(T, sn))
        for i in (-1, 0, 1):
            o = e + T * 0.03 + sd * i * 0.0055
            d = unit(T + sd * i * 0.22)
            V, F = sphere(o + d * 0.004, 0.0042, rings=4, segs=6)
            acc.add(V, F, 'gold', wts(1.0), WHITE)
            V, F = tube_mesh(np.array([o + d * 0.007, o + d * 0.03, o + d * (0.06 + 0.008 * (i == 0))]), np.array([0.0035, 0.0058, 0.0012]), segs=6)
            acc.add(V, F, 'accent', wts(1.0), tc * (0.9 + 0.1 * (i == 0)))
        return
    V, F = tube_mesh(np.array([e + T * 0.01, e + T * 0.04, e + T * 0.075]), np.array([width * 0.3, width * 0.36, width * 0.08]), segs=8)
    acc.add(V, F, 'hair', wts(1.0), base)


def ponytail(acc, body, surf, color='#141010', length=0.34, skin=None, tie='#1A1A1A', phi=6, cap=None, seed=9):
    """Hair pulled back tight into a ponytail high on the back of the head."""
    style = dict(volume=0.0045, grooves=64, groove_depth=0.1, back_volume=0.003)
    if cap:
        style.update(cap)
    Wd.hair_cap(acc, body, surf, style, color, edge=skin)
    c = Wd.skull(body)
    root, nn = I.scalp_root(body, surf, c, 180, phi)
    hw = onehot('head')
    tie_c = root + nn * 0.012
    side = unit(np.cross(body.hy, nn))
    up = unit(np.cross(nn, side))
    V, F = tube_mesh(np.array([tie_c - nn * 0.012, tie_c + nn * 0.006]), 0.015, segs=10, cap_end=False)
    acc.add(V, F, 'dark', hw, hexrgb(tie))
    rng = np.random.default_rng(seed)
    for k in range(5):
        o = side * (k - 2) * 0.006 + up * 0.004 * ((k % 2) - 0.5)
        d = unit(-body.hy * 0.55 - body.hz * 0.5 + nn * 0.4 + side * (k - 2) * 0.06)
        pts = comb_lock(surf, tie_c + nn * 0.006 + o, nn, d, length * (0.88 + 0.24 * rng.random()), 12, 0.016, gravity=0.8, stiff=0.78, seed=k + 31)
        lock_geometry(acc, surf, pts, 0.022, 0.013, color, tip_w=0.3, segs=6, sway=0.8, follow_body=False)


# ---------------------------------------------------------------- saris, blouses, skirts

def skirt(acc, body, surf, color, border=None, length=1.0, flare=0.03, rise=0.0, gap=0.008, folds=11, fold_amp=0.007, border_w=0.05,
          trim=None, slot='cloth', ragged=0.0, hem=None, pattern=None):
    """A wrapped skirt cut from the MakeHuman skirt helper (sari underskirt, ghagra, robe, kurta tail)."""
    lv = O.levels(body)
    top = lv['waist'] + rise
    hm = lv['knee'] + (lv['ankle'] - lv['knee']) * length if hem is None else hem
    base, bord = hexrgb(color), hexrgb(border or color)

    def fold(P):
        a = np.arctan2(P[:, 0], P[:, 2]); y = P[:, 1]
        amp = fold_amp * smoothstep(top - 0.08, hm, y) + 0.0015
        return amp * np.sin(a * folds + np.sin(y * 7) * 0.8) + amp * 0.4 * np.sin(a * folds * 2.1 + 1)

    yb, yt = hm + border_w, hm + border_w + 0.012   # the border's upper edge, the zari line's centre

    def col(V):
        y = V[:, 1]
        c = np.tile(base, (len(V), 1)) * np.clip(1 + 9 * fold(V), 0.82, 1.1)[:, None]
        if pattern:
            a = np.arctan2(V[:, 0], V[:, 2])
            dots = (np.sin(a * 40) * np.sin(y * 70) > 0.8)
            c = mix(c, hexrgb(pattern), dots * 0.6)
        c = mix(c, bord, smoothstep(yb + 0.003, yb, y))   # the mesh is cut at both heights: a crisp edge
        if trim:
            c = mix(c, hexrgb(trim), smoothstep(yt + 0.0055, yt + 0.004, y) * smoothstep(yt - 0.0055, yt - 0.004, y))
        return np.clip(c, 0, 1)
    cuts = ([yb, yb + 0.003] if border and border != color else []) + ([yt - 0.0055, yt - 0.004, yt + 0.004, yt + 0.0055] if trim else [])
    P, f = Wd.helper_garment(acc, body, surf, 'helper-skirt', lambda c: (c[:, 1] < top + 0.03) & (c[:, 1] > hm), gap,
                             loose=lambda P: flare * smoothstep(top, hm, P[:, 1]) ** 1.3, slot=slot, color=col, folds=fold,
                             ragged=ragged, hem_y=hm if not ragged else None, slices=() if ragged else cuts, top_cut=top)
    return P, f, top, hm


def skirt_pleats(acc, body, P, f, top, bottom, color, border=None, x0=0.02, width=0.1, n=7, slot='cloth', border_w=0.05, depth=0.009,
                 zig=0.0):
    """The fan of pleats tucked in at the navel, laid over the skirt and falling to its hem (zig: the folds' edges
    end in points)."""
    from mathutils import Vector
    from mathutils.bvhtree import BVHTree
    bvh = BVHTree.FromPolygons([tuple(p) for p in P], [list(x) for x in f])
    rows, cols = 16, n * 2 + 1
    base, bord = hexrgb(color), hexrgb(border or color)
    lv = O.levels(body)
    V, C, W = [], [], []
    zprev = None
    yb = bottom + border_w
    ys = list(np.linspace(top - 0.012, yb + 0.003, rows - 3)) + [yb, (yb + bottom - 0.008) / 2, bottom - 0.008] if border else \
        list(np.linspace(top - 0.012, bottom - 0.008, rows))
    for r, y in enumerate(ys):
        t = r / (rows - 1)
        wdt = width * (0.7 + 0.5 * t)
        for c in range(cols):
            u = c / (cols - 1) - 0.5
            x = x0 + u * wdt
            hit = bvh.ray_cast(Vector((x, y, 0.8)), Vector((0, 0, -1.0)), 1.6)
            zs = hit[0][2] if hit[0] is not None else (zprev if zprev is not None else 0.15)
            if c == cols // 2:
                zprev = zs
            V.append([x, y - (zig if (c % 2 and r == rows - 1) else 0.0), zs + 0.0035 + (depth if c % 2 else 0.0) * (0.35 + 0.65 * t)])
            C.append(mix(base, bord, float(y < yb + 0.001)) * (0.84 if c % 2 == 0 else 1.0))
            k = float(smoothstep(top, lv['knee'], y))
            k2 = float(smoothstep(lv['knee'], bottom, y))
            W.append(onehot('hips') * (1 - k) + (onehot('thighL') + onehot('thighR')) * 0.5 * k * (1 - k2) + (onehot('shinL') + onehot('shinR')) * 0.5 * k * k2)
    acc.add(np.array(V), grid(rows, cols), slot, np.array(W), np.clip(np.array(C), 0, 1))


def blouse(acc, body, surf, color, sleeve=0.42, under=0.075, neck_front=0.06, neck_back=0.03, thick=0.0042, trim=None,
           slot='cloth2', long=False, bottom=None):
    """A fitted choli (or a longer top when long=True): bust and upper back, short sleeves, a scoop neck."""
    h = body.heads; V = body.v; g = body.gi; q = surf.quads; Wb = body.W
    x, y, z = V[:, 0], V[:, 1], V[:, 2]
    torso = Wb[:, g['chest']] + Wb[:, g['spine']] + Wb[:, g['neck']] * 0.6 + Wb[:, g['shL']] + Wb[:, g['shR']] + Wb[:, g['hips']] * (1.0 if long else 0.0)
    lo = (O.levels(body)['waist'] if long else h['chest'][1] - under * body.height / 1.65) if bottom is None else bottom
    front = z > h['chest'][2] - 0.02
    ny = h['neck'][1]
    nl = np.where(front, ny - 0.012 - neck_front * np.exp(-(x / 0.055) ** 2), ny - neck_back)
    m = (torso > 0.4) & (y > lo) & (y < nl)
    for S in 'LR':
        a, b = h['arm' + S], h['fore' + S]
        ax = b - a; L = np.linalg.norm(ax); ax = ax / L
        t = ((V - a) @ ax) / L
        arm = Wb[:, g['arm' + S]] + Wb[:, g['sh' + S]] * 0.5
        m |= (arm > 0.35) & (t < sleeve) & (y > lo) & (y < ny - 0.01)
    sel = m[q].all(1)
    base = hexrgb(color)
    out, F, P, N = layer(acc, surf, sel, 1, lambda P, N: np.full(len(P), thick), lambda P: np.tile(base, (len(P), 1)), slot, smooth_edges=8)
    if trim:
        for loop in Wd.boundary_loops(F):
            if len(loop) < 8:
                continue
            pts = np.asarray(out)[loop]
            nrm = np.array([surf.nearest(p)[1] for p in pts])
            band(acc, surf, pts + nrm * 0.0008, nrm, 0.008, 0.0025, 'gold', WHITE, closed=True)


def pallu(acc, body, surf, color, border=None, side=1, width=0.24, hang_to=None, gap=0.014, slot='cloth', border_w=0.03,
          end_w=0.14, zari=None, cols=11, start_y=None, top_out=0.42, over=None, front_k=1.0, drift=0.002, start_dy=0.0):
    """The free end of a sari (or an odhni): from the waist on the far side, diagonally across the chest,
    over one shoulder and hanging down the back, with a broad border and a decorated end. `over` set: the cloth
    falls straight down the back once it is that far below the top of the shoulder (else it crosses the back).
    front_k: its width across the chest (gathered) against the width it spreads to down the back; drift: how far the
    hanging end leans away from the body."""
    h = body.heads; lv = O.levels(body)
    S = 'L' if side > 0 else 'R'
    shx = abs(h['arm' + S][0])
    top = np.array([top_out * shx * side, lv['shoulder'] + 0.05 * body.height / 1.7, h['chest'][2] - 0.02])
    low = np.array([-0.85 * shx * side, (lv['waist'] if start_y is None else start_y) + start_dy, h['hips'][2]])
    c = (top + low) / 2
    ax = unit(np.cross(top - low, [0, 0, 1.0]))
    if ax[1] < 0:
        ax = -ax
    pts, nrm = ring(surf, c, ax, gap, n=120, reach=0.6)
    n = len(pts)
    zc = h['spine'][2]
    fr = np.nonzero(pts[:, 2] > zc)[0]
    i0 = int(fr[np.argmin(pts[fr, 1])])
    itop = int(np.argmax(pts[:, 1]))
    best = None
    for dstep in (1, -1):
        i, backs = i0, 0
        while i != itop:
            i = (i + dstep) % n
            backs += pts[i, 2] < zc - 0.03
        if best is None or backs < best[1]:
            best = (dstep, backs)
    dstep = best[0]
    idx = [i0]
    i = i0
    while i != itop:
        i = (i + dstep) % n; idx.append(i)
    stop_y = h['chest'][1] + 0.01 if over is None else pts[itop, 1] - over
    while True:
        i = (i + dstep) % n
        if pts[i, 1] < stop_y or len(idx) > n:
            break
        idx.append(i)
    arc = resample(pts[idx], max(8, int(np.sum(np.linalg.norm(np.diff(pts[idx], axis=0), axis=1)) / 0.022)))

    def fit(q, g):
        loc, nn, ti, d = surf.nearest(q)
        off = (q - loc) @ nn
        if off < g:
            return loc + nn * g
        if off > 0.03:
            return loc + nn * (g + 0.012)
        return q
    rows1 = len(arc)
    ncol = max(cols - 4, 3) + 4
    rtop = int(np.argmax(arc[:, 1]))

    def offsets(hw):   # across the cloth: the edge stripes keep their width (crisp), the field between them scales
        inner = np.linspace(-hw + border_w + 0.002, hw - border_w - 0.002, ncol - 4)
        return np.concatenate([[-hw, -hw + border_w], inner, [hw - border_w, hw]])
    cols = ncol
    G = []
    prev = None
    for i in range(rows1):
        T = unit(arc[min(i + 1, rows1 - 1)] - arc[max(i - 1, 0)])
        loc, sn, ti, dd = surf.nearest(arc[i])
        across = unit(np.cross(sn, T))
        if across @ ax < 0:
            across = -across
        across = unit(across * 0.75 + ax * 0.25) if prev is None else unit(across * 0.6 + prev * 0.4)
        prev = across
        ytop = pts[itop, 1]
        narrow = 1 - 0.42 * math.exp(-((arc[i, 1] - ytop) / 0.07) ** 2)
        wk = front_k + (1 - front_k) * smoothstep(rtop - 2, rtop + 5, i)
        vs_ = offsets(max(width / 2 * narrow * wk, border_w * 2 + 0.01))
        row = []
        for j in range(cols):
            row.append(fit(arc[i] + across * vs_[j], gap + 0.0015 * math.sin(j * 1.9 + i * 0.7) + 0.006 * (1 - narrow)))
        G.append(row)
    G = np.array(G)
    ht = (lv['knee'] + 0.02) if hang_to is None else hang_to
    cols_pts = []
    nb = 7 if zari else 4   # rows in the end border (a zari end is striped)
    for j in range(cols):
        q = G[-1, j].copy()
        path = [q.copy()]
        while q[1] > ht and len(path) < 200:
            q = q + np.array([0, -0.02, -drift])
            q, nn = surf.project(q, gap + 0.006)
            path.append(q.copy())
        path = np.array(path)   # rows by length, with the end border's top edge a row of its own (crisp)
        arcl = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))])
        e = min(end_w, arcl[-1] * 0.6)
        ts = np.concatenate([np.linspace(0, max(arcl[-1] - e - 0.003, 0), 9), np.linspace(arcl[-1] - e, arcl[-1], nb)])
        cols_pts.append(np.stack([np.interp(ts, arcl, path[:, k]) for k in range(3)], 1))
    Hng = np.stack(cols_pts, 1)[1:]
    Gall = np.concatenate([G, Hng])
    rows = len(Gall)
    Vv = Gall.reshape(-1, 3)
    base, bord = hexrgb(color), hexrgb(border or color)
    zc_ = hexrgb(zari) if zari else None
    C, W = [], []
    yb = Hng[-1, :, 1].mean()
    for r in range(rows):
        for j in range(cols):
            p = Gall[r, j]
            e = j < 2 or j >= cols - 2
            endk = r >= rows - nb
            cc = bord if (e or endk) else base
            if endk and zc_ is not None and (rows - 1 - r) % 2 == 1:
                cc = mix(cc, zc_, 0.6)
            if zc_ is not None and j in (1, cols - 2):
                cc = mix(cc, zc_, 0.7)
            C.append(cc * (0.9 + 0.1 * math.sin(j * 1.9 + r * 0.7)))
            w = torso_weights(surf.weights_at(p))
            if r >= rows1:
                drop = G[-1, j, 1] - p[1]
                k = float(smoothstep(0.0, 0.35, drop))
                t2 = float(smoothstep(0.2, 0.7, drop))
                w = w * (1 - k) + (onehot('capeA') * (1 - t2) + onehot('capeB') * t2) * k
            W.append(w)
    acc.add(Vv, grid(rows, cols), slot, np.array(W), np.clip(np.array(C), 0, 1))


# ---------------------------------------------------------------- lamellar armour (sheet 06)

def compact(P, F, arrays=()):
    """Drop the vertices no face uses (after faces were cut away); renumber the faces."""
    used = np.unique(np.concatenate([np.asarray(f) for f in F])) if F else np.zeros(0, int)
    rm = -np.ones(len(P), int); rm[used] = np.arange(len(used))
    return P[used], [[int(rm[i]) for i in f] for f in F], [np.asarray(a)[used] for a in arrays]


def _edges(F):
    E = set()
    for f in F:
        for j in range(len(f)):
            a, b = f[j], f[(j + 1) % len(f)]
            E.add((min(a, b), max(a, b)))
    return np.array(sorted(E))


def _nbr_mean(Q, E, deg):
    acc_ = np.zeros_like(Q)
    np.add.at(acc_, E[:, 0], Q[E[:, 1]]); np.add.at(acc_, E[:, 1], Q[E[:, 0]])
    return acc_ / np.maximum(deg, 1)[:, None]


def fill_hollows(P, F, N, iters=40):
    """Push a surface out (never in) along its normals until its hollows are bridged: a rigid shell over the
    body does not follow the dips between the muscles."""
    E = _edges(F)
    deg = np.bincount(E.ravel(), minlength=len(P)).astype(float)
    Q = P.copy()
    for _ in range(iters):
        d = np.maximum(np.einsum('ij,ij->i', _nbr_mean(Q, E, deg) - Q, N), 0)
        Q = Q + N * (d * 0.8)[:, None]
    return Q


def shell2(acc, body, surf, sel, thick_fn, col_fn, slot, levels=1, smooth_edges=0, ys=(), ths=(), zc=0.0, cut_below=None,
           cut_above=None, rigid=0, ths_top=None):
    """A layer on the skin like layer(), but cut along heights (ys) and along angles round the body (ths, about the
    vertical axis through z = zc) BEFORE its thickness and colour are worked out, so that steps and seams in them
    come out crisp. thick_fn(P, N) and col_fn(P) see the cut mesh (skin points P). rigid: iterations of hollow
    filling (armour plate rather than cloth). ths_top: the angle cuts stop at this height. Returns (out, F, P, N)."""
    vs, f = submesh(surf.quads, sel)
    Vv, F, W = surf.V[vs], f.tolist(), surf.body.W[vs]
    for _ in range(levels):
        Vv, F, (W,) = Wd.subdivide(Vv, F, (W,))
    Vv = np.array(Vv, float)
    if smooth_edges:   # relax the cut-outs into clean curves
        for loop in Wd.boundary_loops(F):
            if len(loop) < 6:
                continue
            L = np.array(loop)
            for _ in range(smooth_edges):
                Q = Vv[L]
                Vv[L] = 0.5 * Q + 0.25 * (np.roll(Q, 1, 0) + np.roll(Q, -1, 0))
    P = np.zeros_like(Vv); N = np.zeros_like(Vv); W = np.array(W, float)
    for i, p in enumerate(Vv):
        loc, n, ti, d = surf.nearest(p)
        P[i] = loc; N[i] = n; W[i] = surf.bary_weights(loc, ti)
    D = np.zeros_like(P)
    if rigid:   # a stiff shell: smooth offset directions, hollows bridged (worked out before the cuts, then carried)
        E = _edges(F)
        deg = np.bincount(E.ravel(), minlength=len(P)).astype(float)
        for _ in range(6):
            N = N + _nbr_mean(N, E, deg)
            N = N / np.maximum(np.linalg.norm(N, axis=1), 1e-9)[:, None]
        D = fill_hollows(P, F, N, rigid) - P
    planes = sorted(set(list(ys) + [c for c in (cut_below, cut_above, ths_top) if c is not None]))
    if planes:
        P, F, (N, W, D) = Wd.slice_mesh(P, F, (N, W, D), planes)
        if cut_below is not None:
            F = [fc for fc in F if P[fc, 1].mean() > cut_below]
        if cut_above is not None:
            F = [fc for fc in F if P[fc, 1].mean() < cut_above]
    if len(ths):
        lim = np.inf if ths_top is None else ths_top + 1e-6   # above it the field jumps, so no face there is cut
        P, F, (N, W, D) = Wd.slice_mesh(P, F, (N, W, D), sorted(ths), axis=lambda Q: np.where(
            Q[:, 1] <= lim, np.arctan2(Q[:, 0], Q[:, 2] - zc), 100.0), wrap=2 * math.pi)
    P, F, (N, W, D) = compact(P, F, (N, W, D))
    N = N / np.maximum(np.linalg.norm(N, axis=1), 1e-9)[:, None]
    t = np.asarray(thick_fn(P, N), float)
    out = P + D + N * t[:, None]
    C = col_fn(P) if callable(col_fn) else col_fn
    acc.add(out, F, slot, W, C)
    return out, F, P, N


def box_mesh(c, u, v, n, a, b, d):
    """A box centred on c with half-sizes a, b, d along the right-handed frame (u, v, n); faces wound outwards."""
    V = [c + u * sx * a + v * sy * b + n * sz * d for sz in (-1, 1) for sy in (-1, 1) for sx in (-1, 1)]
    F = [[0, 2, 3, 1], [4, 5, 7, 6], [0, 1, 5, 4], [2, 6, 7, 3], [0, 4, 6, 2], [1, 3, 7, 5]]
    return np.array(V), F


def edge_band(acc, surf, pts, nrm, width, thick, slot, color, closed=True, step=0.006):
    """band() along a polyline, resampled evenly first (cut meshes give runs of nearly coincident points)."""
    pts = np.asarray(pts, float); nrm = np.asarray(nrm, float)
    loop = np.vstack([pts, pts[:1]]) if closed else pts
    L = np.sum(np.linalg.norm(np.diff(loop, axis=0), axis=1))
    n = max(6, int(L / step))
    q = resample(loop, n + (1 if closed else 0))
    q = q[:-1] if closed else q
    nn = np.array([surf.nearest(p)[1] for p in q])
    band(acc, surf, q + nn * 0.0006, nn, width, thick, slot, color, closed=closed)


def lamellar(acc, body, surf, leather='#4A3324', rows=6, plate_w=0.06, bottom=None, top=None, thick=0.0075, lap=0.0035,
             seam=0.0016, edge_w=0.015, lace_w=0.016, collar=0.088):
    """Lamellar cuirass (sheet 06, item 3): rows of small steel plates laced edge to edge, every row lapping over the
    one below with its seams staggered half a plate against it; a laced leather strip down the front, neck and
    armholes bound in leather, leather straps over the shoulders. Sleeveless. Steel is the 'metal' slot colour."""
    h = body.heads; V = body.v; g = body.gi; lv = O.levels(body)
    torso = body.W[:, g['chest']] + body.W[:, g['spine']] + body.W[:, g['hips']] * 0.6 + body.W[:, g['neck']] * 0.3
    arms = sum(body.W[:, g[n]] for n in ('armL', 'armR', 'foreL', 'foreR', 'handL', 'handR'))
    bottom = lv['waist'] - 0.004 if bottom is None else bottom
    neck_y = h['neck'][1]
    x, y, z = V[:, 0], V[:, 1], V[:, 2]
    shx, shy = abs(h['armL'][0]), h['armL'][1]
    ax_ = np.abs(x)
    armhole = ((ax_ - (shx + 0.01)) / 0.072) ** 2 + ((y - (shy - 0.07)) / 0.13) ** 2 < 1
    # the collar: everything within reach of the neck's axis is left bare, so the cuirass runs up over the
    # trapezius to the base of the neck (lower in front, where the neck leans forward)
    A, B = np.asarray(h['neck'], float), np.asarray(h['head'], float)
    t_ = np.clip(((V - A) @ (B - A)) / ((B - A) @ (B - A)), 0, 1)
    d_neck = np.linalg.norm(V - (A + t_[:, None] * (B - A)), axis=1)
    yoke_w = torso + sum(body.W[:, g[n]] for n in ('shL', 'shR') if n in g)
    m = (yoke_w > 0.4) & (arms < 0.5) & (y > bottom - 0.02) & (d_neck > collar) & ~armhole & (ax_ < shx - 0.012)
    sel = m[surf.quads].all(1)
    top = shy + 0.03 if top is None else top
    row_h = (top - bottom) / rows
    zc = h['spine'][2]
    band_v = (np.abs(y - h['chest'][1]) < 0.04) & (torso > 0.6) & (arms < 0.2)
    R = float(np.median(np.hypot(x[band_v], z[band_v] - zc))) if band_v.any() else 0.13
    mm = max(3, int(round(math.pi * R / plate_w - 0.25)))
    dth = math.pi / (mm + 0.25)        # no seam on the spine; the front one hides under the lacing
    hs, ho = seam / R, (seam + 0.0012) / R
    ths = [c + d for par in (0.0, 0.5) for k in range(-mm - 1, mm + 2) for c in [(k + par) * dth] for d in (-ho, -hs, hs, ho)
           if abs(c + d) < math.pi - 1e-3]
    ys = [v for k in range(1, rows) for v in (bottom + k * row_h - 0.0025, bottom + k * row_h)]
    tone_tab = 0.9 + 0.1 * np.random.default_rng(5).random((rows + 1, 4 * mm + 9))

    def rowinfo(P):
        yy = P[:, 1]
        rk = np.clip(np.floor((yy - bottom) / row_h + 1e-6), 0, rows - 1)
        frac = np.clip((yy - bottom) / row_h - rk, 0, 1)
        ph = np.arctan2(P[:, 0], P[:, 2] - zc) / dth - (rk % 2) * 0.5
        return rk, frac, ph, np.abs(ph - np.round(ph)) * dth * R

    def thick_fn(P, N):   # each row's lower edge stands proud over the top of the row below; the seams are sunk
        rk, frac, ph, dist = rowinfo(P)
        sunk = (dist < seam + 2e-4) & (P[:, 1] < top)    # over the shoulders (above top) one smooth yoke plate
        return thick + lap * (1 - frac) - 0.0013 * sunk

    def col(P):
        rk, frac, ph, dist = rowinfo(P)
        pid = (np.floor(ph + 0.5).astype(int) + 2 * mm + 4) % tone_tab.shape[1]
        sh = tone_tab[rk.astype(int), pid] * (0.78 + 0.26 * (1 - frac) ** 1.5)
        sh = np.where((dist < seam + 2e-4) & (P[:, 1] < top), sh * 0.42, sh)
        yk = smoothstep(top, top + 0.02, P[:, 1])
        sh = sh * (1 - yk) + 0.9 * yk
        return np.clip(np.tile(WHITE, (len(P), 1)) * sh[:, None], 0, 1)
    out, F, P, N = shell2(acc, body, surf, sel, thick_fn, col, 'metal', levels=1, smooth_edges=10, ys=ys, ths=ths, zc=zc,
                          cut_below=bottom, rigid=40, ths_top=top)
    lc = hexrgb(leather)
    # leather binding round the neck and the armholes (the bottom edge hides under the belt)
    for loop in Wd.boundary_loops(F):
        per = np.linalg.norm(np.diff(out[loop + loop[:1]], axis=0), axis=1).sum()
        if len(loop) < 8 or per < 0.12 or P[loop, 1].mean() < bottom + 0.03:   # no binding round a stray hole
            continue
        edge_band(acc, surf, out[loop], N[loop], edge_w, 0.004, 'wood', lc * 0.95, closed=True)
    # the laced strip down the front: leather with cross-stitches
    t_out = thick + lap + 0.0012
    from mathutils import Vector
    from mathutils.bvhtree import BVHTree
    sb = BVHTree.FromPolygons([tuple(p) for p in out], [list(f) for f in F])
    pts, nrm = [], []
    for yy in np.linspace(bottom + 0.004, neck_y - 0.062, 40):   # laid on the plates themselves
        hit = sb.ray_cast(Vector((0.0, yy, 0.5)), Vector((0, 0, -1.0)), 1.0)
        if hit[0] is None:
            continue
        nn = surf.nearest(np.array(hit[0]))[1]
        pts.append(np.array(hit[0]) + nn * 0.0012); nrm.append(nn)
    if len(pts) > 4:
        pts = resample(np.array(pts), 48)
        nrm = np.array([surf.nearest(p)[1] for p in pts])
        C = np.array([lc * (1.35 if (i // 2) % 2 else 0.9) * (1.0 if k in (1, 2) else 0.8) for i in range(len(pts)) for k in range(4)])
        band(acc, surf, pts, nrm, lace_w, 0.0035, 'wood', np.clip(C, 0, 1), closed=False)


def quilted_band(acc, body, surf, color='#B9AD94', top=None, height=0.05, thick=0.019, flare=0.01, every=0.032):
    """The quilted linen padding worn under the armour: a roll showing between the belt and the dhoti."""
    h = body.heads; V = body.v; g = body.gi; lv = O.levels(body)
    top = lv['waist'] - 0.004 if top is None else top
    bottom = top - height
    arms = sum(body.W[:, g[n]] for n in ('armL', 'armR', 'foreL', 'foreR', 'handL', 'handR'))
    m = (V[:, 1] > bottom - 0.025) & (V[:, 1] < top + 0.025) & (arms < 0.3)
    sel = m[surf.quads].all(1)
    zc = h['spine'][2]
    band_v = m & (np.abs(V[:, 1] - top) < 0.03)
    R = float(np.median(np.hypot(V[band_v, 0], V[band_v, 2] - zc))) if band_v.any() else 0.15
    n = max(8, int(round(2 * math.pi * R / every)))
    dth = 2 * math.pi / n
    hw = 0.0014 / R
    ths = [(k + 0.5) * dth - math.pi + d for k in range(n) for d in (-hw, hw)]
    base = hexrgb(color)

    def info(P):
        ph = (np.arctan2(P[:, 0], P[:, 2] - zc) + math.pi) / dth - 0.5
        dist = np.abs(ph - np.round(ph)) * dth * R
        return dist, np.clip((top - P[:, 1]) / height, 0, 1)

    def thick_fn(P, N):   # puffed between the stitched lines, flaring out over the dhoti at the bottom
        dist, v = info(P)
        puff = np.clip(dist / (dth * R / 2), 0, 1)
        return thick + flare * v + 0.004 * np.sqrt(puff) * np.sin(math.pi * np.clip(v * 0.9 + 0.05, 0, 1)) - 0.002 * (dist < 0.0015)

    def col(P):
        dist, v = info(P)
        puff = np.clip(dist / (dth * R / 2), 0, 1)
        c = np.tile(base, (len(P), 1)) * (0.86 + 0.14 * np.sqrt(puff))[:, None]
        return np.clip(np.where((dist < 0.0015)[:, None], c * 0.72, c), 0, 1)
    shell2(acc, body, surf, sel, thick_fn, col, 'cloth2', levels=1, ths=ths, zc=zc, cut_below=bottom, cut_above=top)


def plated_belt(acc, body, surf, y=None, width=0.044, gap=0.017, leather='#3A281C', plate=0.025,
                plates=(0.40, 0.78, -0.40, -0.78, math.pi - 0.40, math.pi - 0.78, -math.pi + 0.40, -math.pi + 0.78)):
    """A broad leather belt over the armour, with small square steel plates and a square steel buckle."""
    h = body.heads; lv = O.levels(body)
    y0 = lv['waist'] + 0.018 if y is None else y
    zc = h['spine'][2]
    pts, nrm = ring(surf, np.array([0, y0, zc]), [0, 1, 0], gap, n=96, reach=0.5)
    lc = hexrgb(leather)
    C = np.array([lc * (1.0 if k in (1, 2) else 0.75) for i in range(len(pts)) for k in range(4)])
    band(acc, surf, pts, nrm, width, 0.006, 'wood', C, closed=True, up=[0, 1, 0])
    th = np.arctan2(pts[:, 0], pts[:, 2] - zc)
    up = np.array([0, 1.0, 0])

    def frame_at(a):
        i = int(np.argmin(np.abs((th - a + math.pi) % (2 * math.pi) - math.pi)))
        n = unit(nrm[i] - up * (nrm[i] @ up))
        u = unit(np.cross(up, n))
        return pts[i] + n * 0.006, u, n

    for a in plates:
        c, u, n = frame_at(a)
        Vb, Fb = box_mesh(c + n * 0.0016, u, up, n, plate / 2, plate * 0.45, 0.0016)
        acc.add(Vb, Fb, 'metal', np.array([surf.weights_at(p) for p in Vb]), WHITE * 0.95)
    c, u, n = frame_at(0.0)   # the buckle: a square frame and its pin bar
    s2 = 0.019
    for (du, dv, a_, b_) in ((0, s2, s2 + 0.004, 0.004), (0, -s2, s2 + 0.004, 0.004), (s2, 0, 0.004, s2), (-s2, 0, 0.004, s2), (0, 0, 0.0025, s2)):
        Vb, Fb = box_mesh(c + n * 0.003 + u * du + up * dv, u, up, n, a_, b_, 0.003)
        acc.add(Vb, Fb, 'metal', np.array([surf.weights_at(p) for p in Vb]), WHITE)


def sari(acc, body, surf, color, border='#D8A040', zari=None, length=1.05, flare=0.035, pleats=True, pallu_on=True, pallu_color=None,
         pallu_w=0.24, hang_to=None, side=1, slot='cloth', pattern=None, border_w=0.05, pallu_kw=None, pleat_zig=0.0):
    P, f, top, hm = skirt(acc, body, surf, color, border=border, length=length, flare=flare, rise=-0.012, gap=0.009, trim=zari,
                          slot=slot, pattern=pattern, border_w=border_w)
    if pleats:
        skirt_pleats(acc, body, P, f, top, hm, color, border=border, x0=0.025 * side, width=0.1, slot=slot, border_w=border_w,
                     zig=pleat_zig)
    if pallu_on:
        pallu(acc, body, surf, pallu_color or color, border=border, side=side, width=pallu_w, hang_to=hang_to, zari=zari, slot=slot,
              **(pallu_kw or {}))


def ghagra(acc, body, surf, color, border='#B02020', trim='#D8A040', length=1.06, flare=0.12, slot='cloth', pattern=None,
           gathered=False, **kw):
    if gathered:
        return gathered_skirt(acc, body, surf, color, border=border, length=length, flare=flare, slot=slot, **kw)
    skirt(acc, body, surf, color, border=border, length=length, flare=flare, rise=-0.005, gap=0.009, folds=19, fold_amp=0.012,
          border_w=0.075, trim=trim, slot=slot, pattern=pattern)


def gathered_skirt(acc, body, surf, color, border=None, border_w=0.045, rise=0.0, length=1.0, flare=0.16, gap=0.012,
                   pleats=46, depth=0.011, cols=184, rows=30, slot='cloth', hem=None, waistband=0.018):
    """A full skirt gathered on a drawstring at the waist (a ghagra): a ring fitted round the waist that falls in an
    A-line to the hem, its fullness in many deep pleats fanning out from the waistband, a broad border at the hem.
    Built as its own fine grid (the MakeHuman skirt helper is too coarse to hold pleats)."""
    lv = O.levels(body)
    top = lv['waist'] + rise
    hm = lv['knee'] + (lv['ankle'] - lv['knee']) * length if hem is None else hem
    zc = body.heads['hips'][2]
    base, bord = hexrgb(color), hexrgb(border or color)
    g = body.gi; Wb = body.W
    vi = np.unique(surf.quads)
    arm = sum(Wb[vi, g[n]] for n in ('armL', 'foreL', 'handL', 'armR', 'foreR', 'handR'))
    vi = vi[arm < 0.2]
    BV = body.v[vi]
    ang = np.arctan2(BV[:, 0], BV[:, 2] - zc)
    rad = np.hypot(BV[:, 0], BV[:, 2] - zc)
    yb = hm + border_w
    ys = list(np.linspace(top, yb + 0.002, rows - 2)) + [yb, hm]
    A = np.linspace(-math.pi, math.pi, cols + 1)       # the seam at the back
    nb = cols
    R = np.zeros((len(ys), cols + 1))
    prev = None
    for r, y in enumerate(ys):
        sl = np.abs(BV[:, 1] - y) < 0.022
        rb = np.zeros(nb)
        if sl.any():
            bi = ((ang[sl] + math.pi) / (2 * math.pi) * nb).astype(int) % nb
            np.maximum.at(rb, bi, rad[sl])
        for _ in range(2):   # close small gaps between the bins, then soften
            rb = np.maximum(rb, np.maximum(np.roll(rb, 1), np.roll(rb, -1)))
        rb = (np.roll(rb, 1) + 2 * rb + np.roll(rb, -1)) / 4
        rb = np.append(rb, rb[0])
        t = (top - y) / max(1e-6, top - hm)
        if prev is None:
            ring0 = rb + gap
            cur = ring0
        else:
            cone = ring0 + flare * t ** 0.85
            cur = np.maximum(np.maximum(cone, rb + gap), prev)
        R[r] = cur
        prev = cur
    V, C, W = [], [], []
    for r, y in enumerate(ys):
        t = (top - y) / max(1e-6, top - hm)
        k = float(smoothstep(top, lv['knee'], y))
        k2 = float(smoothstep(lv['knee'], hm, y))
        for j, a in enumerate(A):
            ph = (a / (2 * math.pi) * pleats) % 1.0
            tri = abs(ph - 0.5) * 2 - 0.5                       # -0.5 .. 0.5
            amp = depth * (0.2 + 0.8 * min(1.0, t * 2.2))
            rr = R[r, j] + amp * (0.5 + tri)
            V.append([math.sin(a) * rr, y, zc + math.cos(a) * rr])
            cc = (bord if y < yb + 0.001 else base) * (0.9 + 0.26 * (0.5 + tri) * (0.4 + 0.6 * min(1.0, t * 2.2)))
            C.append(cc)
            wl = min(1.0, max(0.0, 0.5 + 0.45 * math.sin(a)))
            legs = (onehot('thighL') * wl + onehot('thighR') * (1 - wl)) * (1 - k2 * 0.5) + \
                   (onehot('shinL') * wl + onehot('shinR') * (1 - wl)) * k2 * 0.5
            W.append(onehot('hips') * (1 - k) + legs * k)
    acc.add(np.array(V), grid(len(ys), cols + 1), slot, np.array(W), np.clip(np.array(C), 0, 1))
    if waistband:   # the waistband the skirt is gathered on
        pts = np.array([[math.sin(a) * (R[0, j] + 0.002), top - waistband * 0.45, zc + math.cos(a) * (R[0, j] + 0.002)]
                        for j, a in enumerate(A[:-1])])
        nrm = np.array([[math.sin(a), 0, math.cos(a)] for a in A[:-1]])
        band(acc, surf, pts, nrm, waistband, 0.003, slot, base * 0.85, up=[0, 1, 0], closed=True)
    return None


# ---------------------------------------------------------------- modern clothes

def sleeve_mask(body, S, t1, lo=None):
    h = body.heads; V = body.v; g = body.gi; Wb = body.W
    a, hnd = h['arm' + S], h['hand' + S]
    ax = hnd - a; L = np.linalg.norm(ax); ax = ax / L
    t = ((V - a) @ ax) / L
    arm = Wb[:, g['arm' + S]] + Wb[:, g['fore' + S]] + Wb[:, g['sh' + S]] * 0.5
    return (arm > 0.35) & (t < t1)


def top_garment(acc, body, surf, color, bottom, thick=0.006, sleeve=0.95, neck=0.045, open_front=0.0, slot='cloth', col_fn=None,
                neck_back=0.02):
    """A shirt-like layer over the torso and arms (kurta, jacket): sleeves to a fraction of the arm."""
    h = body.heads; V = body.v; g = body.gi; q = surf.quads; Wb = body.W
    x, y, z = V[:, 0], V[:, 1], V[:, 2]
    torso = Wb[:, g['chest']] + Wb[:, g['spine']] + Wb[:, g['hips']] + Wb[:, g['neck']] * 0.6 + Wb[:, g['shL']] + Wb[:, g['shR']]
    ny = h['neck'][1]
    front = z > h['chest'][2] - 0.02
    nl = np.where(front, ny - 0.006 - neck * np.exp(-(x / 0.05) ** 2), ny + neck_back)
    m = (torso > 0.45) & (y > bottom) & (y < nl)
    if open_front:
        m &= ~(front & (np.abs(x) < open_front) & (y < ny - 0.02))
    for S in 'LR':
        m |= sleeve_mask(body, S, sleeve) & (y > bottom)
    m &= ~(Wb[:, g['handL']] + Wb[:, g['handR']] > 0.4)
    sel = m[q].all(1)
    base = hexrgb(color)
    cf = col_fn or (lambda P: np.tile(base, (len(P), 1)))
    return layer(acc, surf, sel, 1, lambda P, N: np.full(len(P), thick) if not callable(thick) else thick(P, N), cf, slot, smooth_edges=8)


def trousers(acc, body, surf, color, top=None, hem=None, loose=0.006, slot='cloth2', belt='#2A1E16', denim=True):
    lv = O.levels(body)
    t = lv['waist'] + 0.012 if top is None else top
    hm = lv['ankle'] + 0.03 if hem is None else hem
    base = hexrgb(color)

    def colf(V):
        c = np.tile(base, (len(V), 1))
        if denim:
            c = c * (0.9 + 0.1 * np.sin(V[:, 1] * 900 + V[:, 0] * 340) * np.sin(V[:, 0] * 610))[:, None]
            knee = np.exp(-((V[:, 1] - lv['knee']) / 0.05) ** 2) * 0.12
            c = c * (1 + knee)[:, None]
        return np.clip(c, 0, 1)
    Wd.helper_garment(acc, body, surf, 'helper-tights', lambda c: (c[:, 1] < t) & (c[:, 1] > hm), 0.004,
                      loose=lambda P: loose * (0.6 + 0.4 * smoothstep(t, lv['knee'], P[:, 1])), slot=slot, color=colf,
                      folds=lambda P: 0.0015 * np.sin(P[:, 1] * 60 + np.arctan2(P[:, 0], P[:, 2]) * 3), hem_y=hm)
    if belt:
        pts, nrm = ring(surf, np.array([0, t - 0.016, body.heads['hips'][2]]), [0, 1, 0], 0.01, n=40, reach=0.45)
        band(acc, surf, pts, nrm, 0.03, 0.004, 'wood', hexrgb(belt), up=[0, 1, 0])


def kurta(acc, body, surf, color, length=0.45, sleeve=0.93, thick=0.0055, slot='cloth', flare=0.025, trim=None, gap=0.012):
    """Long tunic: fitted top with long sleeves, a tail to mid-thigh over the trousers."""
    lv = O.levels(body)
    base = hexrgb(color)
    top_garment(acc, body, surf, color, lv['hip'] - 0.02, thick=thick, sleeve=sleeve, neck=0.05, slot=slot)
    hem = lv['hip'] + (lv['knee'] - lv['hip']) * length
    skirt(acc, body, surf, color, border=trim or color, flare=flare, rise=-(lv['waist'] - lv['hip']) + 0.035, hem=hem, gap=gap,
          folds=9, fold_amp=0.004, border_w=0.03, slot=slot)


def jacket(acc, body, surf, color, thick=0.013, sleeve=0.9, slot='cloth2', lining='#1a1a1c'):
    lv = O.levels(body)
    base = hexrgb(color)

    def col(P):
        c = np.tile(base, (len(P), 1)) * (0.92 + 0.08 * np.sin(P[:, 1] * 50 + P[:, 0] * 30))[:, None]
        return np.clip(c, 0, 1)
    out, F, P, N = top_garment(acc, body, surf, color, lv['hip'] - 0.035, thick=thick, sleeve=sleeve, neck=0.11, open_front=0.034,
                               slot=slot, col_fn=col, neck_back=0.03)
    h = body.heads
    c = h['neck'] + np.array([0, 0.012, -0.004])
    pts, nrm = ring(surf, c, unit(h['head'] - h['neck']), 0.016, n=28, reach=0.2)
    keep = pts[:, 2] < c[2] + 0.03
    pts, nrm = pts[keep], nrm[keep]
    order = np.argsort(np.arctan2(pts[:, 0], -pts[:, 2]))
    band(acc, surf, pts[order], nrm[order], 0.034, 0.006, slot, base * 0.85, closed=False, up=unit(h['head'] - h['neck']))


def scarf(acc, body, surf, color, slot='cloth', ends=0.26, width=0.075):
    h = body.heads
    c = h['neck'] + np.array([0, 0.004, 0])
    axis = unit(h['head'] - h['neck'])
    pts, nrm = ring(surf, c, axis, 0.018, n=24, reach=0.2)
    base = hexrgb(color)
    loop = np.concatenate([pts, pts[:1]])
    V, F = tube_mesh(loop, 0.02, segs=8, flat=0.55, normal_hint=np.tile(axis, (len(loop), 1)), cap_end=False)
    acc.add(V, F, slot, np.array([torso_weights(surf.weights_at(v)) * 0.5 + onehot('neck') * 0.5 for v in V]),
            np.array([base * (0.85 + 0.15 * math.sin(i * 0.9)) for i in range(len(V))]))
    fr = pts[np.argmax(pts[:, 2])]
    for s, ln in ((1, ends), (-1, ends * 0.8)):
        p0 = fr + np.array([0.025 * s, -0.02, 0.012])
        P = []
        for k in range(9):
            t = k / 8
            q = p0 + np.array([0.01 * s * t, -ln * t, 0.0])
            q, nn = surf.project(q, 0.02)
            P.append(q)
        P = np.array(P)
        V, F = tube_mesh(P, np.full(len(P), width / 2), segs=6, flat=0.12, normal_hint=np.array([0, 0, 1.0]))
        acc.add(V, F, slot, np.array([torso_weights(surf.weights_at(v)) for v in V]), base * (0.95 if s > 0 else 0.88))


def shoes(acc, body, surf, color='#E6E4DE', sole='#55524E', lace='#30302E', offset=0.007, slot='white'):
    lv = O.levels(body)
    g = body.gi
    foot = body.W[:, g['footL']] + body.W[:, g['footR']] + (body.W[:, g['shinL']] + body.W[:, g['shinR']]) * (body.v[:, 1] < lv['ankle'] + 0.035)
    m = np.clip(foot, 0, 1) * (body.v[:, 1] < lv['ankle'] + 0.045)
    base, so, la = hexrgb(color), hexrgb(sole), hexrgb(lace)

    def col(V):
        c = np.tile(base, (len(V), 1))
        c = mix(c, so, smoothstep(0.03, 0.018, V[:, 1]))
        lacez = (np.abs(V[:, 0] - np.sign(V[:, 0]) * np.abs(body.heads['footL'][0])) < 0.014) & (V[:, 2] > body.heads['footL'][2] + 0.04) & (V[:, 1] > 0.045)
        c = np.where(lacez[:, None], c * 0.6 + la * 0.4, c)
        return np.clip(c, 0, 1)
    Wd.skin_shell(acc, body, surf, m, lambda P: offset + 0.004 * smoothstep(0.03, 0.0, P[:, 1]), slot, col, hem=0.003)


# ---------------------------------------------------------------- cloaks, shrouds, loincloths

def cloak(acc, body, surf, color, hem=None, gap=0.016, rag=0.06, cols=40, rows=18, flare=0.1, slot='cloth', seed=4, spread=0.25,
          inset=None, drift=0.004):
    """A cape over both shoulders and down the back, its hem ragged."""
    h = body.heads
    lv = O.levels(body)
    neck, aL, aR = h['neck'], h['armL'], h['armR']
    ctrl = [aL + np.array([0.02, 0.055, 0.0]), neck + np.array([0.08, -0.01, -0.035]), neck + np.array([0.0, -0.005, -0.075]),
            neck + np.array([-0.08, -0.01, -0.035]), aR + np.array([-0.02, 0.055, 0.0])]
    if inset is not None:   # narrow: hung from the shoulder blades, not the shoulders, so that every arm shows
        ctrl = [neck + np.array([inset, -0.085, -0.05]), neck + np.array([inset * 0.55, -0.06, -0.075]), neck + np.array([0.0, -0.05, -0.085]),
                neck + np.array([-inset * 0.55, -0.06, -0.075]), neck + np.array([-inset, -0.085, -0.05])]
    top, tn = Wd.drape_path(surf, ctrl, gap, n=cols)
    hy = (lv['knee'] - 0.12) if hem is None else (lv[hem[0]] + hem[1]) if isinstance(hem, (tuple, list)) else hem
    rng = np.random.default_rng(seed)
    teeth = rag * (0.35 + 0.65 * rng.random(cols)) * (0.6 + 0.4 * np.sin(np.arange(cols) * 2.7) ** 2)
    G = np.zeros((rows, cols, 3))
    for i in range(cols):
        q = top[i].copy()
        path = [q.copy()]
        yend = hy - teeth[i]
        sx = q[0]
        steps = 0
        while q[1] > yend and steps < 300:
            steps += 1
            t = (top[i][1] - q[1]) / max(top[i][1] - yend, 1e-6)
            q = q + np.array([sx * spread * 0.02, -0.02, -drift])
            q, nn = surf.project(q, gap + flare * t)
            path.append(q.copy())
        G[:, i] = resample(np.array(path), rows)
    for r in range(rows):
        t = r / (rows - 1)
        for i in range(cols):
            out = np.array([G[r, i, 0], 0, G[r, i, 2] - h['chest'][2]])
            out = unit(out) if np.linalg.norm(out) > 1e-6 else np.array([0, 0, -1.0])
            G[r, i] += out * (0.004 + 0.014 * t) * math.sin(i / cols * 2 * math.pi * 7 + t * 1.3)
    Vv = G.reshape(-1, 3)
    hip = h['hips'][1]
    base = hexrgb(color)
    W, C = [], []
    for vi, p in enumerate(Vv):
        r, i = divmod(vi, cols)
        t = r / (rows - 1)
        w = torso_weights(surf.weights_at(p))
        k = float(smoothstep(lv['chest'], hip - 0.1, p[1]))
        t2 = float(smoothstep(hip, hy, p[1]))
        w = w * (1 - k) + (onehot('capeA') * (1 - t2) + onehot('capeB') * t2) * k
        W.append(w)
        C.append(base * (1.0 + 0.14 * math.sin(i / cols * 2 * math.pi * 7 + t * 1.3)) * (1 - 0.3 * t * t))
    acc.add(Vv, grid(rows, cols), slot, np.array(W), np.clip(np.array(C), 0, 1))


def shroud(acc, body, surf, color, top=None, drop=0.85, segs=28, rows=14, rag=0.16, taper=0.72, back=0.3, gap=0.012, slot='cloth',
           fade=None, seed=6, bulge=0.18):
    """Where the legs should be: a torn shroud (or a trail of smoke) tapering to ragged strips."""
    h = body.heads
    lv = O.levels(body)
    y0 = lv['waist'] + 0.015 if top is None else top
    zc = h['hips'][2]
    base = hexrgb(color)
    fd = hexrgb(fade) if fade else base * 0.45
    rng = np.random.default_rng(seed)

    # measure the trunk only: hands hanging at the hips must not push the shroud out into a bucket
    from mathutils import Vector
    from mathutils.bvhtree import BVHTree
    armw = sum(body.W[:, body.gi[n]] for n in ('armL', 'foreL', 'handL', 'armR', 'foreR', 'handR', 'arm2L', 'fore2L', 'hand2L',
                                                'arm2R', 'fore2R', 'hand2R') if n in body.gi)
    tris = surf.tris[armw[surf.tris].max(1) < 0.25]
    bvh = BVHTree.FromPolygons([tuple(p) for p in body.v], tris.tolist(), all_triangles=True)

    def body_r(y, a):
        d = np.array([math.sin(a), 0, math.cos(a)])
        o = np.array([0, y, zc])
        hit = bvh.ray_cast(Vector(tuple(o + d * 0.6)), Vector(tuple(-d)), 0.6)
        return None if hit[0] is None else float(np.linalg.norm((np.array(hit[0]) - o)[[0, 2]]))
    teeth = rag * (0.3 + 0.7 * rng.random(segs)) * (0.5 + 0.5 * np.sin(np.arange(segs) * 2.3) ** 2)
    r_top = [(body_r(y0, 2 * math.pi * s / segs) or 0.14) + gap for s in range(segs)]
    V, C, W = [], [], []
    for r_i in range(rows):
        t = r_i / (rows - 1)
        for s in range(segs):
            a = 2 * math.pi * s / segs
            yy = y0 - drop * t - teeth[s] * smoothstep(0.55, 1.0, t)
            cz = zc - back * drop * t * t
            rr = r_top[s] * (1 + bulge * math.sin(math.pi * min(t * 1.6, 1))) * (1 - taper * t ** 1.4)
            if t < 0.6 and yy > getattr(body, 'cut_y', -1.0) - 0.04:
                hs = [r for r in (body_r(yy + dy, a) for dy in (-0.04, -0.02, 0.0, 0.02, 0.04)) if r is not None]
                if hs:   # clear the body between this row and the next, not just at the row itself
                    rr = max(rr, max(hs) + gap * 1.5)
            fold = 0.012 * t * math.sin(a * 9 + t * 3)
            V.append([math.sin(a) * (rr + fold), yy, cz + math.cos(a) * (rr + fold)])
            C.append(mix(base, fd, t ** 1.3) * (0.86 + 0.14 * math.sin(a * 9 + t * 3)))
            k1, k2 = float(smoothstep(0.1, 0.5, t)), float(smoothstep(0.45, 0.95, t))
            W.append(onehot('hips') * (1 - k1) + onehot('tailA') * k1 * (1 - k2) + onehot('tailB') * k2)
    F = [[a, a + segs, (a + 1) % segs + (a // segs) * segs + segs, (a + 1) % segs + (a // segs) * segs]
         for a in range((rows - 1) * segs)]
    acc.add(np.array(V), F, slot, np.array(W), np.clip(np.array(C), 0, 1))


def loincloth(acc, body, surf, color, length=-0.55, ragged=0.03, dirt=0.4, flap=0.6, slot='cloth'):
    O.dhoti(acc, body, surf, dict(color=color, length=length, loose=0.012, ragged=ragged, dirt=dirt, pleat_to=flap, gather=0.1, slot=slot))


# ---------------------------------------------------------------- garlands

def garland(acc, body, surf, kind='flowers', drop=None, gap=0.012, colors=('#E8901A', '#F2EEDD', '#B8201A', '#E8901A', '#D8C020'),
            r=0.012, every=0.017, skull_r=0.03, double=True, leaves='#3A6A2A', bone='#D8CFB8', socket='#1A1210', back=True):
    """A long garland round the neck hanging in a U down the front: flowers (vanamala) or skulls."""
    h = body.heads; lv = O.levels(body)
    if drop is None:
        yb = lv['knee'] + 0.08
    elif isinstance(drop, str):
        yb = lv[drop]
    elif isinstance(drop, (tuple, list)):   # (level, offset)
        yb = lv[drop[0]] + drop[1]
    else:
        yb = drop
    nk = h['neck']
    zf = 0.35

    def half(s):    # back=False: it starts at the side of the neck, under long hair
        start = ([nk + np.array([0.0, -0.02, -0.065]), nk + np.array([0.06 * s, -0.03, -0.03])] if back
                 else [nk + np.array([0.055 * s, -0.035, -0.004])])
        return start + [nk + np.array([0.08 * s, -0.06, 0.04]), np.array([0.09 * s, lv['chest'], zf]),
                        np.array([0.085 * s, lv['waist'] + 0.02, zf])]
    upper_l = half(1)
    upper_r = half(-1)
    gp = gap + (r if kind == 'flowers' else skull_r)
    pl, nl_ = Wd.drape_path(surf, upper_l, gp, n=max(8, int(sum(np.linalg.norm(np.diff(np.array(upper_l), axis=0), axis=1)) / every)))
    pr, nr_ = Wd.drape_path(surf, upper_r, gp, n=len(pl))

    def front_z(x, y):
        hit = surf.ray(np.array([x, y, 0.6]), np.array([0, 0, -1.0]), 1.2)
        return hit[0][2] if hit is not None else None
    # the free U: from the left waist point down to yb and back up to the right, clear of the dhoti
    a, b = pl[-1], pr[-1]
    nlow = max(8, int((2 * (a[1] - yb) + abs(a[0] - b[0])) / every))
    low = []
    for k in range(nlow):
        t = k / (nlow - 1)
        x = a[0] * (1 - t) + b[0] * t
        y = yb + (a[1] - yb) * (2 * t - 1) ** 2
        z = None
        for xx in (x, x * 0.5, 0.0):
            zz = front_z(xx, y)
            if zz is not None:
                z = zz if z is None else max(z, zz)
        z = (z if z is not None else a[2]) + gp + 0.045 * float(smoothstep(lv['waist'], lv['waist'] - 0.12, y))
        low.append([x, y, max(z, min(a[2], b[2]))])
    low = np.array(low)
    pts = np.concatenate([pl, low[1:-1], pr[::-1]])
    nrm = np.concatenate([nl_, np.tile([0, 0, 1.0], (len(low) - 2, 1)), nr_[::-1]])
    for _ in range(2):
        pts[1:-1] = (pts[:-2] + 2 * pts[1:-1] + pts[2:]) / 4
    L = float(np.sum(np.linalg.norm(np.diff(pts, axis=0), axis=1)))
    hw = onehot('head')
    if kind == 'flowers':
        for k, p in enumerate(pts):
            w = torso_weights(surf.weights_at(p))
            T = unit(pts[min(k + 1, len(pts) - 1)] - pts[max(k - 1, 0)])
            sd = unit(np.cross(T, nrm[k]))
            for e in ((-0.55, 0.55) if double else (0.0,)):
                cc = hexrgb(colors[(k + (1 if e > 0 else 0)) % len(colors)])
                V, F = sphere(p + sd * e * r * 1.6, r, rings=4, segs=7)
                acc.add(V, F, 'cloth2', w, cc * (0.9 + 0.1 * (k % 2)))
            if leaves and k % 4 == 0:
                lp = p + sd * r * 2.2 + unit(nrm[k]) * 0.002
                V = np.array([lp - T * 0.012, lp + sd * 0.012, lp + T * 0.012, lp - sd * 0.002])
                acc.add(V, [[0, 1, 2, 3]], 'cloth2', w, hexrgb(leaves))
    else:
        nsk = max(6, int(L / (skull_r * 2.3)))
        P = resample(pts, nsk)
        for k, p in enumerate(P):
            loc, nn, ti, d = surf.nearest(p)
            T = unit(P[min(k + 1, nsk - 1)] - P[max(k - 1, 0)])
            up = unit(np.array([0, 1.0, 0]) - nn * nn[1])
            skull(acc, p + nn * skull_r * 0.4, skull_r * (0.9 + 0.15 * math.sin(k * 2.1)), nn, up, torso_weights(surf.weights_at(p)), bone, socket)
        V, F = tube_mesh(np.concatenate([pts, pts[:1]]), 0.003, segs=4, cap_end=False)
        acc.add(V, F, 'wood', np.array([torso_weights(surf.weights_at(v)) for v in V]), hexrgb('#3A2A1A'))


def skull(acc, c, r, fwd, up, w, bone='#D8CFB8', socket='#1A1210', slot='white'):
    fz = unit(fwd); fx = unit(np.cross(up, fz)); fy = np.cross(fz, fx)
    V, F = sphere(c, r, rings=8, segs=12, scale=(0.82, 0.92, 1.0), frame=(fx, fy, fz))
    b, s = hexrgb(bone), hexrgb(socket)
    C = []
    for v in V:
        d = (v - c) / r
        x, y, z = d @ fx, d @ fy, d @ fz
        col = b * (0.85 + 0.15 * max(0, y))
        if z > 0.35:
            for sx in (-0.36, 0.36):
                if (x - sx) ** 2 + (y + 0.02) ** 2 < 0.075:
                    col = s
            if x * x + (y + 0.36) ** 2 < 0.02:
                col = s
            if y < -0.55 and abs(x) < 0.45:
                col = b * 0.6
        C.append(col)
    acc.add(V, F, slot, w, np.array(C))


# ---------------------------------------------------------------- horns, tusks, claws, cracks

def horns(acc, body, surf, length=0.22, r=0.02, kind='back', color='#2A2420', tip=None, theta=30, phi=42, segs=10, n=18, ridges=10,
          slot='dark', spread=0.5, curl=None):
    c = Wd.skull(body)
    hw = onehot('head')
    base = hexrgb(color); tipc = hexrgb(tip) if tip else np.clip(base * 1.8 + 0.05, 0, 1)
    for s in (1, -1):
        root, nn = I.scalp_root(body, surf, c, theta * s, phi)
        if kind == 'back':     # up, then sweeping back
            d = unit(body.hy * 0.85 + body.hx * s * spread * 0.6 + body.hz * 0.3); axis = body.hx; cu = -2.3 if curl is None else curl
        elif kind == 'bull':   # out sideways, then up
            d = unit(body.hx * s + body.hy * 0.2 + body.hz * 0.2); axis = body.hz * s; cu = 1.9 if curl is None else curl
        elif kind == 'lyre':   # sheet 28: out from the temples, then sweeping up and in, the tips leaning back
            d = unit(body.hx * s + body.hy * 0.12 - body.hz * 0.1); axis = unit(body.hz * s); cu = 2.55 if curl is None else curl
        else:                  # short, up and a little back
            d = unit(body.hy + body.hx * s * spread * 0.5 + body.hz * 0.1); axis = body.hx; cu = -0.9 if curl is None else curl
        pts = [root - nn * 0.012]
        p = pts[0].copy()
        for i in range(n):
            d = rotate(d, axis, cu / n)
            p = p + d * length / n
            pts.append(p.copy())
        pts = np.array(pts)
        t = np.linspace(0, 1, len(pts))
        rr = r * (1 - 0.9 * t ** 1.15)
        if kind == 'lyre':   # ridged: rings swelling along the horn
            pts = resample(pts, n * 3)
            t = np.linspace(0, 1, len(pts))
            rr = r * (1 - 0.88 * t ** 1.3) * (1 + 0.09 * np.cos(t * ridges * 2 * math.pi))
        V, F = tube_mesh(pts, rr, segs=segs)
        C = []
        for vi in range(len(V)):
            i = min(vi // segs, len(pts) - 1)
            C.append(mix(base, tipc, float(smoothstep(0.55, 1.0, t[i]))) * (0.8 + 0.2 * math.cos(t[i] * ridges * 2 * math.pi)))
        if kind == 'lyre':
            C = [c * 1.0 for c in C]
        acc.add(V, F, slot, hw, np.clip(np.array(C), 0, 1))


def tusks(acc, body, surf, length=0.042, r=0.0065, color='#E6DCC4', slot='white', up=True):
    hw = onehot('head')
    for s, corner in ((1, body.mouthL), (-1, body.mouthR)):
        root = corner + body.hx * s * 0.001 - body.hy * 0.008 + body.hz * 0.001
        d = unit(body.hy * (0.9 if up else -0.9) + body.hx * s * 0.25 + body.hz * 0.35)
        pts, p = [], root.copy()
        for i in range(8):
            pts.append(p.copy())
            d = rotate(d, body.hz * s, -0.1 if up else 0.1)
            p = p + d * length / 7
        V, F = tube_mesh(np.array(pts), r * (1 - 0.92 * np.linspace(0, 1, 8) ** 1.2), segs=7)
        acc.add(V, F, slot, hw, hexrgb(color))


def claw_geo(body, S, length, r, curl):
    """Claw tubes on the fingertips of hand S (in the hand's own space)."""
    J = body.J
    s = 1 if S == 'L' else -1
    w = J['wrist.%s____head' % S]
    i1, p1 = J['finger2-1.%s____head' % S], J['finger5-1.%s____head' % S]
    fdir = unit((i1 + p1) / 2 - w)
    palm = unit(np.cross(unit(p1 - i1), fdir)) * s
    out = []
    for f in range(1, 6):
        a = J['finger%d-3.%s____head' % (f, S)]; b = J['finger%d-3.%s____tail' % (f, S)]
        d = unit(b - a)
        ln = length * (0.75 if f == 1 else 1.0)
        pts = [b - d * 0.004 + (d * ln * t + palm * curl * ln * t * t * 0.6) for t in np.linspace(0, 1, 6)]
        V, F = tube_mesh(np.array(pts), r * (1 - 0.95 * np.linspace(0, 1, 6) ** 1.2), segs=5)
        out.append((V, F))
    return out


def claws(acc, body, surf, length=0.035, r=0.0045, color='#1A1410', slot='dark', curl=0.5):
    for S in 'LR':
        for V, F in claw_geo(body, S, length, r, curl):
            acc.add(V, F, slot, onehot('hand' + S), hexrgb(color))
    body.claws = dict(length=length, r=r, color=color, slot=slot, curl=curl)


def crack_field(body, cells=90, seed=11):
    rng = np.random.default_rng(seed)
    V = body.v
    lo, hi = V.min(0), V.max(0)
    seeds = lo + rng.random((cells, 3)) * (hi - lo)

    def f(P):
        P = np.asarray(P, float)
        out = np.zeros(len(P))
        for a in range(0, len(P), 4096):
            D = np.linalg.norm(P[a:a + 4096, None, :] - seeds[None], axis=2)
            D.sort(1)
            out[a:a + 4096] = D[:, 1] - D[:, 0]
        return out
    return f


def crack_paint(body, idx, col, color='#E8501A', width=0.011, cells=90, seed=11, face=0.6):
    """Paint the glowing cracks' warm edges into the skin (the glow layer itself is added by `cracks`)."""
    cv = crack_field(body, cells, seed)(body.v[idx])
    k = np.clip(1 - cv / (width * 1.8), 0, 1) ** 1.5
    head = body.W[idx, body.gi['head']]
    k = k * (1 - (1 - face) * head)
    return mix(col, hexrgb(color), np.clip(k * 0.85, 0, 1))


def cracks(acc, body, surf, width=0.011, cells=90, seed=11, face=0.6, color=None):
    """The glowing core of the cracks: a thin emissive layer over the skin along the cell borders."""
    f = crack_field(body, cells, seed)
    cv = f(body.v)
    head = body.W[:, body.gi['head']]
    m = cv < width * (0.5 + 0.1 * face) * (1 - (1 - face) * (head > 0.5))
    q = surf.quads
    sel = m[q].all(1)

    def col(P):
        k = np.clip(1 - f(P) / (width * 0.55), 0, 1)
        return np.tile(WHITE, (len(P), 1)) * (0.35 + 0.65 * k)[:, None]
    layer(acc, surf, sel, 1, lambda P, N: np.full(len(P), 0.0009), col, 'glow')


# ---------------------------------------------------------------- a second pair of arms, wings

def extra_arms(acc, body, surf, scale=0.94, drop=0.13, back=0.045, sink=0.03, inward=0.0):
    """A second pair of arms under the first: the body's own arms copied down and back, skinned to the arm2 bones
    (the animator plays them as an echo of the first pair, splayed out)."""
    h = body.heads; g = body.gi; q = surf.quads; Wb = body.W
    body.arm2 = {}
    for S, s in (('L', 1), ('R', -1)):
        a0 = h['arm' + S]
        a2 = a0 + np.array([-(0.01 + inward) * s, -drop, -back])
        limb = Wb[:, g['arm' + S]] + Wb[:, g['fore' + S]] + Wb[:, g['hand' + S]]
        sel = (limb[q] > 0.55).all(1)
        vs, f = submesh(q, sel)
        P = a2 + (body.v[vs] - a0) * scale
        W = np.zeros((len(vs), len(NAMES)))
        W[:, bi('arm2' + S)] = Wb[vs, g['arm' + S]] + Wb[vs, g['sh' + S]]
        W[:, bi('fore2' + S)] = Wb[vs, g['fore' + S]]
        W[:, bi('hand2' + S)] = Wb[vs, g['hand' + S]]
        W[:, bi('chest')] = Wb[vs, g['chest']] + Wb[vs, g['spine']] + Wb[vs, g['neck']]
        W = W / np.maximum(W.sum(1, keepdims=True), 1e-6)
        F = f.tolist()
        loops = Wd.boundary_loops(F)
        for loop in loops:   # bury the open shoulder end in the side of the chest and cap it
            P[loop] += np.array([-s * sink, 0, 0])
            c = P[loop].mean(0) + np.array([-s * 0.01, 0, 0])
            ci = len(P)
            P = np.concatenate([P, c[None]])
            W = np.concatenate([W, W[loop].mean(0)[None]])
            vs = np.concatenate([vs, [vs[loop[0]]]])
            k = len(loop)
            F += [[loop[j], loop[(j + 1) % k], ci] for j in range(k)]
        C = body.skin_col[vs]
        acc.add(P, F, 'skin', W, C)
        h['arm2' + S] = a2
        h['fore2' + S] = a2 + (h['fore' + S] - a0) * scale
        h['hand2' + S] = a2 + (h['hand' + S] - a0) * scale
        body.arm2[S] = (a0, a2, scale)
        cl = getattr(body, 'claws', None)
        if cl:
            for V, F2 in claw_geo(body, S, cl['length'], cl['r'], cl['curl']):
                acc.add(a2 + (V - a0) * scale, F2, cl['slot'], onehot('hand2' + S), hexrgb(cl['color']))


def wings(acc, body, surf, span=1.0, color='#2A1A28', bone='#CFC4AE', rag=0.16, scallop=0.22, fingers=3, slot='accent', seed=8, droop=0.0):
    """Ragged cloth-and-bone wings on the wing bones: a bony arm, fingers fanning down, torn membrane between."""
    rng = np.random.default_rng(seed)
    base, bc = hexrgb(color), hexrgb(bone)
    for S, s in (('L', 1), ('R', -1)):
        Ww = onehot('wing' + S)
        R0 = body.heads['wing' + S] + np.array([0.02 * s, 0.0, -0.035])
        E = R0 + np.array([0.26 * s, 0.24, -0.14]) * span
        T = E + np.array([0.44 * s, 0.1 - droop, -0.06]) * span
        arm = np.array([R0, (R0 + E) / 2 + np.array([0, 0.02, 0]) * span, E, (E + T) / 2 + np.array([0, 0.03, 0]) * span, T])
        V, F = tube_mesh(arm, np.array([0.016, 0.014, 0.013, 0.01, 0.004]) * span ** 0.5, segs=6)
        acc.add(V, F, 'white', Ww, bc)
        V, F = sphere(E, 0.02 * span ** 0.5, rings=4, segs=6)
        acc.add(V, F, 'white', Ww, bc)
        edges = [np.array([E, (E + T) / 2 + np.array([0, 0.03, 0]) * span, T])]
        for k in range(fingers):
            a = (k + 1) / (fingers + 1)
            ang = math.radians(-15 - 75 * a)
            d = unit(np.array([math.cos(ang) * s, math.sin(ang), -0.22]))
            L = (0.8 - 0.3 * a) * span
            f = np.array([E, E + d * L * 0.5 + np.array([0, 0.03, -0.02]) * span, E + d * L])
            edges.append(f)
            V, F = tube_mesh(f, np.array([0.01, 0.007, 0.0015]) * span ** 0.5, segs=5)
            acc.add(V, F, 'white', Ww, bc)
        edges.append(np.array([E, R0, R0 + np.array([0.0, -0.42, -0.03]) * span]))
        nu, nv = 9, 7
        for k in range(len(edges) - 1):
            A, B = resample(edges[k], nu), resample(edges[k + 1], nu)
            Vp, Cp = [], []
            cut = scallop * np.sin(np.pi * np.linspace(0, 1, nv)) + rag * rng.random(nv) * np.sin(np.pi * np.linspace(0, 1, nv))
            for i in range(nu):
                u = i / (nu - 1)
                for j in range(nv):
                    v = j / (nv - 1)
                    uu = u * (1 - cut[j])
                    ia = uu * (nu - 1); i0 = int(math.floor(ia)); i1 = min(i0 + 1, nu - 1); fr = ia - i0
                    pa = A[i0] * (1 - fr) + A[i1] * fr
                    pb = B[i0] * (1 - fr) + B[i1] * fr
                    p = pa * (1 - v) + pb * v + np.array([0, 0, -0.04]) * span * math.sin(math.pi * v) * uu
                    Vp.append(p)
                    vein = 0.7 + 0.3 * math.sin(math.pi * v)
                    Cp.append(base * vein * (1 - 0.35 * uu * uu))
            acc.add(np.array(Vp), grid(nu, nv), slot, Ww, np.clip(np.array(Cp), 0, 1))


# ---------------------------------------------------------------- armour

def pauldrons(acc, body, surf, slot='metal', color=None, spikes=3, spike_len=0.08, thick=0.016, spike_slot=None, fan=None, trim=None,
              reach=0.12):
    h = body.heads; g = body.gi; V = body.v; q = surf.quads
    base = WHITE if color is None else hexrgb(color)
    for S, s in (('L', 1), ('R', -1)):
        sh = h['arm' + S]
        a, b = h['arm' + S], h['fore' + S]
        ax = unit(b - a)
        t = (V - a) @ ax
        m = (V[:, 0] * s > abs(sh[0]) - 0.05) & (V[:, 1] > sh[1] - 0.1) & (t < reach) & \
            ((body.W[:, g['arm' + S]] + body.W[:, g['sh' + S]]) > 0.3)
        sel = m[q].all(1)
        if not sel.any():
            continue
        out_, F_, P_, N_ = layer(acc, surf, sel, 1, lambda P, N, sh=sh: thick * (0.4 + 0.6 * smoothstep(sh[1] - 0.1, sh[1] + 0.02, P[:, 1])),
                                 lambda P: np.tile(base, (len(P), 1)), slot, smooth_edges=6)
        if trim:   # a line of colour round the plate's edge
            out_ = np.asarray(out_)
            for loop in Wd.boundary_loops(F_):
                if len(loop) < 8:
                    continue
                pl = out_[loop]
                if pl[:, 1].max() < sh[1] - 0.2:
                    continue
                for _ in range(4):     # round off the kinks a stepped edge leaves
                    pl = 0.5 * pl + 0.25 * (np.roll(pl, 1, 0) + np.roll(pl, -1, 0))
                Vt, Ft = tube_mesh(np.concatenate([pl, pl[:1]]), 0.0032, segs=5, cap_end=False)
                acc.add(Vt, Ft, 'accent', onehot('arm' + S) * 0.6 + onehot('sh' + S) * 0.4, hexrgb(trim))
        if fan:      # spikes fanning out from the outer edge of the plate (angles above the horizontal, outwards)
            for k, ang in enumerate(fan):
                ph = math.radians(ang)
                o = np.array([math.cos(ph) * s, math.sin(ph), -0.05])
                hit = surf.ray(sh + o * 0.35 + np.array([0, 0.03, 0]), -unit(o), 0.5)
                if hit is None:
                    continue
                bp = hit[0] + hit[1] * thick * 0.7
                d = unit(np.array([math.cos(ph) * s, math.sin(ph), -0.12]))
                ln = spike_len * (1.0 - 0.15 * k)
                V2, F2 = tube_mesh(np.array([bp - d * 0.008, bp + d * ln * 0.45, bp + d * ln]), np.array([0.019, 0.009, 0.0008]), segs=5)
                acc.add(V2, F2, spike_slot or slot, onehot('arm' + S) * 0.5 + onehot('sh' + S) * 0.5, base * 0.85)
            continue
        for k in range(spikes):
            f = (k + 0.5) / spikes
            p0 = sh + np.array([(-0.03 + 0.07 * f) * s, 0.2, -0.005])
            hit = surf.ray(p0, np.array([0, -1.0, 0]), 0.5)
            if hit is None:
                continue
            bp = hit[0] + hit[1] * thick * 0.8
            d = unit(np.array([0.55 * s, 1.0, -0.12]) + np.array([0.15 * s * (f - 0.5), 0, 0]))
            ln = spike_len * (0.8 + 0.4 * math.sin(f * math.pi))
            V2, F2 = tube_mesh(np.array([bp - d * 0.006, bp + d * ln * 0.5, bp + d * ln]), np.array([0.014, 0.007, 0.0008]), segs=5)
            acc.add(V2, F2, spike_slot or slot, surf.weights_at(bp), base * 0.85)


def lotus_guards(acc, body, surf, slot='gold', color=None, under=0.74, t0=-0.04, t_bot=0.115, standoff=0.017, flare=0.024,
                 span=128, scallops=5, depth=0.017, ruby='#B3121F', thick=0.003):
    """Sheet 07: a lotus-petal plate strapped over each deltoid, puffed out from the arm, its lower edge scalloped,
    a second scalloped petal showing under it and a ruby boss on top. Rigid on the upper arm."""
    h = body.heads
    base = WHITE if color is None else hexrgb(color)
    for S, s in (('L', 1), ('R', -1)):
        A, B = h['arm' + S], h['fore' + S]
        ax = unit(B - A)
        up0 = unit(np.array([0, 1.0, 0]) - ax * ax[1])
        fw = unit(np.cross(ax, up0))
        if fw[2] < 0:
            fw = -fw
        w = onehot('arm' + S)

        def lift(t, u, k=1.0):
            edge = 1 - 0.55 * smoothstep(0.72, 1.0, abs(u - 0.5) * 2)      # closer to the arm along the underside
            return (standoff * smoothstep(t0, t0 + 0.05, t) + flare * smoothstep(t0 + 0.04, t_bot + 0.02, t)) * edge * k

        def shell(ta, tb, k, n_psi=37, n_t=13):
            V, U = [], []
            for i in range(n_t):
                v = i / (n_t - 1)
                for j in range(n_psi):
                    u = j / (n_psi - 1)
                    psi = math.radians(-span + 2 * span * u)
                    t = ta + (tb(u) - ta) * v
                    c = A + ax * t
                    e = up0 * math.cos(psi) + fw * math.sin(psi)
                    hit = surf.ray(c, e, 0.25)
                    r = np.linalg.norm(hit[0] - c) if hit is not None else 0.05
                    V.append(c + e * (r + lift(t, u, k)))
                    U.append((u, v))
            return np.array(V), I.orient(V, grid(n_t, n_psi), A), np.array(U)

        def lobes(u, off=0.0):
            return 1 - abs(math.sin(math.pi * (u * scallops + off))) ** 0.6
        # the under-petal first: lower, scalloped half a lobe out of step, a darker gold
        V, F, U = shell(t_bot - 0.04, lambda u: t_bot + 0.022 - depth * lobes(u, 0.5), 0.84)
        add_solid(acc, V, F, thick, slot, w, np.outer(0.9 - 0.12 * U[:, 1], base) * under)
        V, F, U = shell(t0, lambda u: t_bot - depth * lobes(u), 1.0)
        C = np.outer(0.84 + 0.16 * np.sin(np.pi * np.clip(U[:, 1] * 1.1, 0, 1)), base)
        C = np.where((U[:, 1] > 0.9)[:, None], C * 0.82, C)       # a darker rim along the scallops
        add_solid(acc, V, F, thick, slot, w, C)
        # the ruby boss, high on the front of the guard
        t, psi = t0 + 0.07, math.radians(28)
        c = A + ax * t
        e = up0 * math.cos(psi) + fw * math.sin(psi)
        hit = surf.ray(c, e, 0.25)
        p = c + e * ((np.linalg.norm(hit[0] - c) if hit is not None else 0.05) + lift(t, 0.5 + 28 / (2 * span)) + 0.002)
        sd = unit(np.cross(e, ax))
        V, F = sphere(p + e * 0.004, 0.0095, rings=6, segs=10, scale=(1.0, 1.0, 0.6), frame=(sd, ax, e))
        acc.add(V, F, 'accent', w, hexrgb(ruby))
        bz = [p + e * 0.002 + (sd * math.cos(a) + ax * math.sin(a)) * 0.0112 for a in np.linspace(0, 2 * math.pi, 21)]
        V, F = tube_mesh(np.array(bz), 0.0024, segs=5, cap_end=False)
        acc.add(V, F, slot, w, base)


def cuffs(acc, body, surf, count=2, width=0.026, gap=0.006, thick=0.0045, start=0.032, step=0.031, color=None):
    """Broad gold cuffs on the wrists, their rims beaded."""
    col = WHITE if color is None else hexrgb(color)
    for S in 'LR':
        a, b = body.heads['fore' + S], body.heads['hand' + S]
        ax = unit(b - a)
        for k in range(count):
            c = b - ax * (start + step * k)
            pts, nrm = ring(surf, c, ax, gap + 0.001 * k, n=28, reach=0.1)
            band(acc, surf, pts, nrm, width, thick, 'gold', col * 0.92, up=ax)
            for e in (-1, 1):
                rp = pts + ax * e * width * 0.5 + nrm * thick * 0.6
                V, F = tube_mesh(np.concatenate([rp, rp[:1]]), 0.0024, segs=5, cap_end=False)
                acc.add(V, F, 'gold', np.array([surf.weights_at(p) for p in V]), col)


def drops(acc, body, surf, length=0.034, width=0.012, stone='#B3121F', slot='gold'):
    """Gold ear drops (sheet 08's makara drops): a small ring through each lobe and below it a flat fish-shaped drop,
    broad at the head, its tail forked, a red stone set in it."""
    hw = onehot('head')
    for S, s in (('L', 1), ('R', -1)):
        lobe = I.ear_lobe(body, S) + body.hx * s * 0.004
        out = unit(body.hx * s * math.cos(0.5) + body.hz * math.sin(0.5))      # the drop faces out and a little forward
        sd = unit(np.cross(body.hy, out))
        pts = [lobe + body.hy * (math.cos(a) * 0.004 - 0.004) + sd * math.sin(a) * 0.004 for a in np.linspace(0, 2 * math.pi, 13)]
        V, F = tube_mesh(np.array(pts), 0.0011, segs=4, cap_end=False)
        acc.add(V, F, slot, hw, WHITE)
        top = lobe - body.hy * 0.009
        prof = [(0.0, 0.002), (0.004, 0.0055), (0.009, width * 0.5), (0.015, width * 0.48), (0.022, width * 0.33),
                (0.028, width * 0.16), (length - 0.004, 0.002), (length, 0.0005)]
        V, F = lathe(top, -body.hy, prof, segs=10, ref=sd)
        V = V - np.outer((V - top) @ out, out) * 0.55                          # flatten it
        C = np.array([WHITE * (0.82 + 0.18 * max(0.0, (v - top) @ sd) / max(1e-6, width * 0.5)) for v in V])
        acc.add(V, F, slot, hw, np.clip(C, 0, 1))
        for sg in (1, -1):    # the forked tail
            b = top - body.hy * (length - 0.006)
            tip = b - body.hy * 0.008 + sd * sg * 0.006
            V = np.array([b + sd * 0.0015, b - sd * 0.0015, tip, b + out * 0.0012])
            acc.add(V, I.orient(V, [[0, 1, 2], [0, 2, 3], [1, 3, 2], [0, 3, 1]], b - body.hy * 0.003), slot, hw, WHITE)
        V, F = sphere(top - body.hy * 0.011 + out * 0.0028, 0.0038, rings=4, segs=8, scale=(1.0, 1.2, 0.6), frame=(sd, body.hy, out))
        acc.add(V, F, 'accent', hw, hexrgb(stone))


def tikka(acc, body, surf, stone='#B3121F', slot='gold', hairline=0.066, lift=0.007):
    """Maang tikka (sheet 11): a gold chain along the centre parting from the crown to the hairline, a small round gold
    setting there and a ruby drop hanging from it onto the forehead."""
    hw = onehot('head')
    c = Wd.skull(body)
    pts = []
    for ph in np.linspace(82, 0, 60):
        p, nn = I.scalp_root(body, surf, c, 0.0, ph)
        if (p - body.eyes) @ body.hy < hairline:
            break
        pts.append(p + unit(nn) * lift)
    pts = np.array(pts)
    V, F = tube_mesh(pts, 0.0011, segs=4, cap_end=False)
    acc.add(V, F, slot, hw, WHITE)
    for k in range(0, len(pts), 2):    # a bead every other link
        V, F = sphere(pts[k], 0.0018, rings=3, segs=5)
        acc.add(V, F, slot, hw, WHITE)
    end, nn = I.scalp_root(body, surf, c, 0.0, 0.0)
    hit = surf.ray(body.eyes + body.hy * (hairline - 0.006) + body.hz * 0.2, -body.hz, 0.4)
    q = hit[0] + hit[1] * 0.003 if hit is not None else pts[-1]
    fr = unit(hit[1]) if hit is not None else body.hz
    sd = unit(np.cross(body.hy, fr))
    V, F = sphere(q, 0.0055, rings=4, segs=10, scale=(1.0, 1.0, 0.45), frame=(sd, body.hy, fr))
    acc.add(V, F, slot, hw, WHITE)
    V, F = sphere(q - body.hy * 0.0105 + fr * 0.002, 0.0042, rings=4, segs=8, scale=(1.0, 1.35, 0.6), frame=(sd, body.hy, fr))
    acc.add(V, F, 'accent', hw, hexrgb(stone))
    V, F = sphere(q + fr * 0.0022, 0.0024, rings=3, segs=6, scale=(1.0, 1.0, 0.6), frame=(sd, body.hy, fr))
    acc.add(V, F, 'accent', hw, hexrgb(stone))


def jhumkas(acc, body, surf, stone='#B3121F', slot='gold', size=1.0):
    """Jhumkas (sheet 11): a gold stud on each lobe set with a red stone, and under it a little gold bell, its rim
    hung with beads."""
    hw = onehot('head')
    for S, s in (('L', 1), ('R', -1)):
        lobe = I.ear_lobe(body, S) + body.hx * s * 0.004
        out = unit(body.hx * s * math.cos(0.5) + body.hz * math.sin(0.5))
        sd = unit(np.cross(body.hy, out))
        V, F = sphere(lobe + out * 0.002, 0.0045 * size, rings=4, segs=8, scale=(1.0, 1.0, 0.5), frame=(sd, body.hy, out))
        acc.add(V, F, slot, hw, WHITE)
        V, F = sphere(lobe + out * 0.0042, 0.0026 * size, rings=3, segs=6, scale=(1.0, 1.0, 0.6), frame=(sd, body.hy, out))
        acc.add(V, F, 'accent', hw, hexrgb(stone))
        top = lobe - body.hy * 0.007 * size
        prof = [(0.0, 0.0015), (0.003, 0.003), (0.007, 0.0062), (0.012, 0.0085), (0.0155, 0.0098), (0.016, 0.0085)]
        V, F = lathe(top, -body.hy, [(h * size, r * size) for h, r in prof], segs=12, ref=sd)
        C = np.array([WHITE * (0.78 + 0.22 * max(0.0, (v - top) @ unit(out + sd)) / (0.01 * size)) for v in V])
        acc.add(V, F, slot, hw, np.clip(C, 0, 1))
        rim = top - body.hy * 0.0165 * size
        for k in range(10):
            a = 2 * math.pi * k / 10
            q = rim + (sd * math.cos(a) + out * math.sin(a)) * 0.0092 * size - body.hy * 0.002
            V, F = sphere(q, 0.0016 * size, rings=3, segs=5)
            acc.add(V, F, slot, hw, WHITE)


def anklets(acc, body, surf, count=1, r=0.0034, up=0.04, color=None, bells=0, slot='gold'):
    """Gold anklets: rings round each leg just above the ankle bone, with little bells if asked."""
    col = WHITE if color is None else hexrgb(color)
    for S in 'LR':
        a, b = body.heads['shin' + S], body.heads['foot' + S]
        ax = unit(b - a)
        w = onehot('shin' + S)
        for k in range(count):
            c = b - ax * (up + 0.011 * k)
            pts, nrm = ring(surf, c, ax, 0.004 + r, n=22, reach=0.12)
            V, F = tube_mesh(np.concatenate([pts, pts[:1]]), r, segs=6, cap_end=False)
            acc.add(V, F, slot, w, col * (0.95 - 0.08 * k))
            if bells and k == 0:
                for j in range(0, len(pts), max(1, len(pts) // bells)):
                    q = pts[j] + unit(nrm[j]) * (r + 0.003) - ax * 0.004
                    V, F = sphere(q, 0.0035, rings=4, segs=6)
                    acc.add(V, F, slot, w, col * 0.9)


def girdle(acc, body, surf, dy=0.012, gap=0.021, width=0.04, thick=0.006, color=None, stone='#B3121F', y=None):
    """A gold belt (kamarbandh) round the waist over the armour hem or the sari, a ruby clasp in front."""
    lv = O.levels(body); h = body.heads
    y0 = lv['waist'] + dy if y is None else y
    pts, nrm = ring(surf, np.array([0, y0, h['spine'][2]]), [0, 1, 0], gap, n=72, reach=0.5)
    col = WHITE if color is None else hexrgb(color)
    band(acc, surf, pts, nrm, width, thick, 'gold', col * 0.9, closed=True, up=[0, 1, 0])
    for e in (-1, 1):
        rp = pts + np.array([0, e * width * 0.5, 0]) + nrm * thick * 0.6
        V, F = tube_mesh(np.concatenate([rp, rp[:1]]), 0.0028, segs=5, cap_end=False)
        acc.add(V, F, 'gold', np.array([surf.weights_at(p) for p in V]), col)
    i = int(np.argmax(pts[:, 2]))
    n = unit(nrm[i]); p = pts[i] + n * (thick + 0.002)
    sd = unit(np.cross([0, 1.0, 0], n))
    V, F = sphere(p + n * 0.003, 0.012, rings=6, segs=10, scale=(1.0, 0.8, 0.55), frame=(sd, np.array([0, 1.0, 0]), n))
    acc.add(V, F, 'accent', surf.weights_at(p), hexrgb(stone))
    bz = [p + n * 0.001 + (sd * math.cos(a) * 0.0142 + np.array([0, 1.0, 0]) * math.sin(a) * 0.0118) for a in np.linspace(0, 2 * math.pi, 21)]
    V, F = tube_mesh(np.array(bz), 0.0026, segs=5, cap_end=False)
    acc.add(V, F, 'gold', surf.weights_at(p), col)


def vambraces(acc, body, surf, slot='metal', color=None, t0=0.3, t1=0.94, thick=0.007, spikes=0, spike_len=0.035, arm2=True):
    h = body.heads; V = body.v; q = surf.quads
    base = WHITE if color is None else hexrgb(color)
    for S, s in (('L', 1), ('R', -1)):
        A, B = h['fore' + S], h['hand' + S]
        ax = B - A; L = np.linalg.norm(ax); ax = ax / L
        t = ((V - A) @ ax) / L
        rad = np.linalg.norm((V - A) - np.outer((V - A) @ ax, ax), axis=1)
        m = (body.W[:, body.gi['fore' + S]] > 0.4) & (t > t0) & (t < t1) & (rad < 0.08)
        sel = m[q].all(1)
        out_, F_, P_, N_ = layer(acc, surf, sel, 1, lambda P, N: np.full(len(P), thick), lambda P: np.tile(base, (len(P), 1)), slot,
                                 smooth_edges=4)
        parts = [(np.asarray(out_), F_, base)]
        for k in range(spikes):
            tt = t0 + (t1 - t0) * (k + 0.5) / spikes
            c = A + ax * L * tt
            o = -unit(np.cross(ax, [0, 0, 1.0])) * s        # the outer side of the forearm
            hit = surf.ray(c + o * 0.12, -o, 0.2)
            if hit is None:
                continue
            bp = hit[0] + hit[1] * thick
            d = unit(hit[1] - ax * 0.4)
            V2, F2 = tube_mesh(np.array([bp - d * 0.004, bp + d * spike_len]), np.array([0.009 * (1 + 0.6 * (spike_len > 0.04)), 0.0006]), segs=5)
            acc.add(V2, F2, slot, onehot('fore' + S), base * 0.85)
            parts.append((V2, F2, base * 0.85))
        a2i = getattr(body, 'arm2', {}).get(S) if arm2 else None
        if a2i:   # the same bracer on the second pair of arms (a scaled copy of the first)
            a0, a2, sc = a2i
            for Vp, Fp, cp in parts:
                acc.add(a2 + (Vp - a0) * sc, Fp, slot, onehot('fore2' + S), cp)


def barnacles(acc, body, surf, n=70, seed=12, color='#B8B0A0', region=('chest', 'shL', 'shR', 'armL', 'armR', 'spine')):
    rng = np.random.default_rng(seed)
    g = body.gi
    wsum = sum(body.W[:, g[r]] for r in region)
    idx = np.nonzero(wsum > 0.5)[0]
    pick = rng.choice(idx, size=min(n, len(idx)), replace=False)
    for vi in pick:
        p = body.v[vi]; nn = surf.VN[vi]
        r = 0.005 + 0.006 * rng.random()
        fz = unit(nn); fx = unit(np.cross([0, 1.0, 0], fz) if abs(fz[1]) < 0.9 else np.cross([1.0, 0, 0], fz)); fy = np.cross(fz, fx)
        V, F = sphere(p + fz * r * 0.2, r, rings=4, segs=6, scale=(1, 0.6, 1), frame=(fx, fz, -fy))
        acc.add(V, F, 'white', body.W[vi], hexrgb(color) * (0.8 + 0.3 * rng.random()))


def handlebar(acc, body, surf, color, size=1.0, curl=1.0, gray=0.0, gap=0.0025):
    """A thick upturned mustache: from the philtrum along the upper lip, past the mouth corners, curling up
    onto the cheeks."""
    m = body.mouth
    base = hexrgb(color)
    for s, corner in ((1, body.mouthL), (-1, body.mouthR)):
        cl = body.local(corner[None])[0]
        pts = []
        for k in range(11):
            t = k / 10
            x = s * (0.003 + (abs(cl[0]) + 0.018 * size) * t)
            y = body.local(m[None])[0][1] + 0.009 - 0.004 * math.sin(math.pi * min(t / 0.7, 1)) + curl * 0.028 * size * smoothstep(0.62, 1.0, t) ** 1.3
            p = body.eyes + body.hx * x + body.hy * y + body.hz * 0.2
            h = surf.ray(p, -body.hz, 0.4)
            q = (h[0] + h[1] * gap) if h is not None else surf.surface_point(p, gap)[0]
            pts.append(q + body.hz * 0.002 * math.sin(math.pi * t))
        pts = np.array(pts)
        r = np.array([0.0035, 0.0052, 0.006, 0.0062, 0.006, 0.0056, 0.005, 0.0042, 0.0032, 0.0022, 0.0008]) * size
        nrm = np.array([surf.nearest(p)[1] for p in pts])
        V, F = tube_mesh(pts, r, segs=6, flat=0.55, normal_hint=nrm)
        C = np.array([mix(base, hexrgb('#8E877E'), gray * 0.5 * ((i // 6) % 3 == 1)) * (0.85 + 0.15 * (i % 6 < 3)) for i in range(len(V))])
        acc.add(V, F, 'hair', onehot('head'), np.clip(C, 0, 1))



# ---------------------------------------------------------------- sheet 28: Kali's armour and cracks

def trunk_profile(body, surf, nb=180, slab=0.022):
    """Radius of the trunk and legs (arms left out) about the hips' axis, by height and angle: f(y) -> radii in nb bins
    (angle 0 = front, +90 = the body's left)."""
    g = body.gi; Wb = body.W
    vi = np.unique(surf.quads)
    arm = sum(Wb[vi, g[n]] for n in ('armL', 'foreL', 'handL', 'armR', 'foreR', 'handR'))
    vi = vi[arm < 0.2]
    BV = body.v[vi]
    zc = body.heads['hips'][2]
    ang = np.arctan2(BV[:, 0], BV[:, 2] - zc)
    rad = np.hypot(BV[:, 0], BV[:, 2] - zc)

    def f(y):
        sl = np.abs(BV[:, 1] - y) < slab
        rb = np.zeros(nb)
        if sl.any():
            bi_ = ((ang[sl] + math.pi) / (2 * math.pi) * nb).astype(int) % nb
            np.maximum.at(rb, bi_, rad[sl])
        for _ in range(2):
            rb = np.maximum(rb, np.maximum(np.roll(rb, 1), np.roll(rb, -1)))
        return rb
    return f, zc


def crack_lines(acc, body, surf, seed=5, width=0.0042, halo='#8A52D8', face=True, arms=True, belly=True, thighs=True, neck=True,
                belly_y=0.05):
    """Thin jagged cracks of violet light walked over the skin from set places (face, neck, belly, upper arms, thighs),
    a fork here and there: a glowing core over a wider violet seam."""
    rng = np.random.default_rng(seed)
    h = body.heads; lv = O.levels(body)
    hc = hexrgb(halo)
    cracks_ = []    # (start point, direction, length, owner arm side or None)

    def on_front(x, y, dz=0.0):
        hit = surf.ray(np.array([x, y, 0.6]), np.array([0, 0, -1.0]), 1.2)
        return hit[0] if hit is not None else None
    if face:
        E = body.eyes
        for off, d, ln in (((-0.022, 0.062), (0.12, -1.0), 0.052), ((-0.042, -0.026), (-0.08, -1.0), 0.075),
                           ((0.046, -0.022), (0.1, -1.0), 0.07), ((0.02, 0.07), (-0.15, -1.0), 0.03)):
            p0 = E + body.hx * off[0] + body.hy * off[1] + body.hz * 0.04
            cracks_.append((p0, unit(body.hx * d[0] + body.hy * d[1]), ln, None))
    if neck:
        p0 = h['neck'] + body.hy * 0.05 + body.hx * 0.012 + body.hz * 0.07
        cracks_.append((p0, unit(-body.hy + body.hx * 0.1), 0.09, None))
    if belly:
        # sheet 28: two from under the plate running down toward the navel (the left one forking), two down the flanks
        yb = lv['chest'] - belly_y
        for x, dy, d, ln in ((-0.088, 0.0, (0.42, -1.0), 0.15), (0.08, 0.004, (-0.8, -1.0), 0.11),
                             (-0.122, -0.045, (-0.17, -1.0), 0.17), (0.126, -0.05, (0.15, -1.0), 0.16)):
            p = on_front(x, yb + dy)
            if p is not None:
                cracks_.append((p + np.array([0, 0, 0.02]), unit(np.array([d[0], d[1], 0.0])), ln, None))
    if arms:
        for S, s in (('L', 1), ('R', -1)):
            A, B = h['arm' + S], h['fore' + S]
            ax = B - A; L = np.linalg.norm(ax); ax = ax / L
            o = unit(np.array([s * 0.7, 0, 0.7]))
            o = unit(o - ax * (o @ ax))
            c = A + ax * L * 0.3
            cracks_.append((c + o * 0.2, ax, L * 0.55, S))
    if thighs:
        for S, s in (('L', 1), ('R', -1)):
            A, B = h['thigh' + S], h['shin' + S]
            ax = B - A; L = np.linalg.norm(ax); ax = ax / L
            o = unit(np.array([s * 0.35, 0, 1.0]))
            o = unit(o - ax * (o @ ax))
            c = A + ax * L * 0.2
            cracks_.append((c + o * 0.25, unit(ax + np.array([s * 0.04, 0, 0])), L * 0.62, None))

    def walk(p0, d0, length, k0):
        p, n_, i = surf.surface_point(p0, 0.0)
        pts, nrm = [p], [n_]
        total, k = 0.0, k0
        sg = 1 if rng.random() < 0.5 else -1
        while total < length and len(pts) < 120:
            side = unit(np.cross(n_, d0))
            sg = -sg if rng.random() < 0.8 else sg
            nd = unit(d0 + side * sg * (0.35 + 0.7 * rng.random()))
            q = p + nd * (0.006 + 0.012 * rng.random())
            q, n_, i = surf.surface_point(q, 0.0)
            total += max(0.0, float((q - p) @ d0))      # measured along the crack's course, not its zigzag
            p = q
            pts.append(p); nrm.append(n_)
        return np.array(pts), np.array(nrm)

    def draw(pts, nrm, w0, S):
        n = len(pts)
        if n < 3:
            return
        t = np.linspace(0, 1, n)
        rr = w0 * (1.0 - 0.75 * t ** 1.5)
        Wl = [surf.weights_at(p) for p in pts]
        for off, r_k, fl, slot, col in ((0.0006, 2.6, 0.12, 'accent', hc), (0.0013, 1.0, 0.3, 'glow', WHITE)):
            V, F = tube_mesh(pts + nrm * off, rr * r_k, segs=4, flat=fl, normal_hint=nrm, cap_end=False)
            W = np.repeat(np.array(Wl), 4, axis=0)
            acc.add(V, F, slot, W, col)
            a2i = getattr(body, 'arm2', {}).get(S) if S else None
            if a2i:
                a0, a2, sc = a2i
                W2 = np.zeros_like(W)
                for nm, nm2 in (('arm', 'arm2'), ('fore', 'fore2'), ('hand', 'hand2')):
                    W2[:, bi(nm2 + S)] = W[:, bi(nm + S)]
                W2[:, bi('chest')] += 1 - W2.sum(1)
                acc.add(a2 + (V - a0) * sc, F, slot, W2, col)
    for k, (p0, d0, ln, S) in enumerate(cracks_):
        pts, nrm = walk(p0, d0, ln, k)
        draw(pts, nrm, width, S)
        if len(pts) > 8 and ln > 0.06:   # a fork off the middle
            j = int(len(pts) * (0.3 + 0.3 * rng.random()))
            side = unit(np.cross(nrm[j], d0)) * (1 if rng.random() < 0.5 else -1)
            fp, fn = walk(pts[j], unit(d0 + side * 0.9), ln * 0.3, k + 100)
            draw(fp, fn, width * 0.7, S)


def chest_plate(acc, body, surf, slot='metal', color=None, thick=0.01, under=0.055, point=0.035, top=0.06, edge='#4A4160',
                strap=0.032, half=0.19, gap=0.006):
    """Sheet 28: a black plate over the pectorals only, its lower edge dipping to a point over the sternum, a pale
    line round its edge and down its middle, strapped round the back under the arms; the belly left bare. A clean grid
    laid over the trunk (the arms left out)."""
    from mathutils import Vector
    h = body.heads; lv = O.levels(body)
    ny = h['neck'][1]
    base = WHITE if color is None else hexrgb(color)
    ec = hexrgb(edge)
    surf.nearest_trunk(h['chest'])            # builds the trunk-only tree
    xw = half * body.height / 1.95

    def hit(x, y):
        loc, n, i, d = surf.tbvh.ray_cast(Vector((x, y, 0.6)), Vector((0, 0, -1.0)), 1.2)
        if loc is None:
            return None
        ti = surf.tkeep[i]
        loc = np.array(loc)
        return loc, surf.normal_at(loc, ti)
    cols, rows = 27, 15
    V, C, W, N = [], [], [], []
    for r in range(rows):
        v = r / (rows - 1)
        for c in range(cols):
            u = c / (cols - 1) * 2 - 1
            x = u * xw
            yt = ny - top - 0.03 * math.exp(-(x / 0.05) ** 2) + 0.03 * abs(u) ** 2
            yl = lv['chest'] - under - point * math.exp(-(x / 0.035) ** 2) + 0.03 * abs(u) ** 2
            y = yt + (yl - yt) * v
            hh = hit(x, y)
            if hh is None:
                hh = (np.array([x, y, h['chest'][2] + 0.1]), np.array([0, 0, 1.0]))
            p = hh[0] + hh[1] * gap
            V.append(p); N.append(hh[1])
            line = (c == cols // 2) or r == 0 or r == rows - 1 or c == 0 or c == cols - 1
            C.append(ec if line else base * (0.9 + 0.1 * (1 - abs(u))))
            W.append(torso_weights(surf.weights_at(p)))
    V = np.array(V)
    F = I.orient(V, grid(rows, cols), h['chest'] - np.array([0, 0, 0.1]))
    V2, F2 = solid(V, F, thick)
    acc.add(V2, F2, slot, np.concatenate([np.array(W), np.array(W)]), np.concatenate([np.array(C), np.array(C) * 0.8]))
    if strap:   # round the back under the arms
        yc = lv['chest'] - under * 0.5
        pts, nrm = ring(surf, np.array([0, yc, h['chest'][2]]), [0, 1, 0], 0.006, n=64, reach=0.5)
        keep = pts[:, 2] < h['chest'][2] + 0.03
        if keep.sum() > 4 and (~keep).any():
            start = int(np.nonzero(~keep)[0][-1]) + 1
            order = [(start + k) % len(pts) for k in range(len(pts)) if keep[(start + k) % len(pts)]]
            band(acc, surf, pts[order], nrm[order], strap, 0.005, slot, base * 0.9, closed=False, up=[0, 1, 0])


def tassets(acc, body, surf, slot='metal', color=None, angles=(31, 64, 99, 135), length=0.3, width=0.092, rows=5, belt=0.05,
            gap=0.02, edge='#4A4160', thick=0.004, drop=0.0):
    """Sheet 28: a broad iron belt with lamellar flaps hanging from it over the hips and thighs (each a column of
    overlapping rows of plates, a pale line along every row), front, sides and back; the front left open."""
    lv = O.levels(body); h = body.heads
    base = WHITE if color is None else hexrgb(color)
    ec = hexrgb(edge)
    top = lv['waist'] - 0.005 - drop
    prof, zc = trunk_profile(body, surf)
    nb = 180
    pts, nrm = ring(surf, np.array([0, top, zc]), [0, 1, 0], 0.012, n=64, reach=0.5)
    band(acc, surf, pts, nrm, belt, 0.009, slot, base * 0.95, up=[0, 1, 0])
    for e in (1, -1):
        Ve = pts + np.array([0, e * belt * 0.5, 0]) + nrm * 0.0095
        V, F = tube_mesh(np.concatenate([Ve, Ve[:1]]), 0.003, segs=5, cap_end=False)
        acc.add(V, F, slot, onehot('hips'), ec)
    y0 = top - belt * 0.45
    nr = rows * 3 + 1
    ys = np.linspace(y0, y0 - length, nr)
    R = [prof(y) for y in ys]
    for side in (1, -1):
        for a_deg in angles:
            ac = math.radians(a_deg) * side
            Rmid = float(R[0][int((ac + math.pi) / (2 * math.pi) * nb) % nb])
            half = width / 2 / max(Rmid, 0.08)
            cols = 7
            Vp, Cp, Wp = [], [], []
            prev = None
            for r, y in enumerate(ys):
                tr = r / (nr - 1)
                row_r = []
                for c in range(cols):
                    a = ac - half + 2 * half * c / (cols - 1)
                    k = int((a + math.pi) / (2 * math.pi) * nb) % nb
                    rb = max(R[r][k], R[r][(k + 1) % nb], R[r][k - 1]) + gap
                    row_r.append(rb)
                row_r = np.array(row_r)
                row_r = np.full(cols, row_r.max()) * 0.6 + row_r * 0.4     # a stiff plate, not a sleeve
                if prev is not None:
                    row_r = np.maximum(row_r, prev)                          # hangs straight once past the widest
                prev = row_r
                fr = (r % 3) / 3.0                                           # each row of plates overlaps the one below
                for c in range(cols):
                    a = ac - half + 2 * half * c / (cols - 1)
                    rr = row_r[c] + 0.004 * (1 - fr) + 0.006 * tr
                    Vp.append([math.sin(a) * rr, y, zc + math.cos(a) * rr])
                    Cp.append(ec if r % 3 == 0 and r > 0 else base * (0.85 + 0.25 * fr))
                    leg = onehot('thigh' + ('L' if math.sin(a) > 0 else 'R'))
                    kk = float(smoothstep(0.15, 1.0, tr)) * (0.75 if abs(a_deg) < 70 else 0.45)
                    Wp.append(onehot('hips') * (1 - kk) + leg * kk)
            Fp = I.orient(np.array(Vp), grid(nr, cols), np.array([0, ys.mean(), zc]))
            V2, F2 = solid(np.array(Vp), Fp, thick)
            acc.add(V2, F2, slot, np.concatenate([np.array(Wp), np.array(Wp)]), np.concatenate([np.array(Cp), np.array(Cp) * 0.7]))


def loin_panel(acc, body, surf, color, width=0.15, hem=('knee', 0.06), rag=0.05, gap=0.012, slot='cloth2', seed=7, back=False, drop=0.0):
    """A ragged cloth panel hanging from the belt down the front (and the back): straight down from the belly,
    never drawn back in between the legs; its hem torn into points."""
    lv = O.levels(body); h = body.heads
    base = hexrgb(color)
    rng = np.random.default_rng(seed)
    top = lv['waist'] - 0.025 - drop
    hy = lv[hem[0]] + hem[1] if isinstance(hem, (tuple, list)) else hem
    cols, rows = 11, 16
    for zs in ((1, -1) if back else (1,)):
        teeth = rag * (0.3 + 0.7 * rng.random(cols)) * (np.arange(cols) % 2 == 1)
        G = np.zeros((rows, cols, 3)); C = []; W = []
        for c in range(cols):
            u = c / (cols - 1) - 0.5
            zprev = None
            yend = hy - teeth[c]
            for r in range(rows):
                t = r / (rows - 1)
                y = top + (yend - top) * t
                x = u * width * (1 + 0.25 * t)
                hit = surf.ray(np.array([x, y, zs * 0.6]), np.array([0, 0, -zs * 1.0]), 1.2)
                zf = hit[0][2] + zs * gap if hit is not None else (zprev if zprev is not None else h['hips'][2] + zs * 0.12)
                if zprev is not None:
                    zf = max(zf, zprev) if zs > 0 else min(zf, zprev)
                zprev = zf
                G[r, c] = [x, y, zf + zs * 0.004 * math.sin(u * 9 + t * 2)]
        for r in range(rows):
            t = r / (rows - 1)
            for c in range(cols):
                u = c / (cols - 1) - 0.5
                C.append(base * (0.85 + 0.2 * math.sin(u * 9 + t * 2)) * (1 - 0.2 * t))
                k = float(smoothstep(0.1, 0.8, t))
                W.append(onehot('hips') * (1 - k) + (onehot('thighL') + onehot('thighR')) * 0.5 * k)
        V = G.reshape(-1, 3)
        F = grid(rows, cols)
        if zs < 0:
            F = [f[::-1] for f in F]
        acc.add(V, F, slot, np.array(W), np.clip(np.array(C), 0, 1))


def greaves(acc, body, surf, slot='metal', color=None, t0=0.12, t1=0.86, thick=0.009, spike=0.045, edge='#4A4160'):
    """Sheet 28: black iron shin guards from below the knee to the ankle, flared at the top, with a spike over the knee."""
    h = body.heads; V = body.v; q = surf.quads
    base = WHITE if color is None else hexrgb(color)
    for S, s in (('L', 1), ('R', -1)):
        A, B = h['shin' + S], h['foot' + S]
        ax = B - A; L = np.linalg.norm(ax); ax = ax / L
        t = ((V - A) @ ax) / L
        m = (body.W[:, body.gi['shin' + S]] > 0.45) & (t > t0) & (t < t1)
        sel = m[q].all(1)
        out_, F_, P_, N_ = layer(acc, surf, sel, 1, lambda P, N, A=A, ax=ax, L=L: thick * (1 + 0.6 * np.clip(1 - ((P - A) @ ax) / L / 0.4, 0, 1)),
                                 lambda P: np.tile(base, (len(P), 1)), slot, smooth_edges=4)
        out_ = np.asarray(out_)
        for loop in Wd.boundary_loops(F_):
            if len(loop) < 8:
                continue
            pl = out_[loop]
            Vt, Ft = tube_mesh(np.concatenate([pl, pl[:1]]), 0.003, segs=5, cap_end=False)
            acc.add(Vt, Ft, slot, onehot('shin' + S), hexrgb(edge))
        if spike:
            fw = np.array([0, 0, 1.0])
            c = A + ax * L * (t0 + 0.04)
            hit = surf.ray(c + fw * 0.25, -fw, 0.4)
            if hit is not None:
                bp = hit[0] + hit[1] * thick * 1.4
                d = unit(fw + np.array([0, 0.9, 0]))
                V2, F2 = tube_mesh(np.array([bp - d * 0.006, bp + d * spike * 0.5, bp + d * spike]), np.array([0.016, 0.007, 0.0006]), segs=5)
                acc.add(V2, F2, slot, onehot('shin' + S), base * 0.85)

ITEMS2 = {'crown': crown, 'sari': sari, 'skirt': lambda acc, body, surf, **kw: skirt(acc, body, surf, **kw), 'ghagra': ghagra,
          'blouse': blouse, 'pallu': pallu, 'trousers': trousers, 'kurta': kurta, 'jacket': jacket, 'scarf': scarf, 'shoes': shoes,
          'cloak': cloak, 'shroud': shroud, 'loincloth': loincloth, 'garland': garland, 'horns': horns, 'tusks': tusks, 'claws': claws,
          'cracks': cracks, 'extra_arms': extra_arms, 'wings': wings, 'pauldrons': pauldrons, 'vambraces': vambraces,
          'barnacles': barnacles, 'lamellar': lamellar, 'quilted_band': quilted_band, 'plated_belt': plated_belt,
          'lotus_guards': lotus_guards, 'cuffs': cuffs, 'girdle': girdle, 'drops': drops, 'anklets': anklets,
          'tikka': tikka, 'jhumkas': jhumkas, 'crack_lines': crack_lines, 'chest_plate': chest_plate, 'tassets': tassets,
          'loin_panel': loin_panel, 'greaves': greaves}
HAIR = {'long': long_hair, 'wild': wild_hair, 'bun': bun, 'braid': braid, 'ponytail': ponytail}


# ---------------------------------------------------------------- props (rigid, on a hand bone)

def prop_parts(kind):
    """(parts, mount) for a prop: parts = [(V, F, slot, colour)] built along +Z with the grip at the origin
    ('fist': Z leaves the fist past the thumb, Y up) or standing on the palm ('palm': Z out of the palm)."""
    P = []
    lz = I.lathe_z
    if kind == 'gada':     # sheet 07: Duryodhana's mace, 1.50 m and round in section: a pear-shaped dark iron head (~34 cm)
        # with three gold bands and a gold lotus finial, a dark iron shaft ringed in gold, a leather-bound grip at the
        # foot and a gold pommel. Held by the middle of the grip.
        leather = hexrgb('#3A2A22')
        V, F = lz([(-0.275, 0.0005), (-0.272, 0.012), (-0.262, 0.022), (-0.25, 0.025), (-0.238, 0.021), (-0.228, 0.018)], segs=12)
        P.append((V, F, 'gold', WHITE))
        V, F = lz([(-0.23 + 0.44 * k / 22, 0.0192 + 0.0012 * (k % 2)) for k in range(23)], segs=10)   # ridged leather wrap
        C = np.array([leather * (0.78 + 0.32 * (0.5 + 0.5 * math.sin(v[2] * 260 + math.atan2(v[1], v[0]) * 1.0))) for v in V])
        P.append((V, F, 'cloth2', np.clip(C, 0, 1)))
        V, F = lz([(0.205, 0.0182), (0.45, 0.0192), (0.7, 0.0205)], segs=10)
        P.append((V, F, 'metal', WHITE * 0.9))
        for z in (-0.232, 0.21, 0.45, 0.66):
            V, F = lz([(z - 0.011, 0.02), (z - 0.006, 0.0255), (z + 0.006, 0.0255), (z + 0.011, 0.02)], segs=12)
            P.append((V, F, 'gold', WHITE))
        V, F = lz([(0.69, 0.021), (0.705, 0.03), (0.73, 0.036), (0.755, 0.034), (0.765, 0.04)], segs=14)   # collar under the head
        P.append((V, F, 'gold', WHITE))
        H0, H1, R = 0.76, 1.10, 0.168        # the head: narrow at the shaft, broadest high up, a low dome on top

        def head_r(z):
            u = (z - H0) / (H1 - H0)
            return R * max(0.0, math.sin(math.pi * min(1.0, 0.1 + 0.9 * u) ** 0.85)) ** 0.62 * (0.55 + 0.45 * smoothstep(0.0, 0.55, u))
        zs = [H0 + (H1 - H0) * k / 24 for k in range(25)]
        prof = [(z, max(head_r(z), 0.035 if z < H0 + 0.02 else 0.0005)) for z in zs]
        V, F = lz(prof, segs=28)
        C = np.array([WHITE * (0.8 + 0.2 * max(0.0, (v[0] + v[1]) / (1.42 * max(1e-6, math.hypot(v[0], v[1]))))) for v in V])
        P.append((V, F, 'metal', np.clip(C, 0, 1)))
        for u in (0.3, 0.55, 0.8):          # three gold bands standing proud of the iron
            z = H0 + (H1 - H0) * u
            r = head_r(z)
            V, F = lz([(z - 0.016, head_r(z - 0.016) + 0.001), (z - 0.012, head_r(z - 0.012) + 0.006), (z + 0.012, head_r(z + 0.012) + 0.006),
                       (z + 0.016, head_r(z + 0.016) + 0.001)], segs=28)
            P.append((V, F, 'gold', WHITE))
        V, F = lz([(1.085, 0.03), (1.1, 0.034), (1.13, 0.031), (1.165, 0.024), (1.195, 0.013), (1.215, 0.004), (1.225, 0.0005)], segs=12)
        P.append((V, F, 'gold', WHITE))      # the lotus finial
        for k in range(8):                   # its sepals
            a = 2 * math.pi * k / 8
            d = np.array([math.cos(a), math.sin(a), 0.0])
            b0 = np.array([0, 0, 1.092]) + d * 0.026
            tip = b0 + d * 0.022 + np.array([0, 0, 0.03])
            sd = np.cross([0, 0, 1.0], d)
            V = [b0 - sd * 0.012, b0 + sd * 0.012, tip, b0 + d * 0.012 + np.array([0, 0, 0.012])]
            F = [[0, 1, 3], [1, 2, 3], [2, 0, 3], [0, 2, 1]]
            P.append((np.array(V), I.orient(V, F, np.array([0, 0, 1.1])), 'gold', WHITE))
        return P, 'fist'
    if kind == 'bow':   # Drona's great bow (sheet 04): 1.95 m, braced, its string 0.2 m from the red-bound grip on the
        n = 61          # +Y side, the tips curling past the string with bronze caps; the grip at the origin
        B, tn, half = 0.2, 0.92, 0.975
        pts, wd = [], []
        for k in range(n):
            t = k / (n - 1) * 2 - 1
            a = abs(t)
            y = B * (a / tn) ** 1.8 if a <= tn else B + 0.05 * ((a - tn) / (1 - tn)) ** 1.2
            pts.append([0, y, half * t]); wd.append(0.018 * (1 - 0.55 * a ** 1.4))
        pts = np.array(pts)
        V, F = tube_mesh(pts, np.array(wd), segs=8, flat=0.72, normal_hint=np.array([0, 1.0, 0]))
        C = np.array([hexrgb('#4A3020') * (0.82 + 0.18 * math.sin(i // 8 * 0.9) + 0.08 * (i % 8 in (0, 4))) for i in range(len(V))])
        P.append((V, F, 'wood', np.clip(C, 0, 1)))
        g = [k for k in range(n) if abs(pts[k, 2]) <= 0.08]   # the grip binding
        V, F = tube_mesh(pts[g], np.array(wd)[g] * 1.14, segs=8, flat=0.78, normal_hint=np.array([0, 1.0, 0]), cap_end=False)
        C = np.array([hexrgb('#9E2A1E') * (0.78 + 0.22 * ((i // 8) % 2)) for i in range(len(V))])
        P.append((V, F, 'cloth2', C))
        for sgn in (1, -1):   # bronze tip caps
            tip = [k for k in range(n) if pts[k, 2] * sgn >= half * 0.955]
            V, F = tube_mesh(pts[tip] if sgn > 0 else pts[tip][::-1], np.array(wd)[tip] * 1.18, segs=8, flat=0.8,
                             normal_hint=np.array([0, 1.0, 0]))
            P.append((V, F, 'metal', WHITE))
        nock = half * tn
        V, F = tube_mesh(np.array([[0, B + 0.002, -nock], [0, B + 0.002, nock]]), 0.0016, segs=4, cap_end=False)
        P.append((V, F, 'white', hexrgb('#D8CFB0')))
        return P, 'fist'
    if kind == 'gandiva':   # a tall recurve bow along Z, its belly bending towards -Y, with a string
        n = 31
        pts, rr = [], []
        for k in range(n):
            t = k / (n - 1) * 2 - 1
            z = 0.82 * t
            y = -0.1 * (1 - t * t) + 0.05 * max(0.0, abs(t) - 0.78) / 0.22 * (abs(t) > 0.78)
            pts.append([0, y, z]); rr.append(0.018 * (1 - 0.65 * abs(t) ** 1.3))
        pts = np.array(pts)
        V, F = tube_mesh(pts, np.array(rr), segs=6, normal_hint=np.array([1.0, 0, 0]))
        col = hexrgb('#3A2A1E')
        C = np.array([col * (0.8 + 0.2 * math.sin(i // 6 * 0.8)) for i in range(len(V))])
        P.append((V, F, 'wood', C))
        for z in (-0.06, 0.06, -0.5, 0.5, -0.78, 0.78):
            k = int(round((z / 0.82 + 1) / 2 * (n - 1)))
            V, F = tube_mesh(np.array([pts[k] - [0, 0, 0.012], pts[k] + [0, 0, 0.012]]), rr[k] * 1.25, segs=6, cap_end=False)
            P.append((V, F, 'gold', WHITE))
        V, F = tube_mesh(np.array([pts[1], pts[-2]]), 0.0016, segs=4, cap_end=False)
        P.append((V, F, 'white', hexrgb('#D8D0B8')))
        return P, 'fist'
    if kind == 'flute':     # sheet 08: a bamboo bansuri, 62 cm: a blow hole, six finger holes, gold and red thread at both ends
        z0, z1 = -0.25, 0.37
        zs = sorted(set([z0, z1] + [z0 + (z1 - z0) * k / 62 for k in range(1, 62)]))
        V, F = lz([(z, 0.0108) for z in zs], segs=10)
        C = []
        holes = (0.31,) + tuple(-0.02 + 0.026 * k for k in range(6))
        for v in V:
            z = v[2]
            node = any(abs(z - zz) < 0.005 for zz in (-0.1, 0.17))
            hole = v[1] > 0.007 and any(abs(z - zz) < (0.0045 if zz == 0.31 else 0.0035) for zz in holes)
            grain = 0.94 + 0.06 * math.sin(math.atan2(v[1], v[0]) * 5 + z * 40)
            C.append(hexrgb('#2A1A0C') if hole else hexrgb('#9A7034') if node else hexrgb('#C9A15A') * grain)
        for zc in (z0, z1):
            Vc, Fc = lz([(zc, 0.0108), (zc + (0.001 if zc == z0 else -0.001), 0.0)], segs=10)
            P.append((Vc, Fc, 'wood', hexrgb('#9A7034')))
        P.append((V, F, 'wood', np.clip(np.array(C), 0, 1)))
        for zc, sg in ((z0, 1), (z1, -1)):     # at each end: red thread at the tip, a gold band, red thread again
            for a, b, slot_, col_ in ((0.0, 0.012, 'cloth2', hexrgb('#B3261E')), (0.012, 0.024, 'gold', WHITE),
                                      (0.024, 0.031, 'cloth2', hexrgb('#B3261E'))):
                za, zb = sorted((zc + sg * a, zc + sg * b))
                Vb, Fb = lz([(za, 0.0118), (zb, 0.0118)], segs=10)
                P.append((Vb, Fb, slot_, col_ if slot_ != 'gold' else WHITE))
        return P, 'fist'
    if kind == 'trident':   # sheet 28: Kali's trishula, 2.70 m to his 2.60: black iron, a leaf blade between two flame-curved
        # prongs rising from a crescent, violet light along every edge, three diamond knuckles down the shaft, a spiked butt
        iron, edgec = WHITE * 0.85, hexrgb('#4A4160')
        V, F = lz([(-0.735, 0.012), (-0.72, 0.0135), (0.9, 0.0135), (0.915, 0.016)], segs=10)
        P.append((V, F, 'metal', iron))
        V, F = lz([(-0.8, 0.0006), (-0.775, 0.012), (-0.745, 0.021), (-0.735, 0.012)], segs=4)
        P.append((V, F, 'metal', iron))
        for z in (0.8, -0.08, -0.38):
            V, F = lz([(z - 0.032, 0.0135), (z - 0.006, 0.03), (z + 0.006, 0.03), (z + 0.032, 0.0135)], segs=4)
            P.append((V, F, 'metal', WHITE))
        # the crescent: a heavy curved bar, its horns rising to carry the side prongs
        cr = np.array([[x, 0, 0.905 + 0.085 * (abs(x) / 0.15) ** 2.2] for x in np.linspace(-0.15, 0.15, 21)])
        rr = 0.021 * (1 - 0.4 * (np.abs(cr[:, 0]) / 0.15) ** 2)
        V, F = tube_mesh(cr, rr, segs=8, flat=0.55, normal_hint=np.array([0, 1.0, 0]))
        P.append((V, F, 'metal', WHITE))

        def leaf(spine, half_w, th):
            """A flat blade along a curve in the XZ plane: a diamond section, its edges sharp."""
            n = len(spine)
            Vv, Ff = [], []
            for k in range(n):
                tt = unit(spine[min(k + 1, n - 1)] - spine[max(k - 1, 0)])
                sd = np.array([tt[2], 0, -tt[0]])
                for o in (sd * half_w[k], np.array([0, th[k], 0]), -sd * half_w[k], np.array([0, -th[k], 0])):
                    Vv.append(spine[k] + o)
            for k in range(n - 1):
                for e in range(4):
                    a_, b_ = k * 4 + e, k * 4 + (e + 1) % 4
                    Ff.append([a_, b_, b_ + 4, a_ + 4])
            Vv.append(spine[-1] + unit(spine[-1] - spine[-2]) * 0.004)
            c = len(Vv) - 1
            for e in range(4):
                Ff.append([(n - 1) * 4 + e, (n - 1) * 4 + (e + 1) % 4, c])
            Vv = np.array(Vv)
            edges = [Vv[0:n * 4:4], Vv[2:n * 4:4]]
            return Vv, Ff, edges
        tz = np.linspace(0, 1, 16)
        sp = np.array([[0, 0, 0.9 + 0.33 * t] for t in tz])
        hw = 0.034 * np.sin(np.pi * (0.12 + 0.88 * tz)) ** 0.7 * (1 - 0.2 * tz) + 0.006 * (1 - tz) ** 2
        V, F, edges = leaf(sp, hw, 0.009 * (1 - 0.8 * tz) + 0.002)
        P.append((V, F, 'metal', WHITE))
        for e in edges:
            V, F = tube_mesh(e[2:], 0.0032 * (1 - 0.6 * np.linspace(0, 1, len(e) - 2)), segs=4)
            P.append((V, F, 'glow', WHITE))
        for sg in (1, -1):   # the side prongs: on from the crescent's horns, bellying out, then curling up and in like flames
            tip = np.array([0.15, 0, 0.99])
            tan = unit(np.array([1.0, 0, 1.247]))       # the crescent's own slope at its horn
            b0 = tip - tan * 0.012                      # starts a little inside the horn so no seam shows
            b1, b2, b3 = tip + tan * 0.065, np.array([0.232, 0, 1.09]), np.array([0.19, 0, 1.165])
            tt = np.linspace(0, 1, 16)[:, None]
            q = (1 - tt) ** 3 * b0 + 3 * (1 - tt) ** 2 * tt * b1 + 3 * (1 - tt) * tt ** 2 * b2 + tt ** 3 * b3
            q[:, 0] *= sg
            t1 = tt[:, 0]
            hw = np.interp(t1, [0, 0.15, 0.32, 0.6, 0.85, 1.0], [0.0125, 0.02, 0.024, 0.017, 0.008, 0.0015])
            V, F, edges = leaf(q, hw, 0.0085 * (1 - 0.7 * t1) + 0.002)
            P.append((V, F, 'metal', WHITE))
            outer = edges[0] if sg > 0 else edges[1]
            V, F = tube_mesh(outer[1:], 0.0028 * (1 - 0.6 * np.linspace(0, 1, len(outer) - 1)), segs=4)
            P.append((V, F, 'glow', WHITE))
        return P, 'fist'
    if kind == 'club':      # the rakshasa's spiked log
        prof = [(-0.13, 0.02), (-0.11, 0.028), (0.1, 0.032), (0.3, 0.042), (0.55, 0.066), (0.72, 0.078), (0.8, 0.065), (0.84, 0.02)]
        V, F = lz(prof, segs=12)
        C = np.array([hexrgb('#5A3A22') * (0.75 + 0.25 * math.sin(v[2] * 60 + math.atan2(v[1], v[0]) * 3)) for v in V])
        P.append((V, F, 'wood', C))
        for z in (0.33, 0.6):
            r = float(np.interp(z, [p[0] for p in prof], [p[1] for p in prof]))
            V, F = lz([(z - 0.012, r + 0.004), (z + 0.012, r + 0.004)], segs=12)
            P.append((V, F, 'metal', WHITE * 0.7))
        rng = np.random.default_rng(3)
        for k in range(16):
            z = 0.42 + 0.36 * rng.random()
            a = rng.random() * 2 * math.pi
            r = float(np.interp(z, [p[0] for p in prof], [p[1] for p in prof]))
            d = np.array([math.cos(a), math.sin(a), 0.15])
            b = np.array([0, 0, z]) + d * r * 0.95
            V, F = tube_mesh(np.array([b, b + unit(d) * 0.045]), np.array([0.011, 0.0005]), segs=5)
            P.append((V, F, 'metal', WHITE * 0.75))
        return P, 'fist'
    if kind == 'flame_mace':   # Kapala's mace: a charred shaft, a head of living fire
        V, F = lz([(-0.2, 0.005), (-0.19, 0.026), (-0.15, 0.03), (-0.12, 0.022), (0.62, 0.024), (0.66, 0.04)], segs=10)
        P.append((V, F, 'metal', WHITE * 0.6))
        prof = [(0.65, 0.04)] + [(0.66 + 0.26 * k / 10, 0.14 * math.sin(math.pi * (0.06 + 0.88 * k / 10)) ** 0.8) for k in range(11)] + [(0.93, 0.01)]
        V, F = lz(prof, segs=16)
        C = np.array([WHITE * (0.5 + 0.5 * abs(math.sin(math.atan2(v[1], v[0]) * 3 + v[2] * 30))) for v in V])
        P.append((V, F, 'glow', C))
        rng = np.random.default_rng(5)
        for k in range(9):
            a = k / 9 * 2 * math.pi
            b = np.array([math.cos(a) * 0.1, math.sin(a) * 0.1, 0.8])
            q = [b + np.array([math.cos(a) * 0.05 * t, math.sin(a) * 0.05 * t, 0.2 * t]) + np.array([0, 0.015 * math.sin(t * 5 + k), 0]) for t in np.linspace(0, 1, 6)]
            V, F = tube_mesh(np.array(q), 0.03 * np.array([1.0, 0.9, 0.7, 0.5, 0.3, 0.05]), segs=6)
            P.append((V, F, 'glow', WHITE * 0.75))
        return P, 'fist'
    if kind == 'staff':
        prof = [(-1.0, 0.012), (-0.98, 0.018)] + [(z, 0.018 + 0.003 * math.sin(z * 23)) for z in np.linspace(-0.9, 0.85, 12)] + [(0.9, 0.022), (0.93, 0.008)]
        V, F = lz(prof, segs=8)
        P.append((V, F, 'wood', np.array([hexrgb('#6A4A2A') * (0.8 + 0.2 * math.sin(v[2] * 40)) for v in V])))
        fx, fy, fz = np.array([1.0, 0, 0]), np.array([0, 0, 1.0]), np.array([0, -1.0, 0])
        Vs, Fs = sphere(np.array([0, 0, 0.98]), 0.05, rings=8, segs=12, scale=(0.82, 0.92, 1.0), frame=(np.cross(fy, fz), fy, fz))
        Cs = []
        for v in Vs:
            d = (v - np.array([0, 0, 0.98])) / 0.05
            x, y, z = d @ np.cross(fy, fz), d @ fy, d @ fz
            dark = z > 0.35 and (any((x - sx) ** 2 + (y + 0.02) ** 2 < 0.075 for sx in (-0.36, 0.36)) or x * x + (y + 0.36) ** 2 < 0.02)
            Cs.append(hexrgb('#1A1210') if dark else hexrgb('#D8CFB8'))
        P.append((Vs, Fs, 'white', np.array(Cs)))
        return P, 'fist'
    if kind == 'book':      # a palm-leaf manuscript between wooden boards, tied with a cord
        V, F = I.box_mesh([0, 0, 0.022], [0.34, 0.058, 0.03])
        P.append((V, F, 'white', hexrgb('#D8C89A')))
        for z in (0.005, 0.039):
            V, F = I.box_mesh([0, 0, z], [0.35, 0.064, 0.008])
            P.append((V, F, 'wood', hexrgb('#6A3A1E')))
        V, F = I.box_mesh([0.06, 0, 0.022], [0.008, 0.07, 0.046])
        P.append((V, F, 'accent', hexrgb('#9A2018')))
        return P, 'palm'
    if kind == 'fire_bowl':
        V, F = lathe(np.zeros(3), np.array([0, 0, 1.0]), [(0.01, 0.0), (0.012, 0.04), (0.03, 0.07), (0.055, 0.085), (0.062, 0.088), (0.058, 0.078), (0.04, 0.06)], segs=14)
        P.append((V, F, 'metal', WHITE * 0.7))
        for k in range(7):
            a = k / 7 * 2 * math.pi
            b = np.array([math.cos(a) * 0.035, math.sin(a) * 0.035, 0.045])
            q = [b + np.array([0.01 * math.sin(t * 4 + k), 0.01 * math.cos(t * 3 + k), 0.18 * t * (0.7 + 0.3 * math.sin(k * 1.3))]) for t in np.linspace(0, 1, 6)]
            V, F = tube_mesh(np.array(q), 0.032 * np.array([1.0, 0.95, 0.75, 0.5, 0.25, 0.03]), segs=6)
            P.append((V, F, 'glow', WHITE * (0.7 + 0.3 * (k % 2))))
        return P, 'palm'
    if kind == 'lamp':      # Ira's diya: a brass hand lamp, a boat-shaped bowl drawn to a spout on a short foot, a ring handle
        brass = np.array([0.9, 0.85, 0.78])
        prof = [(0.0, 0.001), (0.0, 0.026), (0.004, 0.027), (0.008, 0.02), (0.016, 0.01), (0.024, 0.008), (0.03, 0.012),
                (0.033, 0.022), (0.038, 0.034), (0.046, 0.042), (0.052, 0.044), (0.054, 0.04), (0.05, 0.03), (0.047, 0.0)]
        V, F = lathe(np.zeros(3), np.array([0, 0, 1.0]), prof, segs=28)
        out, C = [], []
        for v in V:
            oil = v[2] > 0.045 and v[2] < 0.0505 and math.hypot(v[0], v[1]) < 0.031
            if v[2] > 0.029:    # the bowl: drawn out into a boat, pinched to a spout at +x that rises to its lip
                ang = math.atan2(v[1], v[0])
                k = max(0.0, math.cos(ang)) ** 5
                lift = min(1.0, (v[2] - 0.029) / 0.025)
                v = np.array([v[0] * 1.18 + k * 0.036 * lift, v[1] * (1 - 0.55 * k * lift), v[2] + k * 0.007 * lift])
            out.append(v)
            C.append(brass * (0.3 if oil else 1.0))
        out = np.array(out)
        P.append((out, F, 'gold', np.array(C)))
        rc = np.array([-0.064, 0, 0.046])
        q = np.array([rc + np.array([math.cos(t) * 0.012, 0, math.sin(t) * 0.012]) for t in np.linspace(0, 2 * math.pi, 17)])
        V, F = tube_mesh(q, 0.0028, segs=6, cap_end=False)
        P.append((V, F, 'gold', brass))
        tip = out[np.argmax(out[:, 0])]
        fb = tip + np.array([-0.007, 0, 0.001])
        V, F = tube_mesh(np.array([fb - [0.004, 0, 0.004], fb + [0, 0, 0.004]]), 0.0014, segs=5)
        P.append((V, F, 'dark', np.array([0.12, 0.1, 0.08])))
        V, F = tube_mesh(np.array([fb + [0, 0, 0.002], fb + [0.001, 0, 0.011], fb + [0, 0, 0.023], fb + [-0.002, 0, 0.039]]),
                         np.array([0.0042, 0.0066, 0.0038, 0.0004]), segs=8)
        P.append((V, F, 'glow', WHITE))
        return P, 'palm'
    raise KeyError('unknown prop ' + kind)
