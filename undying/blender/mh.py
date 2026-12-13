# MakeHuman base mesh, morph targets, skeleton and skin weights (all CC0 data from
# github.com/makehumancommunity/makehuman, makehuman/data), handled in plain numpy.
#
# Coordinates: MakeHuman units are decimetres, Y up, the character faces +Z and +X is
# the character's left, which is exactly the game's (Three.js) model space. We work in
# metres with the soles on y = 0.
import os, json
import numpy as np

DATA = os.environ.get('MH_DATA', '/home/user/makehumancommunity/makehuman/makehuman/data')


def _obj(path):
    v, F, G, names, gid, cur = [], [], [], [], {}, None
    for line in open(path):
        if line.startswith('v '):
            v.append([float(t) for t in line.split()[1:4]])
        elif line.startswith('g '):
            cur = line.split()[1]
            if cur not in gid:
                gid[cur] = len(names); names.append(cur)
        elif line.startswith('f '):
            F.append([int(s.split('/')[0]) - 1 for s in line.split()[1:]]); G.append(gid[cur])
    return np.array(v), np.array(F), np.array(G), names


class Base:
    """The base mesh (quads only), its face groups and the default skeleton + weights."""

    def __init__(self):
        self.v, self.faces, self.fg, self.groups = _obj(f'{DATA}/3dobjs/base.obj')
        self.n = len(self.v)
        sk = json.load(open(f'{DATA}/rigs/default.mhskel'))
        self.joints = {k: np.array(i) for k, i in sk['joints'].items()}
        bones = sk['bones']
        order, seen = [], set()

        def visit(b):
            if b in seen:
                return
            p = bones[b]['parent']
            if p:
                visit(p)
            seen.add(b); order.append(b)
        for b in bones:
            visit(b)
        self.bones = order
        self.bidx = {b: i for i, b in enumerate(order)}
        self.parent = [self.bidx[bones[b]['parent']] if bones[b]['parent'] else -1 for b in order]
        self.bhead = [bones[b]['head'] for b in order]
        self.btail = [bones[b]['tail'] for b in order]
        W = np.zeros((self.n, len(order)), np.float32)
        for b, lst in json.load(open(f'{DATA}/rigs/default_weights.mhw'))['weights'].items():
            a = np.array(lst)
            W[a[:, 0].astype(int), self.bidx[b]] = a[:, 1]
        s = W.sum(1, keepdims=True); s[s == 0] = 1
        self.W = W / s

    def group_faces(self, *names):
        ids = [self.groups.index(n) for n in names]
        return self.faces[np.isin(self.fg, ids)]

    def group_verts(self, *names):
        return np.unique(self.group_faces(*names))


_targets = {}


def target(name):
    if name not in _targets:
        p = f'{DATA}/targets/{name}.target'
        if not os.path.exists(p):
            raise FileNotFoundError(p)
        rows = [l.split() for l in open(p) if l.strip() and not l.startswith('#')]
        a = np.array(rows, float) if rows else np.zeros((0, 4))
        _targets[name] = (a[:, 0].astype(int), a[:, 1:4])
    return _targets[name]


def age_value(years):
    """MakeHuman's age slider: 0 = 1 year, 0.1875 = 11, 0.5 = 25, 1 = 90."""
    return (years - 1) / 24 * 0.5 if years < 25 else 0.5 + (years - 25) / 65 * 0.5


