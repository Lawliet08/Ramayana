# Creatures with their own skeletons: birds (owl, crow), the horse, and the Makara.
# Each builder returns the same dict shape as build_models.build_humanoid.
import bpy, bmesh, math, random
from mathutils import Vector, Matrix, Euler
from lib import V, lerp, clamp, smooth, link, select_only, reset, Builder, ellipsoid, tube, lathe, box, cone, torus, slab, frame, SLOTS
import humanoid as H


def three(v):
    return (v.x, v.z, -v.y)


def skin_body(pts, rad, edges, root=0, levels=1, decimate=None):
    me = bpy.data.meshes.new('body')
    me.from_pydata([tuple(p) for p in pts], edges, [])
    ob = link('body', me)
    ob.modifiers.new('skin', 'SKIN')
    for i, r in enumerate(rad):
        me.skin_vertices[0].data[i].radius = r if isinstance(r, tuple) else (r, r)
    me.skin_vertices[0].data[root].use_root = True
    sub = ob.modifiers.new('sub', 'SUBSURF'); sub.levels = levels
    select_only(ob)
    bpy.ops.object.modifier_apply(modifier='skin')
    bpy.ops.object.modifier_apply(modifier='sub')
    if decimate:
        d = ob.modifiers.new('dec', 'DECIMATE'); d.ratio = decimate
        bpy.ops.object.modifier_apply(modifier='dec')
    for p in me.polygons:
        p.use_smooth = True
    return ob


def finish(defs, body, Bd, colors, pts=None, slot_fn=None, glow=1.6, floats=False, extra_props=None):
    """Weights the body to the armature, joins accessories and returns model data."""
    import build_models as BM
    arm = H.make_armature(defs)
    if slot_fn:
        for poly in body.data.polygons:
            poly.material_index = SLOTS.index(slot_fn(poly.center))
    select_only(body, arm, active=arm)
    bpy.ops.object.parent_set(type='ARMATURE_AUTO')
    names = [d[0] for d in defs]
    acc = Bd.to_object('acc')
    for nm in names:
        if nm not in body.vertex_groups:
            body.vertex_groups.new(name=nm)
    body.parent = None
    for m in list(body.modifiers):
        body.modifiers.remove(m)
    select_only(body, acc, active=body)
    bpy.ops.object.join()
    data = BM.mesh_data(body, names)
    bones = [[n, names.index(p) if p else -1] + [round(c, 5) for c in three(h)] for (n, p, h, t) in defs]
    hb = dict((d[0], d[2]) for d in defs)
    P = {}
    for k, (bn, pos) in (pts or {}).items():
        P[k] = [bn, *three(pos - hb[bn])]
    top = max(p[1] for p in data['P'])
    return dict(kind='creature', bones=bones, mesh=data, props=extra_props or [], pts=P, height=round(top, 4), colors=colors, glow=glow, floats=floats)


