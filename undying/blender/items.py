# Costume pieces from the character sheets (docs: the three Ashwatthama turnarounds):
# jata hair, topknots, the forehead jewel / wound, the mantle, rope belt, limb wraps,
# kavacha armour, jewellery, sashes, the sacred thread, and weapons (props).
import math
import numpy as np
import wardrobe as Wd
from wardrobe import onehot, ring, band, tube_mesh, comb_lock, layer, submesh
from mhchar import NAMES, unit, smoothstep, hexrgb, mix
import outfits as O

WHITE = np.ones(3)


def orient(V, F, ref):
    """Wind every face so its normal points away from the point ref (inside the body or the part)."""
    V = np.asarray(V, float)
    out = []
    for f in F:
        P = V[f]
        n = np.zeros(3)
        for i in range(len(f)):
            a, b = P[i], P[(i + 1) % len(f)]
            n += np.array([(a[1] - b[1]) * (a[2] + b[2]), (a[2] - b[2]) * (a[0] + b[0]), (a[0] - b[0]) * (a[1] + b[1])])
        out.append(list(f) if n @ (P.mean(0) - ref) >= 0 else list(f)[::-1])
    return out


def surf_at(surf, p, gap=0.0):
    loc, n, i, d = surf.nearest(p)
    return loc + n * gap, n, i


def face_point(body, surf, dx, dy, gap=0.0):
    """Point on the face/forehead at head-frame offsets from between the eyes (ray cast from the front)."""
    o = body.eyes + body.hx * dx + body.hy * dy + body.hz * 0.2
    h = surf.ray(o, -body.hz, 0.4)
    if h is None:
        return surf_at(surf, o, gap)[:2]
    return h[0] + h[1] * gap, h[1]


def tangent_frame(n, right):
    u = unit(right - n * (n @ right))
    return u, np.cross(n, u)


def grid_on_surface(surf, c, u, v, xs, ys, off):
    """Points c + u*x + v*y projected onto the body and lifted by off(x, y)."""
    P = np.zeros((len(ys), len(xs), 3))
    for j, y in enumerate(ys):
        for i, x in enumerate(xs):
            q, n, ti = surf_at(surf, c + u * x + v * y)
            P[j, i] = q + n * off(x, y)
    return P


def grid_faces(rows, cols, closed=False):
    F = []
    cc = cols if closed else cols - 1
    for r in range(rows - 1):
        for c in range(cc):
            a = r * cols + c; b = r * cols + (c + 1) % cols
            F.append([a, b, b + cols, a + cols])
    return F


# ---------------------------------------------------------------- forehead: jewel and wound

def forehead_diamond(acc, body, surf, kind='wound', w=0.035, h=0.05, dy=0.045, glow='#FFC27A', ember='#E8692A', gem='#9FE3F0',
                     proj=None, depth=0.004):
    """The Syamantaka-like jewel set in the forehead, or the raw socket it was torn from.
    Glow-slot vertex colours scale the emissive colour: white at the core, falling off at the edge."""
    c, n = face_point(body, surf, 0, dy)
    u, v = tangent_frame(n, body.hx)
    corners = [(0, h / 2), (w / 2, 0), (0, -h / 2), (-w / 2, 0)]
    inside = c - n * 0.06

    def outline(k, z=0.0, on=None):
        pts = []
        for i in range(24):
            t = i / 24 * 4
            a = int(t) % 4; f = t - int(t)
            p0, p1 = corners[a], corners[(a + 1) % 4]
            x, y = (p0[0] + (p1[0] - p0[0]) * f) * k, (p0[1] + (p1[1] - p0[1]) * f) * k
            q, nn, ti = surf_at(surf, c + u * x + v * y)
            pts.append(on(q, z) if on else q + nn * z)
        return np.array(pts)
    hw = onehot('head')
    ring_faces = lambda nr: [[r * 24 + i, r * 24 + (i + 1) % 24, (r + 1) * 24 + (i + 1) % 24, (r + 1) * 24 + i] for r in range(nr - 1) for i in range(24)]
    if kind == 'wound':
        # a raised, scarred lip round a socket sunk into the bone; the glow sits at its bottom
        rings = [(1.25, 0.0002, '#5e3020'), (1.1, 0.0014, '#3a0c08'), (0.97, 0.0016, '#521008'), (0.9, 0.0002, '#7a1a0c')]
        V = np.concatenate([outline(k, z) for k, z, _ in rings])
        C = np.concatenate([np.tile(hexrgb(col), (24, 1)) for _, _, col in rings])
        acc.add(V, orient(V, ring_faces(len(rings)), inside), 'skin', hw, C)
        on = proj or (lambda q, z: q + n * z)
        falloff = hexrgb(ember) / np.maximum(hexrgb(glow), 1e-3)
        core = [(0.9, 0.0003, falloff), (0.62, 0.0005, mix(falloff, WHITE, 0.55)), (0.3, 0.0006, WHITE)]
        V = np.concatenate([outline(k, z, on) for k, z, _ in core] + [on(c, 0.0006)[None]])
        C = np.concatenate([np.tile(np.clip(col, 0, 1), (24, 1)) for _, _, col in core] + [WHITE[None]])
        F = ring_faces(len(core)) + [[48 + i, 48 + (i + 1) % 24, 72] for i in range(24)]
        acc.add(V, orient(V, F, inside), 'glow', hw, C)
    else:  # jewel: a faceted gem set flush, its crown raised a few millimetres
        body_c = np.clip(hexrgb(gem) / np.maximum(hexrgb(glow), 1e-3), 0, 1)
        rim = outline(1.0, 0.0004)
        mid = outline(0.62, 0.0042)
        top = surf_at(surf, c)[0] + n * 0.0062
        V = np.concatenate([rim, mid, top[None]])
        F = [[i, (i + 1) % 24, 24 + (i + 1) % 24, 24 + i] for i in range(24)] + [[24 + i, 24 + (i + 1) % 24, 48] for i in range(24)]
        C = np.concatenate([np.tile(body_c * 0.8, (24, 1)), np.tile(mix(body_c, WHITE, 0.5), (24, 1)), WHITE[None]])
        acc.add(V, orient(V, F, inside), 'glow', hw, C)
        setting = outline(1.14, 0.0003)
        V3 = np.concatenate([setting, rim])
        F3 = [[i, (i + 1) % 24, 24 + (i + 1) % 24, 24 + i][::-1] for i in range(24)]
        acc.add(V3, orient(V3, F3, inside), 'gold', hw, WHITE)
    return c, n, u, v


def socket(body, vskin, fc, fn, w, h, depth):
    """Sink the skin inside the diamond (a socket ~depth deep) and return a projector onto the new surface."""
    u, v = tangent_frame(fn, body.hx)
    d = vskin - fc
    s = np.abs(d @ u) / (w / 2) + np.abs(d @ v) / (h / 2)
    near = np.abs(d @ fn) < 0.015
    dep = depth * smoothstep(0.98, 0.5, s) * near
    return vskin - fn * dep[:, None], s