def macro_targets(gender=1.0, age=25, muscle=0.5, weight=0.5, height=0.5, proportions=0.5,
                  race=(0.2, 0.3, 0.5), cup=0.5, firmness=0.5):
    """Weights of the macro targets for a body (same blending rules as MakeHuman 1.1)."""
    a = age_value(age)
    if a < 0.5:
        young = max(0.0, (a - 0.1875) * 3.2)
        A = dict(baby=max(0.0, 1 - a * 5.333), child=max(0.0, min(1.0, 5.333 * a) - young), young=young, old=0.0)
    else:
        old = max(0.0, a * 2 - 1)
        A = dict(baby=0.0, child=0.0, young=1 - old, old=old)
    G = dict(female=1 - gender, male=gender)

    def tri(v, lo, av, hi):
        h, l = max(0.0, v * 2 - 1), max(0.0, 1 - v * 2)
        return {lo: l, av: 1 - h - l, hi: h}
    M = tri(muscle, 'minmuscle', 'averagemuscle', 'maxmuscle')
    Wt = tri(weight, 'minweight', 'averageweight', 'maxweight')
    Hh = dict(minheight=max(0.0, 1 - height * 2), maxheight=max(0.0, height * 2 - 1))
    P = dict(uncommonproportions=max(0.0, 1 - proportions * 2), idealproportions=max(0.0, proportions * 2 - 1))
    C = tri(cup, 'mincup', 'averagecup', 'maxcup')
    Fm = tri(firmness, 'minfirmness', 'averagefirmness', 'maxfirmness')
    R = dict(zip(('african', 'asian', 'caucasian'), race))
    rs = sum(R.values())
    out = {}

    def add(n, w):
        if w > 1e-4 and os.path.exists(f'{DATA}/targets/{n}.target'):
            out[n] = out.get(n, 0.0) + w
    for g, gv in G.items():
        for ag, av in A.items():
            for r, rv in R.items():
                add(f'macrodetails/{r}-{g}-{ag}', rv / rs * gv * av)
            for m, mv in M.items():
                for w, wv in Wt.items():
                    base = gv * av * mv * wv
                    if base < 1e-4:
                        continue
                    add(f'macrodetails/universal-{g}-{ag}-{m}-{w}', base)
                    for h, hv in Hh.items():
                        add(f'macrodetails/height/{g}-{ag}-{m}-{w}-{h}', base * hv)
                    for p, pv in P.items():
                        add(f'macrodetails/proportions/{g}-{ag}-{m}-{w}-{p}', base * pv)
                    if g == 'female':
                        for c, cv in C.items():
                            for f, fv in Fm.items():
                                add(f'breast/female-{ag}-{m}-{w}-{c}-{f}', base * cv * fv)
    return out


def shape(base, body, details=None):
    """Morphed vertex positions (decimetres, MakeHuman space)."""
    v = base.v.copy()
    tw = macro_targets(**body)
    for k, w in (details or {}).items():
        tw[k] = tw.get(k, 0.0) + w
    for name, w in tw.items():
        idx, d = target(name)
        if len(idx):
            v[idx] += w * d
    return v


# ---------------------------------------------------------------- posing (linear blend skinning)

def rot(axis, deg):
    a = np.asarray(axis, float); a = a / np.linalg.norm(a)
    t = np.radians(deg); c, s = np.cos(t), np.sin(t)
    x, y, z = a
    return np.array([[c + x * x * (1 - c), x * y * (1 - c) - z * s, x * z * (1 - c) + y * s],
                     [y * x * (1 - c) + z * s, c + y * y * (1 - c), y * z * (1 - c) - x * s],
                     [z * x * (1 - c) - y * s, z * y * (1 - c) + x * s, c + z * z * (1 - c)]])


def rot_between(a, b):
    a = a / np.linalg.norm(a); b = b / np.linalg.norm(b)
    ax = np.cross(a, b); s = np.linalg.norm(ax); c = np.dot(a, b)
    if s < 1e-9:
        return np.eye(3)
    return rot(ax, np.degrees(np.arctan2(s, c)))


class Pose:
    """Rest-space rotations per MakeHuman bone, applied about each bone's head."""

    def __init__(self, base, v):
        self.base, self.v = base, v
        self.J = {k: v[i].mean(0) for k, i in base.joints.items()}
        self.R = {}

    def head(self, b):
        return self.J[self.base.bhead[self.base.bidx[b]]]

    def tail(self, b):
        return self.J[self.base.btail[self.base.bidx[b]]]

    def transforms(self):
        B = self.base
        M = np.zeros((len(B.bones), 3, 3)); T = np.zeros((len(B.bones), 3))
        for i, b in enumerate(B.bones):
            R = self.R.get(b, np.eye(3))
            p = self.J[B.bhead[i]]
            if B.parent[i] < 0:
                M[i] = R; T[i] = p - R @ p
            else:
                Mp, Tp = M[B.parent[i]], T[B.parent[i]]
                M[i] = Mp @ R; T[i] = Mp @ (p - R @ p) + Tp
        return M, T

    def world(self, b, p):
        """Where a rest-space point carried by bone b ends up."""
        M, T = self.transforms()
        i = self.base.bidx[b]
        return M[i] @ p + T[i]

    def frame(self, b):
        M, T = self.transforms()
        return M[self.base.bidx[b]]

    def aim(self, b, direction, ref=None):
        """Rotate bone b so that its head->tail (or head->ref point) points along a world direction."""
        i = self.base.bidx[b]
        tgt = self.J[ref] if isinstance(ref, str) else (self.tail(b) if ref is None else ref)
        d_rest = tgt - self.head(b)
        p = self.base.parent[i]
        Mp = self.transforms()[0][p] if p >= 0 else np.eye(3)
        want = Mp.T @ np.asarray(direction, float)
        self.R[b] = rot_between(d_rest, want)

    def turn(self, b, axis_world, deg):
        """Extra rotation of bone b about a world-space axis through its head."""
        i = self.base.bidx[b]
        p = self.base.parent[i]
        Mp = self.transforms()[0][p] if p >= 0 else np.eye(3)
        Rl = Mp.T @ rot(axis_world, deg) @ Mp
        self.R[b] = Rl @ self.R.get(b, np.eye(3))

    def apply(self):
        M, T = self.transforms()
        W = self.base.W
        out = np.zeros_like(self.v)
        for i in range(len(self.base.bones)):
            w = W[:, i]
            nz = np.nonzero(w)[0]
            if len(nz):
                out[nz] += w[nz, None] * (self.v[nz] @ M[i].T + T[i])
        J = {}
        B = self.base
        for i, b in enumerate(B.bones):
            J[B.bhead[i]] = M[i] @ self.J[B.bhead[i]] + T[i]
            J[B.btail[i]] = M[i] @ self.J[B.btail[i]] + T[i]
        return out, J


