# Characters built on the MakeHuman base mesh: morph the body, re-pose it to the game's
# rest pose, merge the skin weights onto the game skeleton, then dress it (garments, hair,
# beards, jewellery) and paint it with vertex colours. Geometry is assembled in numpy in
# game space (metres, Y up, facing +Z, +X = the character's left) and handed to Blender
# for normals, decimation and ambient occlusion.
import math
import numpy as np
import bpy, bmesh
import mh
from lib import SLOTS, reset, link, compute_ao

_BASE = None


def base():
    global _BASE
    if _BASE is None:
        _BASE = mh.Base()
    return _BASE


EXTRA = [('capeA', 'chest'), ('capeB', 'capeA'), ('hairA', 'head'), ('hairB', 'hairA'),
         ('arm2L', 'chest'), ('fore2L', 'arm2L'), ('hand2L', 'fore2L'), ('arm2R', 'chest'), ('fore2R', 'arm2R'), ('hand2R', 'fore2R'),
         ('wingL', 'chest'), ('wingR', 'chest'), ('tailA', 'hips'), ('tailB', 'tailA')]
NAMES = [g[0] for g in mh.GAME] + [e[0] for e in EXTRA]
PARENT = {g[0]: g[1] for g in mh.GAME}
PARENT.update({e[0]: e[1] for e in EXTRA})


def unit(v):
    v = np.asarray(v, float)
    n = np.linalg.norm(v, axis=-1, keepdims=True)
    return v / np.where(n == 0, 1, n)


def smoothstep(a, b, x):
    t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def hexrgb(h):
    h = h.lstrip('#')
    return np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)])


def mix(a, b, t):
    t = np.asarray(t, float)[..., None] if np.ndim(t) else t
    return a * (1 - t) + b * t


class Acc:
    """Collects geometry: vertices, faces (tris/quads), per-face slot, per-vertex game weights and colours."""

    def __init__(self, nb):
        self.nb = nb
        self.V, self.W, self.C, self.F, self.S = [], [], [], [], []
        self.n = 0

    def add(self, verts, faces, slot, weights, colors=None):
        verts = np.asarray(verts, float)
        k = len(verts)
        W = np.asarray(weights, float)
        if W.ndim == 1:
            W = np.tile(W, (k, 1))
        if colors is None:
            colors = np.ones(3)
        C = np.asarray(colors, float)
        if C.ndim == 1:
            C = np.tile(C, (k, 1))
        self.V.append(verts); self.W.append(W); self.C.append(C)
        slots = [slot] * len(faces) if isinstance(slot, str) else list(slot)
        for f, s in zip(faces, slots):
            self.F.append([int(i) + self.n for i in f]); self.S.append(SLOTS.index(s))
        self.n += k
        return self.n - k

    def to_object(self, name='char'):
        V = np.concatenate(self.V); W = np.concatenate(self.W); C = np.concatenate(self.C)
        me = bpy.data.meshes.new(name)
        bv = np.stack([V[:, 0], -V[:, 2], V[:, 1]], 1)  # game -> blender axes
        me.from_pydata(bv.tolist(), [], self.F)
        me.validate(clean_customdata=False)
        ob = link(name, me)
        me.polygons.foreach_set('material_index', np.array(self.S, np.int32))
        for p in me.polygons:
            p.use_smooth = True
        ca = me.color_attributes.new('col', 'FLOAT_COLOR', 'POINT')
        rgba = np.concatenate([C, np.ones((len(C), 1))], 1).astype(np.float32)
        ca.data.foreach_set('color', rgba.ravel())
        groups = [ob.vertex_groups.new(name=b) for b in NAMES]
        for bi, g in enumerate(groups):
            col = W[:, bi]
            nz = np.nonzero(col > 0.003)[0]
            for i in nz:
                g.add([int(i)], float(col[i]), 'REPLACE')
        return ob


# ---------------------------------------------------------------- body