def halo_paint(body, idx, col, center, radius, color, k=0.6):
    """Tint skin colours around a point (the jewel's light, the wound's ember glow)."""
    d = np.linalg.norm(body.v[idx] - center, axis=1)
    t = np.exp(-(d / radius) ** 2) * k * body.W[idx, body.gi['head']]
    return mix(col, hexrgb(color), np.clip(t, 0, 1))


# ---------------------------------------------------------------- hair: jata and topknots

def crown_point(body, surf):
    c = Wd.skull(body)
    h = surf.ray(c + body.hy * 0.3, -body.hy, 0.5)
    return h[0] if h else c + body.hy * 0.08


def rope(acc, surf, pts, radius, color, weights_fn, segs=8, twist=9.0, groove=0.3, tip=0.75, slot='hair', gray=0.0, seed=0):
    """A matted rope lock: twisted grooves, lumpy radius, blunt end."""
    pts = np.asarray(pts, float)
    n = len(pts)
    t = np.linspace(0, 1, n)
    rs = np.random.default_rng(seed + 101)
    lump = 1 + 0.12 * np.sin(t * 17 + seed) + 0.06 * rs.standard_normal(n)
    r = radius * (1 - (1 - tip) * t ** 2.2) * lump
    V, F = tube_mesh(pts, r, segs=segs, flat=0.85)
    m = len(V) - 1
    base = hexrgb(color) * (0.85 + 0.3 * rs.random())
    tw = twist * (0.8 + 0.4 * ((seed * 7919) % 10) / 10)
    C = np.zeros((len(V), 3))
    for vi in range(m):
        i, s = divmod(vi, segs)
        ph = s / segs * 2 * math.pi + t[i] * tw * 2 * math.pi
        g = math.sin(ph)
        V[vi] = pts[i] + (V[vi] - pts[i]) * (1 - groove * 0.5 * (1 - g))
        cc = base * (0.55 + 0.5 * (0.5 + 0.5 * g) ** 1.5)
        if gray and (s + seed) % segs == 0 and math.sin(t[i] * 6 + seed) > 0.3 - gray:
            cc = mix(cc, hexrgb('#8E877E'), 0.6)
        C[vi] = cc
    C[m] = base * 0.7
    W = np.array([weights_fn(V[vi], t[min(vi // segs, n - 1)]) for vi in range(len(V))])
    acc.add(V, F, slot, W, np.clip(C, 0, 1))


def scalp_root(body, surf, c, theta, phi, inset=0.0):
    """Point on the head where a ray from the skull centre at azimuth theta (0 = front, +90 = left)
    and elevation phi (degrees) leaves the skin."""
    t, f = math.radians(theta), math.radians(phi)
    d = unit((body.hx * math.sin(t) + body.hz * math.cos(t)) * math.cos(f) + body.hy * math.sin(f))
    h = surf.ray(c + d * 0.2, -d, 0.25)
    if h is None:
        loc, n, i, dd = surf.nearest(c + d * 0.09)
        return loc, n
    return h[0] - d * inset, h[1]


def jata(acc, body, surf, color='#2B2522', gray=0.35, knot=0.11, thick=0.025, length=0.5, front_len=0.4, seed=4, skin=None,
         back=11, front=(4, 5)):
    """Matted rope locks: the upper half coiled into a knot on the crown, the rest hanging as a dense
    curtain round the back and sides of the head, covering the ears, falling past the shoulders."""
    rng = np.random.default_rng(seed)
    style = dict(volume=0.009, grooves=34, groove_depth=0.22, clumpy=0.6, back_volume=0.008, gray=gray * 0.4)
    Wd.hair_cap(acc, body, surf, style, color, edge=skin)
    c = Wd.skull(body)
    hw = onehot('head')
    # the crown knot: stacked coils of rope with one loose end flopped to the side
    top = crown_point(body, surf)
    k0 = top - body.hy * 0.012 - body.hz * 0.018
    R = knot / 2
    coil = []
    for i in range(80):
        t = i / 79
        a = t * 2 * math.pi * 3.3
        r = R * (0.9 - 0.45 * t)
        coil.append(k0 + body.hx * math.cos(a) * r + body.hz * math.sin(a) * r * 0.9 + body.hy * (0.012 + t * knot * 0.55))
    rope(acc, surf, coil, thick * 0.95, color, lambda p, t: hw, segs=8, twist=14, tip=0.8, seed=1)
    end = [k0 + body.hy * (knot * 0.55) + body.hx * 0.01, k0 + body.hy * (knot * 0.68) + body.hx * 0.035 + body.hz * 0.005,
           k0 + body.hy * (knot * 0.62) + body.hx * 0.062 + body.hz * 0.01, k0 + body.hy * (knot * 0.45) + body.hx * 0.075 + body.hz * 0.012]
    rope(acc, surf, end, thick * 0.85, color, lambda p, t: hw, segs=7, twist=3, tip=0.7, seed=2)

    def wfn(sway):
        def f(p, t):
            k = smoothstep(0.1, 0.45, t)
            w = hw * (1 - k) + surf.weights_at(p) * k
            if sway:
                ks = smoothstep(0.35, 1.0, t) * sway
                w = w * (1 - ks) + (onehot('hairA') * 0.35 + onehot('hairB') * 0.65) * ks
            return w
        return f

    def lock(theta, phi, ln, rad, out, k, fwd=0.0, sway=0.35):
        root, nn = scalp_root(body, surf, c, theta, phi)
        sd = math.sin(math.radians(theta))
        dirn = unit(-body.hy + body.hx * sd * out + body.hz * fwd + nn * 0.15)
        pts = comb_lock(surf, root - body.hy * 0.004, nn, dirn, ln, 13, rad * 1.05, gravity=0.75, stiff=0.72, seed=k + seed * 13)
        rope(acc, surf, pts, rad, color, wfn(sway), gray=gray, seed=k + 5)
    k = 0
    # the back curtain: two staggered rows from ear to ear round the back of the head
    for row, (phi, n) in enumerate(((-6, back), (-24, back - 1))):
        for i in range(n):
            u = (i + 0.5 * row) / (back - 1)
            theta = 102 + 156 * u            # 102..258 degrees, through 180 (the back)
            ln = length * (0.92 + 0.14 * rng.random()) * (1.0 if row else 0.96)
            lock(theta, phi, ln, thick * (0.46 + 0.08 * rng.random()), 0.22, k); k += 1
    # face-framing locks over the temples and ears, falling in front of the shoulders onto the chest
    for S, sg, cnt in (('L', 1, front[0]), ('R', -1, front[1])):
        for i in range(cnt):
            theta = sg * (64 + 34 * i / max(cnt - 1, 1))
            phi = 2 - 10 * (i % 2)
            fwd = 0.35 if i < cnt - 1 else 0.1
            lock(theta, phi, front_len * (0.9 + 0.2 * rng.random()), thick * (0.44 + 0.08 * rng.random()), 0.3, k, fwd=fwd, sway=0); k += 1


def topknot(acc, body, surf, color='#1E1A18', height=0.09, radius=0.036, band_color='#D1A447', band_h=0.04, cap=None, thread=None, skin=None,
            coil=0, cords=None, taper=0.0, sink=0.0):
    """All hair combed up into a knot on the crown (gold band for the prince, a cotton thread for the boy).
    coil > 0: the knot is hair wound round itself (that many turns show as bands); cords: [(t, width)] thin
    cords (in `thread`'s colour) tied round the knot at fractions t of its height."""
    style = dict(volume=0.006, grooves=40, groove_depth=0.22, back_volume=0.003)
    if cap:
        style.update(cap)
    Wd.hair_cap(acc, body, surf, style, style.get('color', color), edge=skin)
    hw = onehot('head')
    top = crown_point(body, surf)
    base = top - body.hy * (0.012 + sink) - body.hz * 0.005
    prof = [(0.0, 0.92), (0.15, 1.0), (0.45, 1.02), (0.7, 0.96), (0.86, 0.8), (0.95, 0.55), (1.0, 0.18)]
    if coil:   # enough rings to show the turns
        ts = np.linspace(0, 1, 25) ** 0.85
        prof = [(t, float(np.interp(t, [p[0] for p in prof], [p[1] for p in prof]))) for t in ts]
    prof = [(t, r * (1 - taper * t)) for t, r in prof]
    pts = np.array([base + body.hy * (band_h * 0.6 + height * t) for t, _ in prof])
    rr = np.array([radius * r for _, r in prof])
    V, F = tube_mesh(pts, rr, segs=14, flat=0.92)
    cc = hexrgb(color)
    if coil:
        C = []
        for vi in range(len(V)):
            ring_i = min(vi // 14, len(prof) - 1)
            a = (vi % 14) / 14
            w = math.sin(2 * math.pi * (coil * prof[ring_i][0] + a * 0.5))
            C.append(cc * (0.84 + 0.16 * w + 0.05 * math.sin(a * 2 * math.pi * 9)))
        C = np.array(C)
    else:
        C = np.array([cc * (0.82 + 0.18 * math.sin((vi % 14) / 14 * 2 * math.pi * 5)) for vi in range(len(V))])
    acc.add(V, F, 'hair', hw, np.clip(C, 0, 1))
    for t, w in (cords or []):
        r = float(np.interp(t, [p[0] for p in prof], rr)) * 1.06
        y0 = band_h * 0.6 + height * t
        bp = np.array([base + body.hy * (y0 + d) for d in (-w / 2, 0.0, w / 2)])
        V, F = tube_mesh(bp, np.array([0.985, 1.03, 0.985]) * r, segs=14, flat=0.92, cap_end=False)
        acc.add(V, F, 'white', hw, hexrgb(thread or '#B8782A'))
    if band_color:
        bp = np.array([base + body.hy * (band_h * k) for k in (0.0, 0.5, 1.0)])
        V, F = tube_mesh(bp, np.array([1.06, 1.1, 1.06]) * radius, segs=14, flat=0.92, cap_end=False)
        acc.add(V, F, 'gold', hw, WHITE)
    if thread and not cords:
        bp = np.array([base + body.hy * (band_h * 0.6 + height * k) for k in (0.12, 0.3)])
        V, F = tube_mesh(bp, np.array([1.08, 1.08]) * radius, segs=12, flat=0.92, cap_end=False)
        acc.add(V, F, 'white', hw, hexrgb(thread))


def tripundra(acc, body, surf, ash='#ECE7DC', dot='#B3201B', half=0.036, y0=0.034, step=0.0095, h=0.0044, lift=0.0009, dot_r=0.0036):
    """Three level lines of sacred ash across the forehead and a red kumkum dot on the middle one: thin strips
    laid on the skin, crisper than paint in the skin's vertex colours."""
    hw = onehot('head')

    def on_skin(x, y, up=0.0):
        q = body.eyes + body.hx * x + body.hy * y + body.hz * 0.15
        hit = surf.ray(q, -body.hz, 0.3)
        if hit is None:
            return None
        loc, nn = hit[0], surf.nearest(hit[0])[1]
        return loc + nn * (lift + up)
    for k in range(3):
        yy = y0 + k * step
        hw_ = half * (1 - 0.06 * k)
        n = 16
        V = []
        for i in range(n):
            x = -hw_ + 2 * hw_ * i / (n - 1)
            th = h * (1 - 0.6 * (abs(x) / hw_) ** 8)       # rounded ends
            V += [on_skin(x, yy - th / 2), on_skin(x, yy + th / 2)]
        if any(v is None for v in V):
            continue
        F = [[2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1] for i in range(n - 1)]
        C = np.array([hexrgb(ash) * (0.93 + 0.07 * math.sin(i * 1.7 + k)) for i in range(len(V))])
        acc.add(np.array(V), F, 'white', hw, C)
    c = on_skin(0.0, y0 + step, 0.0005)
    if c is not None:   # the dot: a disc on top of the middle line
        nn = surf.nearest(c)[1]
        u = unit(np.cross(nn, body.hy)); v = np.cross(u, nn)
        V = [c + nn * 0.0004] + [c + (u * math.cos(a) + v * math.sin(a)) * dot_r for a in np.linspace(0, 2 * math.pi, 13)[:-1]]
        F = [[0, 1 + j, 1 + (j + 1) % 12] for j in range(12)]
        if np.dot(np.cross(V[1] - V[0], V[2] - V[0]), nn) < 0:
            F = [f[::-1] for f in F]
        acc.add(np.array(V), F, 'white', hw, hexrgb(dot))


def bindi(acc, body, surf, color='#B3201B', y=0.019, r=0.0042, lift=0.0009):
    """A round kumkum dot between the brows: a disc laid on the skin, crisper than paint."""
    hit = surf.ray(body.eyes + body.hy * y + body.hz * 0.15, -body.hz, 0.3)
    if hit is None:
        return
    nn = surf.nearest(hit[0])[1]
    c = hit[0] + nn * lift
    u = unit(np.cross(nn, body.hy)); v = np.cross(u, nn)
    V = [c + nn * 0.0004] + [c + (u * math.cos(a) + v * math.sin(a)) * r for a in np.linspace(0, 2 * math.pi, 15)[:-1]]
    F = [[0, 1 + j, 1 + (j + 1) % 14] for j in range(14)]
    if np.dot(np.cross(V[1] - V[0], V[2] - V[0]), nn) < 0:
        F = [f[::-1] for f in F]
    acc.add(np.array(V), F, 'white', onehot('head'), hexrgb(color))


# ---------------------------------------------------------------- the mantle (sheet 01, item 4)

def mantle(acc, body, surf, color='#3A3836', side=1, gap=0.012, front_y=0.97, back_y=0.53, sleeve_y=1.2, rag=0.05, cols=44, rows=16,
           border=None, border_w=0.03, drape=True, drop=0.17, back_line=None, torso=False):
    """One long cloth laid over one shoulder: the short end down the chest, the long end
    across the back to under the other arm, falling to the knees, ragged hem (or a clean one with a
    woven border along it)."""
    h = body.heads
    neck = h['neck']; chest = h['chest']; arm_o = h['arm' + ('L' if side > 0 else 'R')]; arm_x = h['arm' + ('R' if side > 0 else 'L')]
    s = side
    # top edge control points (front of the left shoulder -> over it -> across the back -> under the right arm)
    ctrl = [neck + np.array([0.02 * s, -0.11, 0.11]), neck + np.array([0.05 * s, -0.07, 0.09]), neck + np.array([0.08 * s, -0.025, 0.04]),
            neck + np.array([0.12 * s, -0.035, -0.01]), arm_o + np.array([-0.02 * s, 0.035, -0.04]),
            chest + np.array([0.06 * s, 0.07, -0.13]), chest + np.array([-0.05 * s, -0.01, -0.13]),
            arm_x + np.array([0.035 * s, -0.12, -0.07]), arm_x + np.array([0.05 * s, -0.16, 0.0])]
    if back_line == 'neck':   # the long end leaves from the base of the neck, covering the whole shoulder blade
        ctrl[5] = neck + np.array([0.035 * s, -0.035, -0.085])
        ctrl[6] = chest + np.array([-0.06 * s, 0.0, -0.13])
        if torso:   # out over the point of the shoulder first, so the cloth also covers the flank under the arm
            ctrl = ctrl[:3] + [neck + np.array([0.13 * s, -0.03, 0.02]), arm_o + np.array([0.0, 0.045, -0.01]),
                               arm_o + np.array([-0.035 * s, 0.035, -0.065])] + ctrl[5:]
    top, tn = Wd.drape_path(surf, ctrl, gap, n=cols)
    cum = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(top, axis=0), axis=1))])
    sv = cum / cum[-1]
    rng = np.random.default_rng(11)
    grid = np.zeros((rows, cols, 3))
    hem_y = np.zeros(cols)
    kinds = []
    for i in range(cols):
        p = top[i]
        # where this column hangs: front panel, over the arm (sleeve) or down the back
        front = p[2] > chest[2] + 0.02 and sv[i] < 0.2
        over_arm = abs(p[0]) > abs(arm_o[0]) - (0.06 if torso else 0.03) and p[0] * s > 0 and not front
        kinds.append((front, over_arm))
        hy_ = front_y if front else (sleeve_y if over_arm else back_y)
        tooth = rag * (0.5 + 0.5 * math.sin(i * 2.9) * math.cos(i * 1.3)) + rag * 0.4 * rng.random()
        hem_y[i] = hy_ + tooth
    flank = [torso and k[1] for k in kinds]
    # torso: what lies over the arm falls on down the flank, under the arm
    if any(flank):
        i0 = flank.index(True); i1 = len(flank) - 1 - flank[::-1].index(True)
        for i in range(i0, i1 + 1):
            f = (i - i0 + 1) / (i1 - i0 + 2)
            hem_y[i] = front_y + (back_y - front_y) * f
    if not rag:   # a clean hem runs on from one height to the next instead of stepping
        for _ in range(3):
            hem_y[1:-1] = (hem_y[:-2] + 2 * hem_y[1:-1] + hem_y[2:]) / 4
    for i in range(cols):
        p = top[i]
        front, over_arm = kinds[i]
        hy_ = hem_y[i]
        out = unit(tn[i] + (np.array([0, 0, 1.0]) if front else np.array([0, 0, -1.0]) if not over_arm else np.array([s, 0, 0])) * 0.4)
        pts = [p]
        d = unit(np.array([0, -1.0, 0]) + out * 0.35) if not flank[i] else np.array([0, -1.0, 0])
        q = p.copy()
        if flank[i]:   # in through the shoulder (hidden under the sleeve) to the flank just below the armpit
            a, _ = surf.project_trunk(np.array([p[0], arm_o[1] - 0.1, p[2]]), gap, hug=0.012)
            pts += [p + (a - p) * t for t in np.linspace(0, 1, 7)[1:]]
            q = a.copy()
        steps = 60
        L = max(p[1] - hy_, 0.05)
        for k in range(steps * (3 if flank[i] else 1)):
            q = q + d * (L * 1.25 / steps)
            q, nn = surf.project_trunk(q, gap, hug=0.012) if flank[i] else surf.project(q, gap)
            d = unit(d * 0.6 + np.array([0, -1.0, 0]) * 0.4)
            pts.append(q.copy())
            if q[1] <= hy_:
                break
        pts = np.array(pts)
        arc = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))])
        if border:   # the border's top edge gets a row of its own: a crisp line
            bw = min(border_w, arc[-1] * 0.5)
            ts = np.concatenate([np.linspace(0, max(arc[-1] - bw - 0.003, 0), rows - 2), [arc[-1] - bw, arc[-1]]])
        else:
            ts = np.linspace(0, arc[-1], rows)
        col = np.stack([np.interp(ts, arc, pts[:, k]) for k in range(3)], 1)
        grid[:, i] = col
    # folds: the free-hanging cloth ripples more the lower it hangs
    for i in range(cols):
        for r in range(rows):
            t = r / (rows - 1)
            q = grid[r, i]
            loc, nn, ti, d = surf.nearest_trunk(q) if torso else surf.nearest(q)
            amp = 0.004 + 0.016 * t
            grid[r, i] = q + nn * amp * (0.5 + 0.5 * math.sin(sv[i] * 2 * math.pi * 9 + t * 1.5))
    V = grid.reshape(-1, 3)
    F = grid_faces(rows, cols)
    hip = h['hips'][1]
    W = []
    if torso:   # the panels hang from the shoulder and chest, not the arm: a raised arm must not drag them or push skin through
        from items2 import torso_weights
        Wd.trunk_under(acc, body, V, F)
    for vi, p in enumerate(V):
        r, i = divmod(vi, cols)
        w = torso_weights(surf.trunk_weights_at(p)) if torso else surf.weights_at(p)
        if p[2] < h['hips'][2] - 0.02 and not (sv[i] < 0.2):
            k = smoothstep(hip + 0.15, hip - 0.25, p[1])
            t2 = smoothstep(hip, back_y, p[1])
            w = w * (1 - k) + (onehot('capeA') * (1 - t2) + onehot('capeB') * t2) * k
        W.append(w)
    base = hexrgb(color)
    bc = hexrgb(border) if border else base
    C = np.array([(bc if border and vi // cols >= rows - 2 else base) * (1.0 + 0.16 * math.sin(sv[vi % cols] * 2 * math.pi * 9 + (vi // cols) / rows * 1.5))
                  for vi in range(len(V))])
    acc.add(V, F, 'cloth', np.array(W), np.clip(C, 0, 1))
    if drape:
        shoulder_drape(acc, body, surf, color, side, rag=rag, drop=drop, border=border, border_w=border_w * 0.8)


def shoulder_drape(acc, body, surf, color, side=1, drop=0.17, rag=0.05, border=None, border_w=0.025):
    """Where the mantle lies over the shoulder: the cloth covers the shoulder top and falls loose
    over the upper arm like a short, ragged sleeve (or a clean, level one with a border)."""
    S = 'L' if side > 0 else 'R'
    h = body.heads
    sh = h['arm' + S]
    V = body.v
    x, y, z = V[:, 0] * side, V[:, 1], V[:, 2]
    g = body.gi
    low = body.W[:, g['fore' + S]] + body.W[:, g['hand' + S]]
    on_arm = x > abs(sh[0]) - 0.035
    ang = np.arctan2(z - sh[2], x - abs(sh[0]) + 0.02)
    hem = np.where(on_arm, sh[1] - drop + rag * 0.5 * np.sin(ang * 5 + 1.3), sh[1] - 0.07)
    clean = not rag
    if clean:   # select past the hem; layer() cuts it level
        hem = np.where(on_arm, sh[1] - drop - 0.04, hem)
    m = (x > 0.075) & (y > hem) & (low < 0.2) & ((y < h['neck'][1] - 0.025) | (x > 0.1))
    q = surf.quads
    sel = m[q].all(1)
    base = hexrgb(color)

    def thick(P, N):
        xx, yy, zz = P[:, 0] * side, P[:, 1], P[:, 2]
        aa = np.arctan2(zz - sh[2], xx - abs(sh[0]) + 0.02)
        arm = smoothstep(abs(sh[0]) - 0.05, abs(sh[0]) - 0.0, xx)
        flare = smoothstep(sh[1] + 0.02, sh[1] - drop, yy) * arm
        return 0.009 + 0.02 * flare + 0.006 * flare * np.sin(aa * 7)

    yh = sh[1] - drop
    bc = hexrgb(border) if border else base

    def col(P):
        yy = P[:, 1]
        aa = np.arctan2(P[:, 2] - sh[2], P[:, 0] * side - abs(sh[0]) + 0.02)
        k = 1.0 + 0.14 * np.sin(aa * 7)
        c = np.tile(base, (len(P), 1))
        if border:
            c = mix(c, bc, smoothstep(yh + border_w + 0.003, yh + border_w, yy) * (P[:, 0] * side > abs(sh[0]) - 0.035))
        return np.clip(c * k[:, None], 0, 1)
    layer(acc, surf, sel, 1, thick, col, 'cloth', slices=[yh + border_w, yh + border_w + 0.003] if (clean and border) else (),
          cut_below=yh if clean else None, smooth_edges=6 if clean else 0)


# ---------------------------------------------------------------- rope belt, wraps

def rope_belt(acc, body, surf, color='#6B5A45', dy=0.0, gap=0.03, knot_x=-0.05, ends_to=0.74):
    lv = O.levels(body)
    y = lv['waist'] + dy
    pts, nrm = ring(surf, np.array([0, y, body.heads['hips'][2]]), [0, 1, 0], gap, n=48, reach=0.45)
    up = np.array([0, 1.0, 0])
    base = hexrgb(color)
    for k in range(2):
        hel = []
        for i in range(len(pts) + 1):
            j = i % len(pts)
            ph = i / len(pts) * 2 * math.pi * 26 + k * math.pi
            hel.append(pts[j] + (unit(nrm[j]) * math.cos(ph) + up * math.sin(ph)) * 0.0065)
        V, F = tube_mesh(np.array(hel), 0.0085, segs=6, cap_end=False)
        W = np.array([surf.weights_at(v) for v in V])
        acc.add(V, F, 'wood', W, base * (0.95 - 0.1 * k))
    # square knot right of the navel and two frayed ends
    j = np.argmin(np.abs(pts[:, 0] - knot_x) + (pts[:, 2] < 0) * 9)
    kc = pts[j] + unit(nrm[j]) * 0.008
    V, F = tube_mesh(np.array([kc - up * 0.012 + np.array([0.012, 0, 0]), kc, kc + up * 0.008 - np.array([0.012, 0, 0])]),
                     np.array([0.011, 0.014, 0.011]), segs=7, flat=0.7, normal_hint=np.array([0, 0, 1.0]))
    acc.add(V, F, 'wood', surf.weights_at(kc), base * 0.9)
    for s in (-1, 1):
        e = [kc + np.array([0.006 * s, -0.01, 0.006])]
        for k in range(1, 9):
            t = k / 8
            q = kc + np.array([0.006 * s + 0.01 * s * t, -(kc[1] - ends_to) * t, 0.02 * math.sin(t * 3)])
            q, nn = surf.project(q, 0.03)
            e.append(q)
        e = np.array(e)
        rad = np.concatenate([np.full(8, 0.0055), [0.0085]])
        V, F = tube_mesh(e, rad, segs=5)
        W = np.array([surf.weights_at(v) * 0.5 + onehot('hips') * 0.5 for v in V])
        acc.add(V, F, 'wood', W, base * 0.88)


def limb_wraps(acc, body, surf, a, b, t0, t1, color='#56524D', thick=0.0035, turns=7, slot='cloth2'):
    """Cloth strips spiral-wound round a limb between fractions t0..t1 of the bone a->b."""
    A, Bp = body.heads[a], body.heads[b]
    ax = Bp - A
    L = np.linalg.norm(ax); ax = ax / L
    q = surf.quads
    V = body.v
    t = ((V - A) @ ax) / L
    rad = np.linalg.norm((V - A) - np.outer((V - A) @ ax, ax), axis=1)
    on = (body.W[:, body.gi[a]] + body.W[:, body.gi[b]] * (1 if t1 > 0.98 else 0)) > 0.25
    m = on & (t > t0) & (t < t1) & (rad < 0.09)
    sel = m[q].all(1)
    u0 = unit(np.cross(ax, [0, 0, 1.0]) if abs(ax[2]) < 0.9 else np.cross(ax, [1.0, 0, 0]))
    w0 = np.cross(ax, u0)
    base = hexrgb(color)

    def phase(P):
        d = P - A
        tt = (d @ ax) / L
        ang = np.arctan2(d @ w0, d @ u0)
        return ang + tt * turns * 2 * math.pi * L / 0.25, tt

    def thick_fn(P, N):
        ph, tt = phase(P)
        ridge = np.abs(np.sin(ph / 2)) ** 0.6
        return thick * (0.35 + 0.65 * ridge) + 0.0012

    def col(P):
        ph, tt = phase(P)
        ridge = np.abs(np.sin(ph / 2))
        seam = np.exp(-(ridge / 0.32) ** 2)          # the dark line where one turn overlaps the next
        c = np.tile(base, (len(P), 1)) * (0.8 + 0.25 * ridge)[:, None]
        return np.clip(mix(c, c * 0.35, seam), 0, 1)
    layer(acc, surf, sel, 2, thick_fn, col, slot)


# ---------------------------------------------------------------- armour and jewellery (sheet 02)

def kavacha(acc, body, surf, metal='#7E5A2E', trim='#D1A447', bands=3, plate_slot='metal', trim_k=None):
    """Bronze cuirass: sculpted chest plate over three overlapping belly bands, gold trim on every edge
    (plate_slot 'gold' for a gold cuirass; trim_k scales the trim's colour against the slot's)."""
    tc = WHITE if trim_k is None else np.clip(np.asarray(trim_k, float), 0, 1)
    h = body.heads
    V = body.v
    q = surf.quads
    g = body.gi
    torso = body.W[:, g['chest']] + body.W[:, g['spine']] + body.W[:, g['hips']] * 0.6 + body.W[:, g['neck']] * 0.3
    arms = sum(body.W[:, g[n]] for n in ('armL', 'armR', 'foreL', 'foreR', 'handL', 'handR'))
    lv = O.levels(body)
    bottom = lv['waist'] + 0.012          # tucked under the sash
    neck_y = h['neck'][1]
    x, y, z = V[:, 0], V[:, 1], V[:, 2]
    front = z > h['chest'][2] - 0.02
    # neckline: a U in front, higher at the back; armholes: clear of the deltoids
    nl = np.where(front, neck_y - 0.06 - 0.04 * np.exp(-(x / 0.05) ** 2), neck_y - 0.035)
    shx, shy = abs(h['armL'][0]), h['armL'][1]
    ax_ = np.abs(x)
    armhole = ((ax_ - (shx + 0.01)) / 0.075) ** 2 + ((y - (shy - 0.075)) / 0.135) ** 2 < 1   # an oval round the arm root
    m = (torso > 0.4) & (arms < 0.5) & (y > bottom) & (y < nl) & ~armhole & (ax_ < shx - 0.012)
    sel = m[q].all(1)
    chest_bot = h['chest'][1] + 0.03 * body.height / 1.8     # the chest plate ends under the pectorals
    band_h = (chest_bot - bottom) / bands

    def thick_fn(P, N):
        yy = P[:, 1]
        t = np.full(len(P), 0.009)
        lower = yy < chest_bot
        k = np.clip((chest_bot - yy) / band_h, 0, bands - 1e-6)
        frac = k - np.floor(k)
        t = np.where(lower, 0.0075 - 0.0035 * frac + 0.0008 * np.floor(k), t)
        return t

    def col(P):
        yy = P[:, 1]
        c = np.tile(WHITE, (len(P), 1))
        lower = yy < chest_bot
        k = np.clip((chest_bot - yy) / band_h, 0, bands - 1e-6)
        frac = k - np.floor(k)
        c = c * np.where(lower, 0.8 + 0.2 * (1 - frac), 1.0)[:, None]
        return c
    out, F, P, N = layer(acc, surf, sel, 2, thick_fn, col, plate_slot, smooth_edges=10)
    # gold trim: along the plate edges (neckline, armholes, bottom) and between the bands
    loops = Wd.boundary_loops(F)
    tw = []
    for loop in loops:
        if len(loop) < 8:
            continue
        pts = out[loop]
        nrm = np.array([surf.nearest(p)[1] for p in pts])
        band(acc, surf, pts + nrm * 0.001, nrm, 0.014, 0.004, 'gold', tc, closed=True, up=None)
    for k in range(bands + 1):
        yy = chest_bot - band_h * k
        if k == bands:
            continue
        c0 = np.array([0, yy, h['spine'][2]])
        pts, nrm = ring(surf, c0, [0, 1, 0], 0.0105 + 0.001 * k, n=40, reach=0.45)
        band(acc, surf, pts, nrm, 0.009 if k else 0.012, 0.003, 'gold', tc, up=[0, 1, 0])
    # lotus medallion on the sternum
    c, n = face_point_body(surf, np.array([0, h['chest'][1] + 0.1, 0.3]), np.array([0, 0, -1.0]))
    lotus(acc, surf, c + n * 0.011, n, 0.028)


def face_point_body(surf, o, d):
    hit = surf.ray(o, d, 1.0)
    return (hit[0], hit[1]) if hit else (o, -d)


def lotus(acc, surf, c, n, r, petals=8):
    u, v = tangent_frame(n, np.array([1.0, 0, 0]))
    W = surf.weights_at(c)
    V = [c + n * 0.004]
    F = []
    for k in range(petals * 4):
        a = 2 * math.pi * k / (petals * 4)
        rr = r * (0.55 + 0.45 * abs(math.cos(a * petals / 2)))
        V.append(c + (u * math.cos(a) + v * math.sin(a)) * rr)
    for k in range(petals * 4):
        F.append([0, 1 + k, 1 + (k + 1) % (petals * 4)])
    acc.add(np.array(V), F, 'gold', W, WHITE)
    V2 = [c + n * 0.0065] + [c + n * 0.004 + (u * math.cos(2 * math.pi * k / 12) + v * math.sin(2 * math.pi * k / 12)) * r * 0.32 for k in range(12)]
    acc.add(np.array(V2), [[0, 1 + k, 1 + (k + 1) % 12] for k in range(12)], 'accent', W, hexrgb('#b02018'))


def collar(acc, body, surf, color=WHITE, drop=0.075, width=0.028, stone='#b02018', gap=0.012, pendant=True, back=True):
    """Broad gold collar (hara) lying on the neckline, with a drop pendant (pendant=False: a plain strand).
    back=False: only the front of it, its ends lost under long hair at the sides of the neck."""
    h = body.heads
    base = h['neck'] + np.array([0, -0.045, 0.0])
    ctrl = []
    span = 1.0 if back else 0.62
    for k in range(33):
        a = 2 * math.pi * k / 32 if back else math.pi * span * (k / 16 - 1)
        ctrl.append(base + np.array([math.sin(a) * 0.08, -drop * max(0.0, math.cos(a)) ** 1.6, math.cos(a) * 0.075 - 0.005]))
    pts, nrm = Wd.drape_path(surf, ctrl, gap, n=64)
    if back:
        pts = pts[:-1]; nrm = nrm[:-1]
    n = len(pts)
    V, F = [], []
    for i in range(n):
        t = unit(pts[(i + 1) % n] - pts[i - 1])
        nn = unit(nrm[i])
        b = unit(np.cross(nn, t))
        if b[1] < 0:
            b = -b
        V += [pts[i] + b * width * 0.5, pts[i] + nn * 0.004, pts[i] - b * width * 0.5]
    for i in range(n if back else n - 1):
        a, c = i * 3, ((i + 1) % n) * 3
        F += [[a, a + 1, c + 1, c], [a + 1, a + 2, c + 2, c + 1]]
    V = np.array(V)
    acc.add(V, F, 'gold', np.array([surf.weights_at(v) for v in V]), WHITE)
    if not pendant:
        return
    j = np.argmin(pts[:, 1])
    p = pts[j] + unit(nrm[j]) * 0.004
    nn = unit(nrm[j])
    u, v = tangent_frame(nn, np.array([1.0, 0, 0]))
    drop_pts = [p + v * (-0.01 * k) for k in range(4)]
    V2, F2 = tube_mesh(np.array(drop_pts), np.array([0.006, 0.011, 0.012, 0.004]), segs=8, flat=0.45, normal_hint=nn)
    acc.add(V2, F2, 'gold', surf.weights_at(p), WHITE)
    gem_c = p + v * (-0.018) + nn * 0.0055
    Vg = [gem_c + nn * 0.003] + [gem_c + (u * math.cos(2 * math.pi * k / 8) + v * math.sin(2 * math.pi * k / 8)) * 0.0075 for k in range(8)]
    acc.add(np.array(Vg), [[0, 1 + k, 1 + (k + 1) % 8] for k in range(8)], 'accent', surf.weights_at(p), hexrgb(stone))


def keyura(acc, body, surf, t=0.33, width=0.026, gap=0.004):
    """Gold armlet high on the upper arm, with a leaf-shaped peak on the outer side."""
    for S, s in (('L', 1), ('R', -1)):
        a, b = body.heads['arm' + S], body.heads['fore' + S]
        c = a + (b - a) * t
        ax = unit(b - a)
        pts, nrm = ring(surf, c, ax, gap, n=28, reach=0.12)
        band(acc, surf, pts, nrm, width, 0.005, 'gold', WHITE, up=ax)
        j = np.argmax(pts[:, 0] * s)
        p = pts[j] + unit(nrm[j]) * 0.006
        nn = unit(nrm[j])
        up = -ax
        V = [p - up * 0.012, p + up * 0.045 + nn * 0.003] + [p + up * (0.016 * k / 2 + 0.002) + unit(np.cross(nn, up)) * 0.018 * (1 - k / 3) * sgn
                                                              for k in range(3) for sgn in (1, -1)]
        V = [p - up * 0.012, p + up * 0.048, p + up * 0.02 + unit(np.cross(nn, up)) * 0.019, p + up * 0.02 - unit(np.cross(nn, up)) * 0.019,
             p + up * 0.02 + nn * 0.006]
        F = [[0, 2, 4], [2, 1, 4], [1, 3, 4], [3, 0, 4]]
        acc.add(np.array(V), orient(V, F, p - nn * 0.03), 'gold', surf.weights_at(p), WHITE)


def bangles(acc, body, surf, count=2, color=None, alt=None):
    """Bangles on both wrists; alt: every other one in that colour (red glass between the gold)."""
    for S in 'LR':
        a, b = body.heads['fore' + S], body.heads['hand' + S]
        ax = unit(b - a)
        for k in range(count):
            c = b - ax * (0.025 + 0.012 * k)
            pts, nrm = ring(surf, c, ax, 0.006 + 0.002 * k, n=20, reach=0.1)
            V, F = tube_mesh(np.concatenate([pts, pts[:1]]), 0.0028, segs=5, cap_end=False)
            w = onehot('fore' + S) * 0.5 + onehot('hand' + S) * 0.5
            if alt and k % 2 == 0:
                acc.add(V, F, 'accent', w, hexrgb(alt))
            else:
                acc.add(V, F, 'gold', w, WHITE if color is None else hexrgb(color))


def ear_lobe(body, S):
    s = 1 if S == 'L' else -1
    L = body.local(body.v)
    m = (L[:, 0] * s > 0.06) & (L[:, 2] < -0.04) & (L[:, 2] > -0.12) & (L[:, 1] > -0.07) & (L[:, 1] < 0.03) & (body.W[:, body.gi['head']] > 0.9)
    idx = np.nonzero(m)[0]
    lowest = idx[np.argmin(body.v[idx, 1])]
    return body.v[lowest]


def kundala(acc, body, surf, d=0.05, r=0.0035):
    """Heavy gold hoops through the earlobes, hanging parallel to the side of the head."""
    for S, s in (('L', 1), ('R', -1)):
        lobe = ear_lobe(body, S) + body.hx * s * 0.003
        c = lobe - body.hy * (d / 2 - 0.004)
        fwd = unit(body.hz * math.cos(0.45) + body.hx * s * math.sin(0.45))
        pts = [c + body.hy * math.cos(a) * d / 2 + fwd * math.sin(a) * d / 2 for a in np.linspace(0, 2 * math.pi, 25)]
        V, F = tube_mesh(np.array(pts), r, segs=6, cap_end=False)
        acc.add(V, F, 'gold', onehot('head'), WHITE)


def silk_sash(acc, body, surf, color='#A8241C', side=1, dy=-0.005, wraps=2, ends_to=0.56, gap=0.016, knot=None, end_w=0.02):
    """Crimson silk wrapped twice round the waist over the armour hem, knotted at one hip, ends to the knee."""
    lv = O.levels(body)
    y = lv['waist'] + dy
    base = hexrgb(color)
    for k in range(wraps):
        pts, nrm = ring(surf, np.array([0, y + 0.012 - k * 0.026, body.heads['hips'][2]]), [0, 1, 0], gap + 0.003 * k, n=40, reach=0.45)
        band(acc, surf, pts, nrm, 0.034, 0.006, 'accent', base * (0.92 + 0.08 * k), up=[0, 1, 0])
    pts, nrm = ring(surf, np.array([0, y, body.heads['hips'][2]]), [0, 1, 0], gap + 0.008, n=40, reach=0.45)
    if knot is None:
        j = np.argmax(pts[:, 0] * side - np.abs(pts[:, 2] - body.heads['hips'][2] - 0.04) * 0.5)
    else:   # knot degrees round from the hip towards the front
        ka = math.radians(knot)
        j = np.argmax(pts[:, 0] * side * math.cos(ka) + (pts[:, 2] - body.heads['hips'][2]) * math.sin(ka))
    kc = pts[j] + unit(nrm[j]) * 0.01
    V, F = tube_mesh(np.array([kc + [0, 0.014, 0], kc, kc - [0, 0.016, 0]]), np.array([0.016, 0.022, 0.016]), segs=8, flat=0.7,
                     normal_hint=unit(nrm[j]))
    acc.add(V, F, 'accent', surf.weights_at(kc), base * 0.9)
    for e, off in ((0, -0.012), (1, 0.012)):
        ep = []
        for k in range(9):
            t = k / 8
            q = kc + np.array([0, -(kc[1] - ends_to - e * 0.03) * t, 0]) + unit(nrm[j]) * 0.004 + np.array([0, 0, off * (1 + t)])
            q, nn = surf.project(q, 0.02 + 0.045 * t)
            ep.append(q)
        V, F = tube_mesh(np.array(ep), np.linspace(end_w, end_w * 1.2, 9), segs=8, flat=0.12, normal_hint=unit(nrm[j]))
        W = np.array([surf.weights_at(v) for v in V])
        acc.add(V, F, 'accent', W, base * (0.85 + 0.1 * e))


def thread3(acc, body, surf, color='#EDE3B0', side=1):
    """Yajnopavita: three strands over the left shoulder, across the chest to the right hip, round the back."""
    h = body.heads
    lv = O.levels(body)
    S = 'L' if side > 0 else 'R'
    shx = abs(h['arm' + S][0])
    top = np.array([0.5 * shx * side, lv['shoulder'] + 0.035 * body.height / 1.8, h['chest'][2]])   # over the left shoulder
    low = np.array([-0.85 * shx * side, lv['waist'] - 0.01, h['hips'][2]])                         # to the right hip
    c = (top + low) / 2
    ax = unit(np.cross(top - low, [0, 0, 1.0]))
    if ax[1] < 0:
        ax = -ax
    for k in range(3):
        pts, nrm = ring(surf, c + np.array([0, 0.004 * (k - 1), 0]), ax, 0.0025 + 0.0012 * k, n=72, reach=0.5)
        pts = pts + ax * 0.0035 * (k - 1)
        pts = np.concatenate([pts, pts[:1]])
        V, F = tube_mesh(pts, 0.0013, segs=4, cap_end=False)
        W = np.array([surf.weights_at(v) for v in V])
        acc.add(V, F, 'white', W, hexrgb(color) * (0.92 + 0.04 * k))


# ---------------------------------------------------------------- weapons (props, built along +Z with the grip at the origin)

def blade(length, w0, w1, thick, notches=(), tip=0.09, steps=24):
    """Double-edged blade along +Z: diamond cross-section, edges up/down, optional notches."""
    V, F = [], []
    zs = np.linspace(0, length, steps)
    for z in zs:
        t = z / length
        w = w0 + (w1 - w0) * t
        if z > length - tip:
            w = w * max(0.02, (length - z) / tip) ** 0.85
        for nz, nd in notches:
            w -= nd * max(0.0, 1 - abs(z - nz) / 0.012)
        th = thick * (w / w0) ** 0.5
        V += [[0, w / 2, z], [th / 2, 0, z], [0, -w / 2, z], [-th / 2, 0, z]]
    n = len(zs)
    for i in range(n - 1):
        for k in range(4):
            a = i * 4 + k; b = i * 4 + (k + 1) % 4
            F.append([a, a + 4, b + 4, b])
    F.append([0, 1, 2, 3])
    return np.array(V), F


def lathe_z(profile, segs=10, z0=0.0, flat=1.0):
    V, F = [], []
    for z, r in profile:
        for s in range(segs):
            a = 2 * math.pi * s / segs
            V.append([math.cos(a) * r * flat, math.sin(a) * r, z0 + z])
    n = len(profile)
    for i in range(n - 1):
        for s in range(segs):
            a = i * segs + s; b = i * segs + (s + 1) % segs
            F.append([a, b, b + segs, a + segs])
    return np.array(V), F


def box_mesh(c, size):
    c = np.asarray(c, float); hx, hy, hz = np.asarray(size, float) / 2
    V = np.array([[x, y, z] for x in (-hx, hx) for y in (-hy, hy) for z in (-hz, hz)]) + c
    F = [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]]
    return V, F