# ---------------------------------------------------------------- the game skeleton
# Game bone -> MakeHuman bones whose weights it takes (fraction), and the joint at its head.
GAME = [
    ('root', None, None),
    ('hips', 'root', 'spine05'),
    ('spine', 'hips', 'spine04'),
    ('chest', 'spine', 'spine02'),
    ('neck', 'chest', 'neck01'),
    ('head', 'neck', 'head'),
    ('shL', 'chest', 'clavicle.L'), ('armL', 'shL', 'upperarm01.L'), ('foreL', 'armL', 'lowerarm01.L'), ('handL', 'foreL', 'wrist.L'),
    ('shR', 'chest', 'clavicle.R'), ('armR', 'shR', 'upperarm01.R'), ('foreR', 'armR', 'lowerarm01.R'), ('handR', 'foreR', 'wrist.R'),
    ('thighL', 'hips', 'upperleg01.L'), ('shinL', 'thighL', 'lowerleg01.L'), ('footL', 'shinL', 'foot.L'),
    ('thighR', 'hips', 'upperleg01.R'), ('shinR', 'thighR', 'lowerleg01.R'), ('footR', 'shinR', 'foot.R'),
]


def game_bone_of(mh):
    """Which game bone(s) a MakeHuman bone's weights go to: list of (game, fraction)."""
    s = mh[-2:] if mh[-2:] in ('.L', '.R') else ''
    S = s[1:] if s else ''
    n = mh[:-2] if s else mh
    if n in ('root', 'spine05', 'pelvis'):
        return [('hips', 1)]
    if n in ('spine04', 'spine03'):
        return [('spine', 1)]
    if n in ('spine02', 'spine01', 'breast'):
        return [('chest', 1)]
    if n.startswith('neck'):
        return [('neck', 1)]
    if n == 'clavicle':
        return [('sh' + S, 1)]
    if n == 'shoulder01':
        return [('sh' + S, 0.45), ('arm' + S, 0.55)]
    if n.startswith('upperarm'):
        return [('arm' + S, 1)]
    if n.startswith('lowerarm'):
        return [('fore' + S, 1)]
    if n in ('wrist',) or n.startswith('metacarpal') or n.startswith('finger'):
        return [('hand' + S, 1)]
    if n.startswith('upperleg'):
        return [('thigh' + S, 1)]
    if n.startswith('lowerleg'):
        return [('shin' + S, 1)]
    if n == 'foot' or n.startswith('toe'):
        return [('foot' + S, 1)]
    return [('head', 1)]   # head, jaw, eyes, tongue and every face bone


def game_weights(base, names):
    """(n_verts, n_game_bones) weights merged from the MakeHuman bones."""
    gi = {g: i for i, g in enumerate(names)}
    Mx = np.zeros((len(base.bones), len(names)), np.float32)
    for i, b in enumerate(base.bones):
        for g, f in game_bone_of(b):
            Mx[i, gi[g]] += f
    return base.W @ Mx