class Body:
    """A morphed, re-posed MakeHuman body in game space with its landmarks."""

    def __init__(self, spec):
        B = base()
        v = mh.shape(B, spec['body'], spec.get('details'))
        P = mh.rest_pose(B, v, hands=spec.get('hands', ('relaxed', 'relaxed')), arm_out=spec.get('arm_out', 0.0))
        pv, J = P.apply()
        body = B.group_verts('body')
        y0 = pv[body, 1].min()
        k = 0.1
        if spec.get('height_m'):
            k = spec['height_m'] / (pv[body, 1].max() - y0)
        self.k = k
        off = np.array([0, y0, 0])
        self.v = (pv - off) * k
        self.J = {n: (p - off) * k for n, p in J.items()}
        Wg = mh.game_weights(B, [g[0] for g in mh.GAME])
        self.W = np.concatenate([Wg, np.zeros((len(Wg), len(EXTRA)), np.float32)], 1)
        self.B = B
        # landmarks
        j = lambda n: self.J[n]
        self.eyeL = self.v[B.group_verts('helper-l-eye')].mean(0)
        self.eyeR = self.v[B.group_verts('helper-r-eye')].mean(0)
        er = self.v[B.group_verts('helper-l-eye')]
        self.eye_r = float(np.max(np.ptp(er, 0))) * 0.5 * 0.92
        self.headJ = j('head____head')
        self.top = self.v[body][np.argmax(self.v[body, 1])]
        self.mouth = (j('oris06____head') + j('oris05____tail')) / 2
        self.mouthL = j('oris03.L____tail'); self.mouthR = j('oris03.R____tail')
        self.chin = j('oris02____head')
        self.jawJ = j('jaw____head')
        self.nose = j('special03____tail')
        self.browL = j('oculi01.L____tail'); self.browR = j('oculi01.R____tail')
        self.browLo = j('oculi02.L____head'); self.browRo = j('oculi02.R____head')
        self.earL = j('temporalis01.L____head'); self.earR = j('temporalis01.R____head')
        eyes = (self.eyeL + self.eyeR) / 2
        self.eyes = eyes
        self.ipd = float(np.linalg.norm(self.eyeL - self.eyeR))
        # head frame: origin between the eyes, x left, y up, z forward
        self.hx = unit(self.eyeL - self.eyeR)
        up = np.array([0, 1.0, 0])
        self.hy = unit(up - self.hx * (self.hx @ up))
        self.hz = np.cross(self.hx, self.hy)
        gi = {n: i for i, n in enumerate(NAMES)}
        heads = {}
        for name, parent, joint in mh.GAME:
            heads[name] = np.zeros(3) if joint is None else self.J['%s____head' % joint]
        self.heads = heads
        self.gi = gi
        back = heads['chest'] + np.array([0, 0.12, -0.13])
        heads.update(capeA=back, capeB=back + np.array([0, -0.5, -0.05]), hairA=heads['head'] + np.array([0, 0.02, -0.09]),
                     hairB=heads['neck'] + np.array([0, -0.06, -0.1]), tailA=heads['hips'] + np.array([0, -0.05, -0.12]),
                     tailB=heads['hips'] + np.array([0, -0.45, -0.18]))
        for S, s in (('L', 1), ('R', -1)):
            heads['wing' + S] = heads['chest'] + np.array([0.07 * s, 0.14, -0.12])
            sh = heads['arm' + S]
            heads['arm2' + S] = sh + np.array([-0.01 * s, -0.13, -0.04])
            heads['fore2' + S] = heads['arm2' + S] + (heads['fore' + S] - sh)
            heads['hand2' + S] = heads['arm2' + S] + (heads['hand' + S] - sh)
        self.height = float(self.v[body, 1].max())
        self.grip = {}
        for S in 'LR':
            q = [self.J['finger3-%d.%s____head' % (k, S)] for k in (1, 2, 3)] + [self.J['finger3-3.%s____tail' % S]]
            self.grip[S] = np.mean(q, 0)

    def local(self, p):
        """Head-frame coordinates (metres) of points p."""
        d = np.asarray(p) - self.eyes
        return np.stack([d @ self.hx, d @ self.hy, d @ self.hz], -1)

    def w(self, name):
        return self.W[:, self.gi[name]]

    def bones(self, used):
        names = [n for n in NAMES if n in used]
        out = []
        for name in names:
            h = self.heads[name]
            p = PARENT[name]
            out.append([name, names.index(p) if p else -1] + [round(float(c), 5) for c in h])
        return out, names


def vertex_normals(v, faces):
    n = np.zeros_like(v)
    q = faces
    a, b, c, d = v[q[:, 0]], v[q[:, 1]], v[q[:, 2]], v[q[:, 3]]
    fn = np.cross(c - a, d - b)
    for i in range(4):
        np.add.at(n, q[:, i], fn)
    return unit(n)


# ---------------------------------------------------------------- eyes