# ------------------------------------------------------------------ birds
def bird(kind):
    reset()
    owl = kind == 'owl'
    s = 1.0
    defs = [('root', None, V(0, 0, 0), V(0, 0, 0.05)),
            ('hips', 'root', V(0, -0.02, 0.1), V(0, 0.03, 0.22) if owl else V(0, 0.06, 0.17)),
            ('neck', 'hips', V(0, 0.03, 0.22) if owl else V(0, 0.06, 0.17), V(0, 0.035, 0.26) if owl else V(0, 0.09, 0.2)),
            ('head', 'neck', V(0, 0.035, 0.26) if owl else V(0, 0.09, 0.2), V(0, 0.04, 0.36) if owl else V(0, 0.13, 0.25)),
            ('tail', 'hips', V(0, -0.03, 0.1), V(0, -0.12, 0.04) if owl else V(0, -0.16, 0.08))]
    for S, sg in (('L', 1), ('R', -1)):
        r0 = V(0.055 * sg, 0.02, 0.19 if owl else 0.15)
        m = r0 + V(0.17 * sg, -0.02, 0.0)
        t = m + V(0.2 * sg, -0.06, 0.0)
        defs += [('wing1' + S, 'hips', r0, m), ('wing2' + S, 'wing1' + S, m, t), ('leg' + S, 'hips', V(0.03 * sg, 0.0, 0.09), V(0.03 * sg, 0.01, 0.0))]
    J = {d[0]: (d[2], d[3]) for d in defs}
    # body
    pts = [V(0, -0.04, 0.09), V(0, 0.0, 0.15) if owl else V(0, 0.02, 0.13), V(0, 0.03, 0.22) if owl else V(0, 0.07, 0.17)]
    rad = [(0.05, 0.05), (0.075, 0.07) if owl else (0.055, 0.05), (0.055, 0.05) if owl else (0.035, 0.035)]
    body = skin_body(pts, rad, [(0, 1), (1, 2)], root=1)
    names = [d[0] for d in defs]
    Bd = Builder(names)
    hc = J['head'][0] + (V(0, 0.0, 0.055) if owl else V(0, 0.02, 0.028))
    hr = (0.065, 0.058, 0.06) if owl else (0.035, 0.042, 0.034)
    Bd.add(*ellipsoid(hc, hr, 12, 8), 'cloth', {'head': 1})
    if owl:
        # facial disc, eyes, beak, ear tufts
        Bd.add(*ellipsoid(hc + V(0, 0.035, -0.004), (0.058, 0.02, 0.05), 12, 6), 'cloth2', {'head': 1})
        for sg in (1, -1):
            Bd.add(*ellipsoid(hc + V(0.024 * sg, 0.052, 0.008), (0.016, 0.008, 0.016), 8, 5), 'glow', {'head': 1})
            Bd.add(*ellipsoid(hc + V(0.024 * sg, 0.058, 0.008), (0.007, 0.004, 0.009), 6, 4), 'eye', {'head': 1})
            Bd.add(*cone(hc + V(0.04 * sg, 0.0, 0.045), hc + V(0.055 * sg, -0.01, 0.09), 0.014, 4), 'cloth', {'head': 1})
        Bd.add(*cone(hc + V(0, 0.05, -0.012), hc + V(0, 0.064, -0.035), 0.009, 4), 'gold', {'head': 1})
    else:
        for sg in (1, -1):
            Bd.add(*ellipsoid(hc + V(0.022 * sg, 0.018, 0.01), (0.006, 0.006, 0.006), 6, 4), 'eye', {'head': 1})
        Bd.add(*cone(hc + V(0, 0.03, -0.002), hc + V(0, 0.085, -0.012), 0.013, 5), 'dark', {'head': 1})
    # wings: feathered slabs over the wing bones
    for S, sg in (('L', 1), ('R', -1)):
        r0, m = J['wing1' + S]
        t = J['wing2' + S][1]
        rows = []
        for i in range(4):
            k = i / 3
            row = []
            for j in range(7):
                u = j / 6
                p = lerp(r0, m, u * 2) if u < 0.5 else lerp(m, t, (u - 0.5) * 2)
                chord = (0.11 if owl else 0.08) * (1 - 0.65 * u ** 1.5) * (1 + 0.15 * math.sin(j * 2.3) * k)
                row.append(p + V(0, -chord * k, -0.004 * k))
            rows.append(row)

        def ww(p, S=S, r0=r0, m=m):
            d = abs(p.x) - abs(r0.x)
            span = abs(m.x - r0.x)
            if d < span * 0.15:
                return {'hips': 1 - d / (span * 0.15) if d > 0 else 1, 'wing1' + S: max(0, d / (span * 0.15))}
            if d < span:
                return {'wing1' + S: 1}
            k = clamp((d - span) / (span * 0.3), 0, 1)
            return {'wing1' + S: 1 - k, 'wing2' + S: k}
        Bd.add(*slab(rows, 0.012), 'cloth', ww)
        # legs and talons
        l0, l1 = J['leg' + S]
        Bd.add(*tube([l0, l1], [0.012, 0.008], segs=5), 'gold' if owl else 'dark', {'leg' + S: 1})
        for k in (-1, 0, 1):
            Bd.add(*cone(l1, l1 + V(0.015 * k, 0.03, -0.005), 0.005, 4), 'dark', {'leg' + S: 1})
    # tail fan
    t0, t1 = J['tail']
    rows = [[t0 + V((j - 2) * 0.02, 0, 0) for j in range(5)], [t1 + V((j - 2) * (0.035 if owl else 0.03), 0, 0) for j in range(5)]]
    Bd.add(*slab(rows, 0.01), 'cloth', lambda p: {'tail': 1})
    if owl:
        # chest speckles
        rnd = random.Random(2)
        for k in range(10):
            p = V(rnd.uniform(-0.04, 0.04), 0.06, rnd.uniform(0.1, 0.2))
            Bd.add(*ellipsoid(p, (0.008, 0.004, 0.006), 5, 3), 'dark', {'hips': 1})
    colors = dict(cloth='#6a5236', cloth2='#c8b090', glow='#ffb020', eye='#100804', gold='#c8a060', dark='#2a2018') if owl else \
        dict(cloth='#14121a', dark='#2a2830', eye='#d8d0c0')
    return finish(defs, body, Bd, colors, pts={'eyes': ('head', hc + V(0, 0.05, 0))}, slot_fn=lambda c: 'cloth2' if owl and (-c.y) > 0.03 and c.z > 0.1 else 'cloth', glow=1.4)