# ---------------------------------------------------------------- the shared rest pose
# Every character is re-posed to the rest pose the game's animations were authored on:
# arms hanging close to the body (palms in, thumbs forward), legs straight, then the hands
# are shaped (relaxed, gripping a weapon, clawed...).
ARM = np.array([0.055, -0.28, -0.02])
FORE = np.array([0.035, -0.26, 0.03])
HAND = np.array([0.012, -0.16, 0.012])
THIGH = np.array([0.012, -0.41, 0.008])
SHIN = np.array([0.0, -0.42, -0.012])

HANDS = {  # finger flexion (knuckle, middle, tip) and thumb (swing in, base, tip), degrees
    'relaxed': ((14, 22, 12), (12, 12, 8)),
    'open': ((4, 6, 2), (2, 4, 2)),
    'grip': ((62, 78, 38), (40, 20, 25)),
    'fist': ((85, 95, 55), (40, 30, 34)),
    'claw': ((28, 55, 50), (18, 20, 25)),
    'hold': ((40, 50, 30), (25, 15, 15)),
}


def unit(v):
    v = np.asarray(v, float)
    return v / np.linalg.norm(v)


def rest_pose(base, v, hands=('relaxed', 'relaxed'), arm_out=0.0):
    P = Pose(base, v)
    for s, S, hand in ((1, '.L', hands[0]), (-1, '.R', hands[1])):
        m = np.array([s, 1, 1])
        arm = ARM * m + np.array([arm_out * s, 0, 0])
        P.aim('upperarm01' + S, arm, ref='lowerarm01%s____head' % S)
        P.aim('lowerarm01' + S, FORE * m, ref='wrist%s____head' % S)
        P.aim('wrist' + S, HAND * m, ref='finger3-1%s____head' % S)
        # twist the forearm so the palm faces the thigh with the thumb forward
        wj = lambda j: P.world(j[0], P.J[j[1]])
        w = wj(('wrist' + S, 'wrist%s____head' % S))
        i1 = wj(('finger2-1' + S, 'finger2-1%s____head' % S))
        p1 = wj(('finger5-1' + S, 'finger5-1%s____head' % S))
        fdir = unit((i1 + p1) / 2 - w)
        across = unit(p1 - i1)
        palm = unit(np.cross(across, fdir)) * s
        want = np.array([-s, 0.0, 0.0])
        axis = unit(FORE * m)
        pp = palm - axis * np.dot(palm, axis); ww = want - axis * np.dot(want, axis)
        ang = np.degrees(np.arctan2(np.dot(np.cross(pp, ww), axis), np.dot(pp, ww)))
        P.turn('lowerarm01' + S, axis, ang * 0.5)
        P.turn('lowerarm02' + S, axis, ang * 0.5)
        P.aim('upperleg01' + S, THIGH * m, ref='lowerleg01%s____head' % S)
        P.aim('lowerleg01' + S, SHIN * m, ref='foot%s____head' % S)
        # feet flat: keep the sole level by re-aiming the foot along its own forward
        shape_hand(P, S, s, HANDS[hand] if isinstance(hand, str) else hand)
    return P


def shape_hand(P, S, s, spec):
    (k1, k2, k3), (t0, t1, t2) = spec
    wj = lambda b, j: P.world(b, P.J[j])
    w = wj('wrist' + S, 'wrist%s____head' % S)
    i1 = wj('finger2-1' + S, 'finger2-1%s____head' % S)
    p1 = wj('finger5-1' + S, 'finger5-1%s____head' % S)
    fdir = unit((i1 + p1) / 2 - w)
    across = unit(p1 - i1)
    palm = unit(np.cross(across, fdir)) * s
    for f in range(2, 6):
        b1 = 'finger%d-1%s' % (f, S)
        axis = unit(np.cross(unit(wj(b1, '%s____tail' % b1) - wj(b1, '%s____head' % b1)), palm))
        for k, ang in zip((1, 2, 3), (k1, k2, k3)):
            P.turn('finger%d-%d%s' % (f, k, S), axis, ang * (1.0 + 0.06 * (f - 2)))
    # thumb: swing across the palm, then flex its two joints about one axis
    P.turn('finger1-1' + S, fdir, -t0 * s)
    b2 = 'finger1-2' + S
    axis = unit(np.cross(unit(wj(b2, '%s____tail' % b2) - wj(b2, '%s____head' % b2)), palm))
    for k, ang in ((2, t1), (3, t2)):
        P.turn('finger1-%d%s' % (k, S), axis, ang)
    return palm