def eyeball(acc, body, center, r, iris, glow=None, nb=None, look_down=0.1):
    """A UV sphere with its pole looking forward, so the iris and pupil are clean rings."""
    rings, segs = 12, 18
    fwd = unit(body.hz * 0.96 + body.hx * (0.04 if center[0] > 0 else -0.04) - body.hy * look_down)
    u = unit(np.cross(body.hy, fwd)); w2 = np.cross(fwd, u)
    verts, cols, faces = [], [], []
    angs = [0, 0.13, 0.2, 0.36, 0.44, 0.52, 0.8, 1.2, 1.6, 2.0, 2.4, 2.8, math.pi]
    sclera = np.array([0.86, 0.82, 0.76]); irc = hexrgb(iris)
    for a in angs:
        for s in range(segs):
            t = 2 * math.pi * s / segs
            d = fwd * math.cos(a) + (u * math.cos(t) + w2 * math.sin(t)) * math.sin(a)
            verts.append(center + d * r)
            if a < 0.15:
                c = np.array([0.02, 0.02, 0.02])
            elif a < 0.40:
                c = irc * (0.75 + 0.5 * (a - 0.15) / 0.25)
            elif a < 0.47:
                c = irc * 0.35
            else:
                c = sclera * (1 - 0.25 * smoothstep(1.2, 2.2, a))
            cols.append(c)
    for i in range(len(angs) - 1):
        for s in range(segs):
            a0 = i * segs + s; a1 = i * segs + (s + 1) % segs
            faces.append([a0, a0 + segs, a1 + segs, a1])   # wound counter-clockwise seen from outside
    W = np.zeros(len(NAMES)); W[NAMES.index('head')] = 1
    slot = 'glow' if glow else 'eye'
    if glow:   # a demon's eye: the whole ball lit, brightest in the iris
        cols = [np.ones(3) * (0.7 if a < 0.15 else 1.0 if a < 0.4 else 0.6 if a < 0.47 else 0.38 * (1 - 0.5 * smoothstep(1.2, 2.2, a)))
                for a in angs for s in range(segs)]
    acc.add(verts, faces, slot, W, cols)


# ---------------------------------------------------------------- skin painting

def cavity(body, idx):
    """Signed mean curvature proxy per vertex (positive on ridges, negative in hollows), smoothed."""
    q = body.B.group_faces('body')
    v = body.v
    n = len(v)
    S = np.zeros((n, 3)); cnt = np.zeros(n)
    for a, b in ((0, 1), (1, 2), (2, 3), (3, 0)):
        np.add.at(S, q[:, a], v[q[:, b]]); np.add.at(cnt, q[:, a], 1)
        np.add.at(S, q[:, b], v[q[:, a]]); np.add.at(cnt, q[:, b], 1)
    lap = v - S / np.maximum(cnt, 1)[:, None]
    N = vertex_normals(v, q)
    c = np.einsum('ij,ij->i', lap, N)
    for _ in range(2):   # blur over the neighbours so it reads as form, not mesh noise
        T = np.zeros(n); k = np.zeros(n)
        for a, b in ((0, 1), (1, 2), (2, 3), (3, 0)):
            np.add.at(T, q[:, a], c[q[:, b]]); np.add.at(k, q[:, a], 1)
        c = 0.5 * c + 0.5 * T / np.maximum(k, 1)
    return c[idx]