def sword_parts(kind):
    """List of (V, F, slot, colour) for a sword, grip centred on the origin, blade along +Z."""
    parts = []
    if kind == 'sword_undying':   # plain straight iron blade, notched, cloth-wrapped grip, iron guard and pommel
        V, F = blade(0.73, 0.046, 0.036, 0.007, notches=[(0.2, 0.006), (0.41, 0.008), (0.55, 0.005)])
        parts.append((V + [0, 0, 0.112], F, 'metal', np.array([1.0, 1.0, 1.0])))
        V, F = lathe_z([(-0.1, 0.0155), (-0.06, 0.016), (0.0, 0.0165), (0.06, 0.016), (0.1, 0.0155)], segs=8)
        C = np.array([hexrgb('#56524D') * (0.75 + 0.25 * abs(math.sin(i // 8 * 1.7))) for i in range(len(V))])
        parts.append((V, F, 'cloth2', C))
        V, F = box_mesh([0, 0, 0.105], [0.028, 0.15, 0.016])
        parts.append((V, F, 'metal', np.ones(3) * 0.8))
        V, F = lathe_z([(-0.14, 0.004), (-0.135, 0.016), (-0.12, 0.021), (-0.105, 0.017), (-0.1, 0.012)], segs=8)
        parts.append((V, F, 'metal', np.ones(3) * 0.8))
    elif kind == 'sword_young':    # steel blade, bronze guard, gold pommel, gold-bound crimson grip
        V, F = blade(0.76, 0.05, 0.04, 0.0075)
        parts.append((V + [0, 0, 0.112], F, 'white', hexrgb('#8C9190')))
        V, F = lathe_z([(-0.1, 0.0155), (-0.05, 0.0165), (0.0, 0.017), (0.05, 0.0165), (0.1, 0.0155)], segs=8)
        parts.append((V, F, 'cloth2', np.array(hexrgb('#5C2A22'))))
        for z in (-0.095, 0.0, 0.095):
            V, F = lathe_z([(z - 0.006, 0.018), (z + 0.006, 0.018)], segs=8)
            parts.append((V, F, 'gold', np.ones(3)))
        V, F = box_mesh([0, 0, 0.106], [0.03, 0.17, 0.018])
        parts.append((V, F, 'metal', np.ones(3)))
        V, F = lathe_z([(-0.15, 0.004), (-0.142, 0.02), (-0.125, 0.025), (-0.108, 0.018), (-0.1, 0.012)], segs=10)
        parts.append((V, F, 'gold', np.ones(3)))
    elif kind.startswith('sword_kripa'):   # sheet 06: broad straight double edge, steel guard and pommel, leather grip; 1.00 m
        if kind.endswith('sheathed'):    # in its leather scabbard, a steel throat and chape
            V, F = lathe_z([(0.112, 0.006), (0.12, 0.041), (0.5, 0.036), (0.8, 0.026), (0.865, 0.012), (0.875, 0.003)], segs=8, flat=0.34)
            C = np.array([hexrgb('#4A3324') * (0.85 + 0.15 * math.sin(i // 8 * 1.3)) for i in range(len(V))])
            parts.append((V, F, 'cloth2', C))
            for prof in ([(0.112, 0.043), (0.16, 0.043)], [(0.79, 0.03), (0.868, 0.015), (0.878, 0.004)]):
                V, F = lathe_z(prof, segs=8, flat=0.38)
                parts.append((V, F, 'metal', np.ones(3)))
        else:
            V, F = blade(0.74, 0.064, 0.05, 0.009, tip=0.12)
            C = np.array([hexrgb('#8E9398') * (1.08 if abs(v[1]) < 0.006 else 1.0) for v in V])
            parts.append((V + [0, 0, 0.112], F, 'white', C))
        V, F = lathe_z([(-0.1, 0.0155), (-0.05, 0.017), (0.0, 0.0175), (0.05, 0.017), (0.1, 0.0155)], segs=8)
        C = np.array([hexrgb('#4A3324') * (0.72 + 0.28 * ((i // 8) % 2)) for i in range(len(V))])
        parts.append((V, F, 'cloth2', C))
        V, F = box_mesh([0, 0, 0.106], [0.026, 0.155, 0.02])
        parts.append((V, F, 'metal', np.ones(3)))
        for sg in (1, -1):   # the guard's ends turn towards the blade
            V, F = box_mesh([0, sg * 0.082, 0.118], [0.022, 0.016, 0.032])
            parts.append((V, F, 'metal', np.ones(3)))
        V, F = lathe_z([(-0.152, 0.005), (-0.146, 0.021), (-0.13, 0.025), (-0.112, 0.019), (-0.1, 0.012)], segs=10, flat=0.7)
        parts.append((V, F, 'metal', np.ones(3)))
    return parts


ITEMS = {'mantle': mantle, 'rope_belt': rope_belt, 'limb_wraps': limb_wraps, 'kavacha': kavacha, 'collar': collar,
         'keyura': keyura, 'bangles': bangles, 'kundala': kundala, 'silk_sash': silk_sash, 'thread3': thread3}