# ------------------------------------------------------------------ horse
def horse(kind='white'):
    reset()
    hip, sho = V(0, -0.5, 1.12), V(0, 0.45, 1.18)
    defs = [('root', None, V(0, 0, 0), V(0, 0, 0.2)),
            ('hips', 'root', hip, lerp(hip, sho, 0.5)), ('chest', 'hips', lerp(hip, sho, 0.5), sho),
            ('neck', 'chest', sho, sho + V(0, 0.22, 0.45)), ('head', 'neck', sho + V(0, 0.22, 0.45), sho + V(0, 0.55, 0.25)),
            ('tail', 'hips', hip + V(0, -0.12, 0.05), hip + V(0, -0.35, -0.4))]
    for S, sg in (('L', 1), ('R', -1)):
        fs = sho + V(0.16 * sg, -0.02, -0.16)
        hs = hip + V(0.15 * sg, 0.02, -0.1)
        defs += [('fthigh' + S, 'chest', fs, fs + V(0, 0.02, -0.42)), ('fshin' + S, 'fthigh' + S, fs + V(0, 0.02, -0.42), fs + V(0, 0.0, -0.85)), ('fhoof' + S, 'fshin' + S, fs + V(0, 0.0, -0.85), fs + V(0, 0.04, -0.98)),
                 ('bthigh' + S, 'hips', hs, hs + V(0, 0.12, -0.42)), ('bshin' + S, 'bthigh' + S, hs + V(0, 0.12, -0.42), hs + V(0, -0.06, -0.78)), ('bhoof' + S, 'bshin' + S, hs + V(0, -0.06, -0.78), hs + V(0, -0.02, -0.98))]
    J = {d[0]: (d[2], d[3]) for d in defs}
    pts, rad, edges = [], [], []

    def P(p, r):
        pts.append(p); rad.append(r); return len(pts) - 1
    a = P(hip + V(0, -0.1, 0.02), (0.27, 0.29)); b = P(lerp(hip, sho, 0.5) + V(0, 0, -0.03), (0.3, 0.33)); c = P(sho + V(0, 0.04, -0.03), (0.27, 0.32))
    n1 = P(sho + V(0, 0.14, 0.24), (0.14, 0.2)); n2 = P(sho + V(0, 0.22, 0.45), (0.1, 0.13)); h1 = P(sho + V(0, 0.38, 0.39), (0.085, 0.11)); h2 = P(sho + V(0, 0.57, 0.24), (0.065, 0.075))
    edges += [(a, b), (b, c), (c, n1), (n1, n2), (n2, h1), (h1, h2)]
    for S, sg in (('L', 1), ('R', -1)):
        f0, f1 = J['fthigh' + S]; _, f2 = J['fshin' + S]; _, f3 = J['fhoof' + S]
        b0, b1 = J['bthigh' + S]; _, b2 = J['bshin' + S]; _, b3 = J['bhoof' + S]
        i0 = P(f0, 0.15); i1 = P(f1, 0.07); i2 = P(f2, 0.045); i3 = P(f3 + V(0, -0.01, 0.03), 0.055)
        edges += [(c, i0), (i0, i1), (i1, i2), (i2, i3)]
        j0 = P(b0, 0.19); j1 = P(b1, 0.09); j2 = P(b2, 0.048); j3 = P(b3 + V(0, -0.01, 0.03), 0.055)
        edges += [(a, j0), (j0, j1), (j1, j2), (j2, j3)]
    body = skin_body(pts, rad, edges, root=b, decimate=0.7)
    names = [d[0] for d in defs]
    Bd = Builder(names)
    hc = sho + V(0, 0.45, 0.35)
    for sg in (1, -1):
        Bd.add(*cone(hc + V(0.05 * sg, -0.07, 0.07), hc + V(0.07 * sg, -0.1, 0.18), 0.028, 4), 'skin', {'head': 1})
        Bd.add(*ellipsoid(hc + V(0.078 * sg, 0.02, 0.0), (0.014, 0.02, 0.016), 6, 4), 'eye', {'head': 1})
    # mane and tail
    rnd = random.Random(4)
    for k in range(9):
        t = k / 8
        p = lerp(sho + V(0, -0.02, 0.18), sho + V(0, 0.3, 0.55), t)
        Bd.add(*tube([p, p + V(0.05, -0.06, -0.08), p + V(0.08, -0.08, -0.2 - rnd.uniform(0, 0.08))], [0.035, 0.03, 0.005], segs=5, flat=(0.5, 1)), 'hair', {'neck': 0.7, 'chest': 0.3} if t < 0.3 else {'neck': 1})
    t0, t1 = J['tail']
    for k in range(5):
        Bd.add(*tube([t0, lerp(t0, t1, 0.5) + V((k - 2) * 0.03, -0.04, 0), t1 + V((k - 2) * 0.05, -0.06, -0.15)], [0.04, 0.035, 0.004], segs=5), 'hair', {'tail': 1})
    # caparison: saddle cloth, gold trim, plume
    sc = lerp(hip, sho, 0.55) + V(0, 0, 0.24)
    rows = []
    for i in range(5):
        row = []
        for j in range(7):
            a2 = math.pi * (0.05 + 0.9 * j / 6)
            row.append(sc + V(math.cos(a2) * 0.34 * (1 + 0.05 * i), (i - 2) * 0.16, math.sin(a2) * 0.1 - 0.36 * (1 - math.sin(a2)) + 0.06))
        rows.append(row)
    Bd.add(*slab(rows, 0.02), 'cloth', {'hips': 0.4, 'chest': 0.6})
    Bd.add(*ellipsoid(sc + V(0, 0.05, 0.15), (0.17, 0.24, 0.06), 10, 5), 'accent', {'hips': 0.4, 'chest': 0.6})
    Bd.add(*tube([hc + V(0, -0.08, 0.1), hc + V(0, -0.1, 0.28), hc + V(0, -0.18, 0.38)], [0.02, 0.04, 0.01], segs=6), 'accent', {'head': 1})
    Bd.add(*torus(sho + V(0, 0.2, 0.33), 1.0, 0.02, 14, 4, rot=Euler((0.9, 0, 0)), scale=(0.11, 0.12, 1)), 'gold', {'neck': 1})
    colors = dict(skin='#e8e4dc', hair='#f4f0ea', eye='#100c0a', cloth='#c8a040', accent='#3a58b8', gold='#e0c060', dark='#2a2420') if kind == 'white' else \
        dict(skin='#5a3a24', hair='#1a120c', eye='#100c0a', cloth='#8a2a20', accent='#c8a040', gold='#c8a040', dark='#1a120c')
    return finish(defs, body, Bd, colors, pts={'saddle': ('hips', sc + V(0, 0.05, 0.08))}, slot_fn=lambda c: 'dark' if c.z < 0.12 else 'skin')