def paint_skin(body, idx, spec):
    """Per-vertex skin albedo (sRGB 0..1) for body vertices idx."""
    p = body.v[idx]
    L = body.local(p)
    x, y, z = L[:, 0], L[:, 1], L[:, 2]
    ax = np.abs(x)
    skin = hexrgb(spec.get('skin', '#9a6a4c'))
    col = np.tile(skin, (len(idx), 1))
    if spec.get('cavity', 1.0):   # muscle definition: darken the hollows between forms, lift the ridges
        cv = cavity(body, idx)
        col = col * np.clip(1 + cv * 9.0 * spec.get('cavity', 1.0), 0.72, 1.12)[:, None]
    head = body.W[idx, body.gi['head']] + body.W[idx, body.gi['neck']] * 0.5
    # warmer, redder extremities: cheeks, nose, ears, lips; knuckles
    redden = hexrgb(spec.get('blush', '#b0503a'))
    cheek = np.exp(-(((ax - 0.034) / 0.018) ** 2 + ((y + 0.03) / 0.02) ** 2)) * (z > -0.01)
    nose = np.exp(-((x / 0.012) ** 2 + ((y + 0.03) / 0.03) ** 2)) * (z > 0.01)
    col = mix(col, redden, np.clip(cheek * 0.22 + nose * 0.12, 0, 1) * head)
    # lips
    m = body.local(body.mouth[None])[0]
    mw = np.linalg.norm(body.mouthL - body.mouthR) / 2 * 1.05
    lips = np.exp(-((x / mw) ** 6 + ((y - m[1]) / 0.0085) ** 2)) * (z > m[2] - 0.012)
    col = mix(col, hexrgb(spec.get('lips', '#7a3a32')), np.clip(lips * 0.85, 0, 1) * head)
    # around the eyes: a little darker
    for e in (body.eyeL, body.eyeR):
        el = body.local(e[None])[0]
        d = np.sqrt(((x - el[0]) / 0.022) ** 2 + ((y - el[1]) / 0.016) ** 2)
        col = mix(col, col * 0.62, np.exp(-d * d) * 0.55 * head)
    # eyebrows
    if spec.get('brows', True) and not spec.get('brow_geo', True):
        bc = hexrgb(spec.get('brow_color', spec.get('hair_color', '#1a1210')))
        for s in (1, -1):
            bi = body.local((body.browL if s > 0 else body.browR)[None])[0]
            bo = body.local((body.browLo if s > 0 else body.browRo)[None])[0]
            t = np.clip((x * s - bi[0] * s) / (bo[0] * s - bi[0] * s + 1e-6), -0.15, 1.1)
            yc = bi[1] + (bo[1] - bi[1]) * t + 0.004 + spec.get('brow_lift', 0.0) - 0.006 * t * t
            th = 0.0055 * (1 - 0.55 * np.clip(t, 0, 1)) * spec.get('brow_thick', 1.0)
            inside = smoothstep(-0.18, 0.0, t) * (1 - smoothstep(1.0, 1.12, t))
            band = np.exp(-((y - yc) / th) ** 4) * inside * (z > 0.0) * (x * s > 0.002)
            col = mix(col, bc, np.clip(band * 0.92, 0, 1) * head)
    # stubble / beard shadow
    if spec.get('stubble'):
        sc = hexrgb(spec.get('hair_color', '#1a1210'))
        jaw = (y < -0.045) & (z > -0.06)
        lipz = np.exp(-((x / (mw * 1.1)) ** 4 + ((y - m[1]) / 0.011) ** 2))
        s = smoothstep(-0.03, -0.06, y) * smoothstep(-0.075, -0.03, z) * (1 - lipz * 0.9) * head
        col = mix(col, sc, np.clip(s * spec['stubble'], 0, 1))
    # body ash / pallor / bruising
    if spec.get('ash'):
        col = mix(col, hexrgb('#b8b4ac'), spec['ash'] * (0.6 + 0.4 * np.sin(p[:, 0] * 40 + p[:, 1] * 25) ** 2))
    return np.clip(col, 0, 1)


def paint_marks(body, idx, col, spec):
    """Tilaks, the forehead wound, the gem socket."""
    p = body.v[idx]
    L = body.local(p)
    x, y, z = L[:, 0], L[:, 1], L[:, 2]
    head = body.W[idx, body.gi['head']]
    front = (z > 0.01) * head
    mk = spec.get('mark')
    if mk == 'tripundra' and not spec.get('mark_paint'):
        pass   # laid on the skin as a decal (items.tripundra)
    elif mk == 'tripundra':   # three horizontal ash lines with a red dot
        for k in range(3):
            yy = 0.034 + k * 0.0085
            band = np.exp(-((y - yy) / 0.0024) ** 4) * (np.abs(x) < 0.034 - k * 0.002)
            col = mix(col, hexrgb('#e8e2d6'), np.clip(band, 0, 1) * front)
        dot = np.exp(-((x / 0.004) ** 2 + ((y - 0.0425) / 0.004) ** 2))
        col = mix(col, hexrgb('#b0201a'), np.clip(dot * 1.2, 0, 1) * front)
    elif mk == 'namam':     # Vaishnava U with a red centre line
        for s in (1, -1):
            band = np.exp(-(((x - s * 0.0075) / 0.0022) ** 4)) * (y > 0.012) * (y < 0.06)
            col = mix(col, hexrgb('#f0ece0'), np.clip(band, 0, 1) * front)
        cb = np.exp(-((x / 0.0018) ** 4)) * (y > 0.014) * (y < 0.058)
        col = mix(col, hexrgb('#c8201a'), np.clip(cb, 0, 1) * front)
        u = np.exp(-((np.sqrt(x ** 2 + ((y - 0.016) * 1.6) ** 2) - 0.0075) / 0.002) ** 2) * (y < 0.016)
        col = mix(col, hexrgb('#f0ece0'), np.clip(u, 0, 1) * front)
    elif mk == 'tilak':     # a red vertical streak
        b = np.exp(-((x / 0.0028) ** 4 + ((y - 0.03) / 0.017) ** 4))
        col = mix(col, hexrgb('#b8141a'), np.clip(b, 0, 1) * front)
    elif mk == 'bindi' and spec.get('mark_paint'):
        b = np.exp(-((x / 0.0042) ** 2 + ((y - 0.019) / 0.0042) ** 2) ** 2)
        col = mix(col, hexrgb('#a8101a'), np.clip(b * 1.4, 0, 1) * front)
    if spec.get('wound'):   # the gem's socket, torn out: raw and never healing
        r = np.sqrt((x / 0.011) ** 2 + ((y - 0.026) / 0.013) ** 2)
        col = mix(col, hexrgb('#4a0808'), np.clip(np.exp(-r ** 4) * 1.1, 0, 1) * front)
        col = mix(col, hexrgb('#8a1a12'), np.clip(np.exp(-((r - 1.0) / 0.35) ** 2) * 0.8, 0, 1) * front)
        drip = np.exp(-((x + 0.004) / 0.002) ** 2) * (y < 0.02) * (y > -0.012) * smoothstep(-0.012, 0.012, y)
        col = mix(col, hexrgb('#5a0a0a'), np.clip(drip * 0.8, 0, 1) * front)
    return col


# ---------------------------------------------------------------- assembly