# ------------------------------------------------------------------ makara
def makara():
    reset()
    n = 8
    spine = [V(0, 1.2 - i * 0.55, 1.2 - i * 0.06) for i in range(n + 1)]
    defs = [('root', None, V(0, 0, 0), V(0, 0, 0.3)), ('hips', 'root', spine[0], spine[1])]
    for i in range(1, n):
        defs.append(('sp%d' % i, 'hips' if i == 1 else 'sp%d' % (i - 1), spine[i], spine[i + 1]))
    hb = spine[0]
    defs += [('neck', 'hips', hb, hb + V(0, 0.5, 0.25)), ('head', 'neck', hb + V(0, 0.5, 0.25), hb + V(0, 1.4, 0.3)),
             ('jaw', 'head', hb + V(0, 0.55, 0.05), hb + V(0, 1.35, -0.05)),
             ('trunk1', 'head', hb + V(0, 1.4, 0.3), hb + V(0, 1.75, 0.5)), ('trunk2', 'trunk1', hb + V(0, 1.75, 0.5), hb + V(0, 1.8, 0.9))]
    for S, sg in (('L', 1), ('R', -1)):
        defs += [('fin' + S, 'hips', spine[1] + V(0.35 * sg, 0, -0.25), spine[1] + V(0.9 * sg, -0.3, -0.45))]
    J = {d[0]: (d[2], d[3]) for d in defs}
    pts, rad = [], []
    for i, p in enumerate(spine):
        k = i / n
        r = 0.55 * (1 - k) ** 0.7 + 0.06
        pts.append(p); rad.append((r * 1.05, r * 0.85))
    h0 = len(pts); pts.append(hb + V(0, 0.5, 0.22)); rad.append((0.5, 0.42))
    h1 = len(pts); pts.append(hb + V(0, 1.0, 0.28)); rad.append((0.38, 0.28))
    h2 = len(pts); pts.append(hb + V(0, 1.42, 0.3)); rad.append((0.2, 0.15))
    edges = [(i, i + 1) for i in range(n)] + [(0, h0), (h0, h1), (h1, h2)]
    body = skin_body(pts, rad, edges, root=0, decimate=0.75)
    names = [d[0] for d in defs]
    Bd = Builder(names)
    # lower jaw with teeth
    j0, j1 = J['jaw']
    Bd.add(*tube([j0, lerp(j0, j1, 0.5) + V(0, 0, -0.05), j1], [0.32, 0.26, 0.12], segs=10, flat=(1.0, 0.4)), 'skin', {'jaw': 1})
    for k in range(9):
        t = 0.15 + 0.8 * k / 8
        for sg in (1, -1):
            p = lerp(j0, j1, t) + V(0.22 * (1 - t * 0.6) * sg, 0, 0.06)
            Bd.add(*cone(p, p + V(0, 0, 0.11 * (1 - t * 0.4)), 0.03, 4), 'white', {'jaw': 1})
            q = lerp(hb + V(0, 0.55, 0.12), hb + V(0, 1.38, 0.2), t) + V(0.22 * (1 - t * 0.6) * sg, 0, -0.02)
            Bd.add(*cone(q, q + V(0, 0, -0.1 * (1 - t * 0.4)), 0.03, 4), 'white', {'head': 1})
    # mouth interior
    Bd.add(*ellipsoid(hb + V(0, 0.95, 0.12), (0.28, 0.42, 0.06), 10, 5), 'accent', {'jaw': 0.5, 'head': 0.5})
    # eyes, horns/crest, trunk
    for sg in (1, -1):
        e = hb + V(0.33 * sg, 0.72, 0.45)
        Bd.add(*ellipsoid(e, (0.08, 0.09, 0.07), 8, 6), 'glow', {'head': 1})
        Bd.add(*tube([hb + V(0.25 * sg, 0.5, 0.55), hb + V(0.4 * sg, 0.25, 0.95), hb + V(0.45 * sg, -0.15, 1.15)], [0.08, 0.05, 0.005], segs=6), 'gold', {'head': 1})
    t0 = J['trunk1'][0]; t1 = J['trunk2'][0]; t2 = J['trunk2'][1]
    Bd.add(*tube([t0, t1, lerp(t1, t2, 0.6) + V(0, 0.08, 0), t2 + V(0, -0.1, 0.12)], [0.14, 0.1, 0.07, 0.04], segs=8),
           'skin', lambda p: {'trunk1': 1} if (p - t0).length < (t1 - t0).length * 0.8 else {'trunk2': 1})
    # dorsal spines and side fins
    for i in range(1, n):
        p = spine[i] + V(0, 0, 0.55 * (1 - i / n) ** 0.7)
        bn = 'sp%d' % i
        Bd.add(*cone(p - V(0, 0, 0.08), p + V(0, -0.2, 0.35 * (1 - i / n) + 0.1), 0.09 * (1 - i / n) + 0.03, 4), 'gold', {bn: 1}, smooth=False)
    for S, sg in (('L', 1), ('R', -1)):
        f0, f1 = J['fin' + S]
        rows = [[f0 + V(0, 0.1, 0), f0, f0 + V(0, -0.14, 0)], [lerp(f0, f1, 0.5) + V(0, 0.02, 0), lerp(f0, f1, 0.5) + V(0, -0.08, 0), lerp(f0, f1, 0.5) + V(0, -0.2, 0.02)], [f1 + V(0, -0.1, 0), f1 + V(0, -0.16, 0), f1 + V(0, -0.26, 0.03)]]
        Bd.add(*slab(rows, 0.03), 'cloth', {'fin' + S: 1})
    # tail fan
    te = spine[-1]
    rows = [[te + V(-0.08, 0, 0), te + V(0, 0.02, 0), te + V(0.08, 0, 0)], [te + V(-0.6, -0.55, 0.25), te + V(0, -0.3, 0.05), te + V(0.6, -0.55, 0.25)]]
    Bd.add(*slab(rows, 0.04), 'cloth', {'sp%d' % (n - 1): 1})
    # scale plates along the back
    rnd = random.Random(8)
    for i in range(60):
        k = rnd.random() * 0.85
        p = lerp(spine[0], spine[-1], k)
        a = rnd.uniform(-1.2, 1.2)
        r = (0.55 * (1 - k) ** 0.7 + 0.06)
        q = p + V(math.sin(a) * r * 1.0, 0, math.cos(a) * r * 0.85)
        bi = min(n - 1, int(k * n)) or 0
        Bd.add(*ellipsoid(q, (0.07, 0.09, 0.03), 6, 3, rot=Euler((0.0, -a, 0))), 'gold', {('hips' if bi == 0 else 'sp%d' % bi): 1})
    colors = dict(skin='#2a6a68', cloth='#3a8a7a', gold='#c8a040', white='#f0e8d0', glow='#ffd040', accent='#6a1a2a', dark='#14302e', eye='#100c0a')

    def slot(c):
        return 'dark' if c.z < spine[0].z - 0.25 else 'skin'
    return finish(defs, body, Bd, colors, pts={'mouth': ('head', hb + V(0, 1.0, 0.2))}, slot_fn=slot, glow=2.0)


CREATURES = {'owl': lambda: bird('owl'), 'crow': lambda: bird('crow'), 'horse': lambda: horse('white'), 'horse_brown': lambda: horse('brown'), 'makara': makara}