def build(name, spec):
    reset()
    body = Body(spec)
    B = body.B
    acc = Acc(len(NAMES))
    import outfits as O
    import wardrobe as Wd
    import items as I
    import items2 as I2
    surf = Wd.Surf(body)
    body.surf = surf
    faces = B.group_faces('body')
    if spec.get('cut_legs'):   # no legs (they trail into a shroud or smoke): drop the skin below the hips
        lw = sum(body.W[:, body.gi[n]] for n in ('thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR'))
        yc = body.heads['hips'][1] - (spec['cut_legs'] if isinstance(spec['cut_legs'], float) else 0.12)
        body.cut_y = yc
        bad = (lw[faces] > 0.5).all(1) & (body.v[faces][:, :, 1] < yc).all(1)
        faces = faces[~bad]
    keep = np.unique(faces)
    remap = -np.ones(B.n, int); remap[keep] = np.arange(len(keep))
    col = paint_skin(body, keep, spec)
    col = paint_marks(body, keep, col, spec)
    if spec.get('crack_paint'):
        col = I2.crack_paint(body, keep, col, **spec['crack_paint'])
    fh = dict(spec.get('forehead') or {})
    vskin = body.v[keep]
    if fh:   # the jewel (or the socket it was torn from) lights the skin around it
        fc, fn = I.face_point(body, surf, 0, fh.get('dy', 0.045))
        col = I.halo_paint(body, keep, col, fc, fh.pop('halo_r', 0.03), fh.pop('halo', '#E8692A'), fh.pop('halo_k', 0.5))
        if fh.get('kind', 'wound') == 'wound':
            vskin, sd = I.socket(body, vskin, fc, fn, fh.get('w', 0.035), fh.get('h', 0.05), fh.get('depth', 0.004))
            col = mix(col, hexrgb('#4a0c08'), np.clip(smoothstep(1.05, 0.8, sd) * (np.abs((body.v[keep] - fc) @ fn) < 0.015), 0, 1))
            from mathutils import Vector
            from mathutils.bvhtree import BVHTree
            bvh = BVHTree.FromPolygons([tuple(p) for p in vskin], remap[faces].tolist())

            def proj(q, z, bvh=bvh, fn=fn):
                hit = bvh.ray_cast(Vector(tuple(q + fn * 0.02)), Vector(tuple(-fn)), 0.05)
                return (np.array(hit[0]) if hit[0] is not None else q) + fn * z
            fh['proj'] = proj
    body.skin_entry = (len(acc.W), keep)   # cloth that pins the skin to the trunk rewrites these weights
    acc.add(vskin, remap[faces].tolist(), 'skin', body.W[keep], col)
    body.skin_col = np.zeros((len(body.v), 3)); body.skin_col[keep] = col
    if fh:
        I.forehead_diamond(acc, body, surf, **fh)
    if spec.get('mark') == 'tripundra' and not spec.get('mark_paint'):
        I.tripundra(acc, body, surf, **spec.get('mark_kw', {}))
    if spec.get('mark') == 'bindi' and not spec.get('mark_paint'):
        I.bindi(acc, body, surf, **spec.get('mark_kw', {}))
    hs = spec.get('hair')
    if hs:
        kw = {k: v for k, v in hs.items() if k != 'kind'}
        if hs.get('kind') == 'jata':
            I.jata(acc, body, surf, skin=spec.get('skin'), **kw)
        elif hs.get('kind') == 'topknot':
            I.topknot(acc, body, surf, skin=spec.get('skin'), **kw)
        elif hs.get('kind') in I2.HAIR:
            I2.HAIR[hs['kind']](acc, body, surf, skin=spec.get('skin'), **kw)
        else:
            O.hair(acc, body, surf, hs)
    hair_c = spec.get('hair_color', '#141010')
    if spec.get('brow_geo', True) and spec.get('brows', True):
        Wd.brows(acc, body, surf, spec.get('brow_color', hair_c), thick=spec.get('brow_thick', 1.0), lift=spec.get('brow_lift', 0.0),
                 angle=spec.get('brow_angle', 0.0))
    if spec.get('beard'):
        Wd.beard(acc, body, surf, spec['beard'], spec.get('beard_color', hair_c), length=spec.get('beard_len', 0.0),
                 gray=spec.get('beard_gray', 0.0), skin=spec.get('skin'), mustache_kw=spec.get('beard_mustache'))
        if spec.get('beard_mass'):
            I2.beard_mass(acc, body, surf, spec.get('beard_color', hair_c), gray=spec.get('beard_gray', 0.0), **spec['beard_mass'])
    elif spec.get('mustache'):
        mu = spec['mustache']
        if isinstance(mu, dict) and mu.get('kind') == 'handlebar':
            I2.handlebar(acc, body, surf, mu.get('color', hair_c), size=mu.get('size', 1.0), curl=mu.get('curl', 1.0), gray=mu.get('gray', 0.0))
        elif isinstance(mu, dict):
            Wd.mustache(acc, body, surf, mu.get('color', hair_c), up=mu.get('up', False), size=mu.get('size', 1.0),
                        droop=mu.get('droop', 1.0), part=mu.get('part', 0.0))
        else:
            Wd.mustache(acc, body, surf, hair_c, up=mu == 'up')
    lo = spec.get('lower')
    if lo:
        {'dhoti': O.dhoti, 'lungi': O.lungi}[lo['kind']](acc, body, surf, lo)
    for item in spec.get('items', []):
        kind, kw = item[0], dict(item[1]) if len(item) > 1 else {}
        if kind in I.ITEMS:
            I.ITEMS[kind](acc, body, surf, **kw)
        elif kind in I2.ITEMS2:
            I2.ITEMS2[kind](acc, body, surf, **kw)
        elif kind == 'sash':
            O.sash(acc, body, surf, O.levels(body)['waist'] - 0.005, **kw)
        elif kind == 'shawl':
            O.shawl(acc, body, surf, **kw)
        elif kind == 'thread':
            O.thread(acc, body, surf, **kw)
        elif kind == 'wraps':
            O.wraps(acc, body, surf, **kw)
        elif kind == 'armlets':
            for S in 'LR':
                O.armlet(acc, body, surf, S, **kw)
        elif kind == 'bracelets':
            for S in 'LR':
                O.bracelet(acc, body, surf, S, **kw)
        elif kind == 'necklace':
            O.necklace(acc, body, surf, **kw)
        else:
            raise KeyError('unknown item ' + kind)
    eye_c = spec.get('iris', '#3a2012')
    for c in (body.eyeL, body.eyeR):
        eyeball(acc, body, c, body.eye_r, eye_c, glow=spec.get('glow_eyes'))
    for g, c in spec.get('debug_helpers', {}).items():
        f = B.group_faces(g)
        k = np.unique(f)
        rm = -np.ones(B.n, int); rm[k] = np.arange(len(k))
        acc.add(body.v[k], rm[f].tolist(), 'cloth', body.W[k], hexrgb(c))
    ob = acc.to_object(name)
    return body, ob
