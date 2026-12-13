# Humanoid characters: a skin-modifier body, a sculpted head, clothes and props,
# all weighted to one shared skeleton so every animation plays on every character.
import bpy, bmesh, math, random
from mathutils import Vector, Matrix, Euler
from lib import V, lerp, clamp, smooth, link, select_only, Builder, ellipsoid, tube, lathe, box, cone, torus, slab, transform, frame, SLOTS

CORE = ['root', 'hips', 'spine', 'chest', 'neck', 'head',
        'shL', 'armL', 'foreL', 'handL', 'shR', 'armR', 'foreR', 'handR',
        'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR']

DEFAULTS = dict(leg=1.0, torso=1.0, arm=1.0, shoulders=1.0, hipw=1.0, head=1.0, headw=1.0, neck=1.0, neckr=1.0,
                bulk=1.0, muscle=1.0, belly=1.0, waist=1.0, chestw=1.0, female=False, legs=True,
                upper='bare', lower='dhoti', shoes=False, hair='topknot', beard=None, mustache=False, brows=True,
                cloak=False, hood=False, arms2=False, wings=None, tail=False, claws=False, horns=None, tusks=False,
                crown=None, bandage=False, gem=False, thread=False, sash=False, belt=None, armlets=False, bracelets=False,
                necklace=False, garland=None, earrings=False, armor=False, pleat=None, skirt=None, kurta=False,
                quiver=False, weapon=None, weapon2=None, eyes='eye', pointy_ears=False, cracks=0, puffs=False, feather=False,
                tilak=None, bindi=False, ears=True, wrap=False)


def joints(sp):
    L, T, A, SW, HW, HS, NK = sp['leg'], sp['torso'], sp['arm'], sp['shoulders'], sp['hipw'], sp['head'], sp['neck']
    J = {}
    ankle_z, foot_h = 0.085, 1.0
    hip_z = ankle_z + 0.83 * L
    J['pelvis'] = V(0, 0, hip_z + 0.035)
    J['navel'] = J['pelvis'] + V(0, 0, 0.17) * T
    J['chest'] = J['navel'] + V(0, 0, 0.18) * T
    J['neck'] = J['chest'] + V(0, 0, 0.21) * T
    J['head'] = J['neck'] + V(0, 0.01, 0.085) * NK
    J['headTop'] = J['head'] + V(0, 0, 0.24) * HS
    for s, S in ((1, 'L'), (-1, 'R')):
        J['clav' + S] = J['chest'] + V(0.05 * s, 0, 0.16) * T
        J['shoulder' + S] = J['clav' + S] + V(0.14 * s, 0, 0) * SW
        J['elbow' + S] = J['shoulder' + S] + V(0.055 * s, -0.02, -0.28) * A
        J['wrist' + S] = J['elbow' + S] + V(0.035 * s, 0.03, -0.26) * A
        J['hand' + S] = J['wrist' + S] + V(0.012 * s, 0.005, -0.16) * A
        J['hip' + S] = V(0.095 * s * HW, 0, hip_z)
        J['knee' + S] = J['hip' + S] + V(0.008 * s, 0.01, -0.41) * L
        J['ankle' + S] = J['knee' + S] + V(0.004 * s, -0.02, -0.42) * L
        J['toe' + S] = J['ankle' + S] + V(0.01 * s, 0.14, -0.055) * foot_h
        # second pair of arms (lower, a little behind)
        J['shoulder2' + S] = J['shoulder' + S] + V(-0.01 * s, -0.04, -0.13) * T
        J['elbow2' + S] = J['shoulder2' + S] + V(0.1 * s, 0.02, -0.25) * A
        J['wrist2' + S] = J['elbow2' + S] + V(0.06 * s, 0.05, -0.24) * A
        J['hand2' + S] = J['wrist2' + S] + V(0.015 * s, 0.005, -0.15) * A
        J['wingRoot' + S] = J['chest'] + V(0.07 * s, -0.12, 0.12) * T
        J['wingTip' + S] = J['wingRoot' + S] + V(0.55 * s, -0.2, 0.35)
    # cloak / hair helper joints (behind the body)
    J['capeTop'] = J['chest'] + V(0, -0.14, 0.12) * T
    J['capeMid'] = J['capeTop'] + V(0, -0.06, -0.55)
    J['capeBot'] = J['capeMid'] + V(0, -0.06, -0.55)
    J['hairTop'] = J['head'] + V(0, -0.1, 0.05) * HS
    J['hairMid'] = J['hairTop'] + V(0, -0.04, -0.25)
    J['hairBot'] = J['hairMid'] + V(0, -0.02, -0.25)
    J['tailMid'] = J['pelvis'] + V(0, -0.02, -0.4)
    J['tailBot'] = J['tailMid'] + V(0, -0.04, -0.45)
    return J


def bone_defs(J, sp):
    d = [('root', None, V(0, 0, 0), V(0, 0, 0.25)),
         ('hips', 'root', J['pelvis'], J['navel']), ('spine', 'hips', J['navel'], J['chest']),
         ('chest', 'spine', J['chest'], J['neck']), ('neck', 'chest', J['neck'], J['head']), ('head', 'neck', J['head'], J['headTop'])]
    for S in 'LR':
        d += [('sh' + S, 'chest', J['clav' + S], J['shoulder' + S]), ('arm' + S, 'sh' + S, J['shoulder' + S], J['elbow' + S]),
              ('fore' + S, 'arm' + S, J['elbow' + S], J['wrist' + S]), ('hand' + S, 'fore' + S, J['wrist' + S], J['hand' + S])]
    for S in 'LR':
        d += [('thigh' + S, 'hips', J['hip' + S], J['knee' + S]), ('shin' + S, 'thigh' + S, J['knee' + S], J['ankle' + S]),
              ('foot' + S, 'shin' + S, J['ankle' + S], J['toe' + S])]
    extra = []
    if sp['arms2']:
        for S in 'LR':
            extra += [('arm2' + S, 'chest', J['shoulder2' + S], J['elbow2' + S]), ('fore2' + S, 'arm2' + S, J['elbow2' + S], J['wrist2' + S]),
                      ('hand2' + S, 'fore2' + S, J['wrist2' + S], J['hand2' + S])]
    if sp['cloak']:
        extra += [('capeA', 'chest', J['capeTop'], J['capeMid']), ('capeB', 'capeA', J['capeMid'], J['capeBot'])]
    if sp['hair'] in ('long', 'wild', 'braid', 'ponytail', 'jata'):
        extra += [('hairA', 'head', J['hairTop'], J['hairMid']), ('hairB', 'hairA', J['hairMid'], J['hairBot'])]
    if sp['wings']:
        for S in 'LR':
            extra += [('wing' + S, 'chest', J['wingRoot' + S], J['wingTip' + S])]
    if not sp['legs']:
        extra += [('tailA', 'hips', J['pelvis'], J['tailMid']), ('tailB', 'tailA', J['tailMid'], J['tailBot'])]
    return d, extra


def make_armature(defs, legs=True):
    arm = bpy.data.armatures.new('rig')
    ao = bpy.data.objects.new('rig', arm)
    bpy.context.scene.collection.objects.link(ao)
    select_only(ao)
    bpy.ops.object.mode_set(mode='EDIT')
    for (n, p, h, t) in defs:
        e = arm.edit_bones.new(n)
        e.head, e.tail = h, t
        if p:
            e.parent = arm.edit_bones[p]
        e.use_deform = n != 'root' and (legs or not (n.startswith('thigh') or n.startswith('shin') or n.startswith('foot')))
    bpy.ops.object.mode_set(mode='OBJECT')
    return ao


# ---------------------------------------------------------------- body
def body_object(J, sp):
    B, M, f = sp['bulk'], sp['muscle'], sp['female']
    pts, rad, edges = [], [], []

    def P(p, rx, ry=None):
        pts.append(p.copy()); rad.append((rx, ry if ry is not None else rx)); return len(pts) - 1

    def chain(ids):
        for a, b in zip(ids, ids[1:]):
            edges.append((a, b))
    hw, cw, waist, belly = sp['hipw'], sp['chestw'], sp['waist'], sp['belly']
    dh = sp['lower'] == 'dhoti'
    pel = P(J['pelvis'] + V(0, 0, -0.01), 0.128 * B * hw * (1.12 if f else 1) * (1.08 if dh else 1), 0.098 * B * max(1, belly * 0.92))
    bel = P(lerp(J['pelvis'], J['chest'], 0.5) + V(0, 0.012 * (belly - 1), 0), 0.112 * B * waist * (0.9 if f else 1) * max(1, belly * 0.85), 0.09 * B * belly)
    che = P(J['chest'] + V(0, 0.006 + (0.014 if f else 0), 0.025), 0.142 * B * cw * (0.92 if f else 1) * M ** 0.4, 0.098 * B * (1.1 if f else 1) * M ** 0.3)
    upc = P(lerp(J['chest'], J['neck'], 0.64) + V(0, 0.0, 0), 0.15 * B * cw * sp['shoulders'] ** 0.4 * (0.88 if f else 1) * M ** 0.4, 0.088 * B * M ** 0.3)
    nkb = P(J['neck'] + V(0, 0.004, 0.0), 0.056 * sp['neckr'] * (0.85 if f else 1) * M ** 0.3)
    nkt = P(J['head'] + V(0, 0.008, 0.035), 0.047 * sp['neckr'] * (0.85 if f else 1))
    chain([pel, bel, che, upc, nkb, nkt])
    am = M ** 0.8 * B ** 0.5 * (0.82 if f else 1)
    for s, S in ((1, 'L'), (-1, 'R')):
        for sfx in (('',) + (('2',) if sp['arms2'] else ())):
            if sfx == '':
                root, sh = upc, P(J['shoulder' + S], 0.058 * am, 0.062 * am)
            else:
                root, sh = che, P(J['shoulder2' + S], 0.05 * am)
            ua = P(lerp(J['shoulder' + sfx + S], J['elbow' + sfx + S], 0.45), 0.052 * am)
            el = P(J['elbow' + sfx + S], 0.039 * am ** 0.8)
            fa = P(lerp(J['elbow' + sfx + S], J['wrist' + sfx + S], 0.33), 0.043 * am ** 0.8)
            wr = P(J['wrist' + sfx + S], 0.029 * am ** 0.6, 0.032 * am ** 0.6)
            palm = P(lerp(J['wrist' + sfx + S], J['hand' + sfx + S], 0.42), 0.02 * am ** 0.5, 0.041 * am ** 0.5)
            tip = P(J['hand' + sfx + S], 0.015 * am ** 0.5, 0.033 * am ** 0.5)
            th = P(lerp(J['wrist' + sfx + S], J['hand' + sfx + S], 0.15) + V(-0.008 * s, 0.05, -0.045) * sp['arm'], 0.013 * am ** 0.5)
            edges.append((root, sh)); chain([sh, ua, el, fa, wr, palm, tip]); edges.append((wr, th))
        if sp['legs']:
            lm = B * (1.25 if dh else 1) * (1.05 if f else 1)
            hp = P(J['hip' + S], 0.088 * lm)
            tg = P(lerp(J['hip' + S], J['knee' + S], 0.45), 0.077 * lm)
            kn = P(J['knee' + S], 0.05 * B ** 0.7 * (1.45 if dh else 1))
            ca = P(lerp(J['knee' + S], J['ankle' + S], 0.3), 0.056 * B ** 0.8 * (1.12 if dh else 1))
            an = P(J['ankle' + S], 0.034 * B ** 0.5)
            toe = P(J['toe' + S], 0.03 * B ** 0.5, 0.027)
            edges.append((pel, hp)); chain([hp, tg, kn, ca, an, toe])
    if not sp['legs']:
        t1 = P(J['tailMid'], 0.1 * B); t2 = P(J['tailBot'], 0.035 * B)
        chain([pel, t1, t2])
    me = bpy.data.meshes.new('body')
    me.from_pydata([tuple(p) for p in pts], edges, [])
    ob = link('body', me)
    ob.modifiers.new('skin', 'SKIN')
    for i, r in enumerate(rad):
        me.skin_vertices[0].data[i].radius = r
    me.skin_vertices[0].data[pel].use_root = True
    sub = ob.modifiers.new('sub', 'SUBSURF'); sub.levels = 1; sub.render_levels = 1
    select_only(ob)
    bpy.ops.object.modifier_apply(modifier='skin')
    bpy.ops.object.modifier_apply(modifier='sub')
    dec = ob.modifiers.new('dec', 'DECIMATE'); dec.ratio = 0.62
    bpy.ops.object.modifier_apply(modifier='dec')
    for p in me.polygons:
        p.use_smooth = True
    return ob


def seg_param(p, h, t):
    d = t - h
    L2 = d.length_squared or 1e-9
    k = clamp((p - h).dot(d) / L2, 0, 1)
    return k, (h + d * k - p).length


def body_materials(ob, defs, J, sp):
    up, lo = sp['upper'], sp['lower']
    covered_up = up in ('shirt', 'robe', 'kurta', 'blouse', 'armor', 'coat')
    for poly in ob.data.polygons:
        c = poly.center
        best, bd, bk = None, 9, 0
        for (n, p, h, t) in defs:
            if n == 'root':
                continue
            k, d = seg_param(c, h, t)
            if d < bd:
                best, bd, bk = n, d, k
        n, k = best, bk
        slot = 'skin'
        if n == 'hips' or (n == 'spine' and k < 0.25 and lo in ('dhoti', 'pants', 'skirt', 'loin')):
            slot = 'cloth' if lo in ('dhoti', 'pants', 'skirt', 'loin', 'robe') else ('cloth2' if covered_up else 'skin')
            if lo == 'none' and covered_up:
                slot = 'cloth2'
        elif n in ('spine', 'chest'):
            if covered_up and not (up == 'blouse' and n == 'spine' and k < 0.75):
                slot = 'cloth2'
            if sp['armor'] and not (n == 'spine' and k < 0.35):
                slot = sp['armor'] if isinstance(sp['armor'], str) else 'metal'
        elif n in ('shL', 'shR'):
            slot = 'cloth2' if covered_up else 'skin'
            if sp['armor']:
                slot = sp['armor'] if isinstance(sp['armor'], str) else 'metal'
        elif n.startswith('arm'):
            slot = 'cloth2' if (up in ('shirt', 'robe', 'kurta', 'coat') or (up in ('blouse', 'armor') and k < 0.35)) else 'skin'
        elif n.startswith('fore'):
            slot = 'cloth2' if up in ('robe', 'coat', 'kurta') and k < (1 if up != 'kurta' else 0.5) else ('dark' if sp['wrap'] and k > 0.35 else 'skin')
        elif n.startswith('thigh'):
            slot = 'cloth' if lo in ('dhoti', 'pants', 'skirt', 'robe') or (lo == 'loin' and k < 0.35) else 'skin'
        elif n.startswith('shin'):
            slot = 'cloth' if lo in ('pants', 'robe') or (lo == 'dhoti' and k < 0.42) else ('cloth2' if sp.get('leggings') else 'skin')
            if sp['shoes'] and k > 0.85:
                slot = 'dark'
        elif n.startswith('foot'):
            slot = 'dark' if sp['shoes'] else 'skin'
        elif n.startswith('tail'):
            slot = 'cloth'
        poly.material_index = SLOTS.index(slot)


# ---------------------------------------------------------------- head & hair
def head_center(J, sp):
    hs = sp['head']
    return J['head'] + V(0, 0.014, 0.112) * hs, (0.087 * hs * sp['headw'], 0.098 * hs, 0.114 * hs)


def build_head(Bd, J, sp):
    hs = sp['head']
    c, (rx, rf, rz) = head_center(J, sp)
    f = sp['female']

    def shape(u, v, p):
        z = p.z / rz
        fwd = -p.y / rf
        if z < 0.1:  # jaw narrows toward the chin
            k = 1 - 0.3 * max(0, 0.1 - z) ** 1.3 * (1.15 if f else 1)
            p.x *= k
            if fwd > 0:
                p.y -= 0.014 * hs * max(0, -z) * fwd
        if fwd > 0.55 and -0.35 < z < 0.7:
            p.y *= 0.93
        if fwd < -0.1 and z > -0.3:
            p.y *= 1.07
        if abs(p.x) / rx > 0.75 and -0.2 < z < 0.25 and fwd > 0.2:  # cheekbones
            p.x *= 1.03
        return p
    Bd.add(*ellipsoid(c, (rx, rf, rz), 20, 14, shape=shape), 'skin', {'head': 1})
    W = {'head': 1}
    # brow ridge gives the eyes a shadow
    Bd.add(*ellipsoid(c + V(0, rf * 0.8, 0.036 * hs), (0.07 * hs, 0.03 * hs, 0.016 * hs), 12, 6), 'skin', W)
    # nose: bridge to tip, with nostril wings
    nb = c + V(0, rf * 0.9, 0.018 * hs)
    tip = c + V(0, rf * 1.08, -0.034 * hs)
    Bd.add(*tube([nb, lerp(nb, tip, 0.55) + V(0, 0.004, 0), tip], [0.0075 * hs, 0.0105 * hs, 0.0125 * hs], segs=7, flat=(1.0, 0.85)), 'skin', W)
    for s in (1, -1):
        Bd.add(*ellipsoid(tip + V(0.011 * s * hs, -0.008, -0.002), (0.009 * hs, 0.008 * hs, 0.007 * hs), 8, 5), 'skin', W)
    # cheeks
    for s in (1, -1):
        Bd.add(*ellipsoid(c + V(0.046 * s * hs, rf * 0.62, -0.022 * hs), (0.03 * hs, 0.03 * hs, 0.026 * hs), 10, 6), 'skin', W)
    # lips
    Bd.add(*ellipsoid(c + V(0, rf * 0.86, -0.058 * hs), (0.022 * hs, 0.012 * hs, 0.006 * hs), 10, 5), 'accent' if sp.get('lipcolor') else 'skin', W)
    Bd.add(*ellipsoid(c + V(0, rf * 0.84, -0.068 * hs), (0.019 * hs, 0.011 * hs, 0.0065 * hs), 10, 5), 'skin', W)
    for s in (1, -1):
        ec = c + V(0.034 * s * hs, rf * 0.84, 0.014 * hs)
        if sp['eyes'] == 'glow':
            Bd.add(*ellipsoid(ec + V(0, 0.004, 0), (0.017 * hs, 0.009 * hs, 0.009 * hs), 8, 5), 'glow', W)
        else:
            Bd.add(*ellipsoid(ec, (0.0165 * hs, 0.009 * hs, 0.0085 * hs * (1.2 if f else 1)), 10, 6), 'sclera', W)
            Bd.add(*ellipsoid(ec + V(-0.001 * s, 0.0075 * hs, 0.0), (0.0075 * hs, 0.004 * hs, 0.0078 * hs * (1.15 if f else 1)), 8, 5), 'eye', W)
            if f:  # lashes / kohl
                Bd.add(*tube([ec + V(-0.018 * s * hs, 0.004, 0.006), ec + V(0, 0.008, 0.01 * hs), ec + V(0.02 * s * hs, 0.002, 0.008 * hs)], 0.0022, segs=4), 'hair', W)
        if sp['brows']:
            bc = c + V(0.036 * s * hs, rf * 0.93, 0.04 * hs)
            Bd.add(*tube([bc + V(-0.022 * s * hs, 0.002, -0.004 * (0 if f else 1)), bc, bc + V(0.022 * s * hs, -0.006, -0.002 + (0.004 if f else 0.006 if sp.get('angry') else 0))], [0.006 * hs, 0.007 * hs, 0.004 * hs], segs=5, flat=(1, 0.6)), 'hair', W)
        if sp['ears']:
            if sp['pointy_ears']:
                Bd.add(*tube([c + V(s * rx * 0.92, -0.01, -0.01), c + V(s * (rx + 0.03), -0.04, 0.04 * hs), c + V(s * (rx + 0.05), -0.07, 0.11 * hs)], [0.02, 0.015, 0.003], segs=5, flat=(0.4, 1)), 'skin', W)
            else:
                Bd.add(*ellipsoid(c + V(s * rx * 0.97, -0.008, -0.004), (0.012, 0.021 * hs, 0.031 * hs), 8, 5), 'skin', W)
        if sp['earrings']:
            Bd.add(*torus(c + V(s * rx * 1.0, -0.008, -0.05 * hs), 0.016, 0.004, 10, 4, rot=Euler((0, math.pi / 2, 0))), 'gold', W)
    if sp['tilak']:
        Bd.add(*box(c + V(0, rf * 0.97, 0.06 * hs), (0.008, 0.006, 0.04 * hs)), sp['tilak'], {'head': 1})
    if sp['bindi']:
        Bd.add(*ellipsoid(c + V(0, rf * 0.985, 0.045 * hs), (0.006, 0.003, 0.006), 6, 4), 'accent', {'head': 1})
    if sp['gem']:
        Bd.add(*ellipsoid(c + V(0, rf * 0.99, 0.05 * hs), (0.014, 0.008, 0.016), 8, 5), 'glow', {'head': 1})
    if sp['bandage']:
        Bd.add(*torus(c + V(0, 0.0, 0.045 * hs), 1.0, 0.012, 20, 5, rot=Euler((-0.1, 0, 0)), scale=(rx * 1.06, rf * 1.07, 1)), 'white', {'head': 1})
        # the wound, bleeding light through the cloth
        Bd.add(*ellipsoid(c + V(0, rf * 1.07, 0.052 * hs), (0.016, 0.008, 0.013), 8, 5), 'glow', {'head': 1})
        kn = c + V(0, -rf * 1.06, 0.035 * hs)
        for s in (1, -1):
            Bd.add(*tube([kn, kn + V(0.03 * s, -0.03, -0.08), kn + V(0.045 * s, -0.04, -0.16)], [0.012, 0.01, 0.006], segs=4, flat=(1, 0.35)), 'white', {'head': 1, 'neck': 0} if True else None)
    build_hair(Bd, J, sp, c, rx, rf, rz)
    build_beard(Bd, J, sp, c, rx, rf, rz)
    if sp['horns']:
        build_horns(Bd, sp, c, rx, rf, rz)
    if sp['tusks']:
        for s in (1, -1):
            b = c + V(0.025 * s * hs, rf * 0.8, -0.07 * hs)
            Bd.add(*cone(b, b + V(0.01 * s, 0.01, 0.05 * hs), 0.009 * hs, 5), 'white', {'head': 1})
    if sp['crown']:
        build_crown(Bd, sp, c, rx, rf, rz)


def cap_faces(vf, keep):
    vs, fs = vf
    out = []
    for fc in fs:
        cen = sum((vs[i] for i in fc), Vector()) / len(fc)
        if keep(cen):
            out.append(fc)
    return vs, out


def build_hair(Bd, J, sp, c, rx, rf, rz):
    h = sp['hair']
    if not h or h == 'bald':
        return
    hs = sp['head']
    W = {'head': 1}

    def keep(p):
        q = p - c
        z, fwd = q.z / rz, -q.y / rf
        if fwd > 0.25 and z < 0.5 - (0.15 if sp['female'] else 0):
            return False
        if z < -0.55 + max(0, fwd) * 0.6:
            return False
        return True
    if h != 'shikha':
        Bd.add(*cap_faces(ellipsoid(c + V(0, -0.004, 0.006), (rx * 1.07, rf * 1.07, rz * 1.06), 16, 12), keep), 'hair', W)
    top = c + V(0, -0.02, rz * 0.95)

    def hairw(p):
        dz = (J['hairTop'] - p).z
        if dz < 0.06:
            return {'head': 1}
        k = clamp((dz - 0.06) / 0.45, 0, 1)
        if k < 0.5:
            return {'head': 1 - k * 2, 'hairA': k * 2}
        return {'hairA': 2 - k * 2, 'hairB': k * 2 - 1}
    if h in ('topknot', 'shikha'):
        Bd.add(*ellipsoid(top + V(0, -0.02, 0.025), (0.045 * hs, 0.045 * hs, 0.04 * hs), 10, 6), 'hair', W)
        Bd.add(*torus(top + V(0, -0.02, 0.0), 0.04 * hs, 0.008, 10, 4), 'gold' if sp.get('knotgold') else 'hair', W)
    elif h == 'bun':
        Bd.add(*ellipsoid(c + V(0, -rf * 0.95, -0.03), (0.055 * hs, 0.045 * hs, 0.05 * hs), 10, 6), 'hair', W)
    elif h == 'jata':
        Bd.add(*ellipsoid(top + V(0, -0.03, 0.03), (0.06 * hs, 0.055 * hs, 0.06 * hs), 10, 6), 'hair', W)
        rnd = random.Random(3)
        for i in range(9):
            a = math.pi * (0.15 + 0.7 * i / 8)
            st = c + V(math.cos(a) * rx * 0.95, -math.sin(a) * rf * 0.95 * 0.9, -0.01 + rnd.uniform(-0.02, 0.03))
            mid = st + V(math.cos(a) * 0.03, -0.035, -0.14 - rnd.uniform(0, 0.05))
            end = mid + V(math.cos(a) * 0.02, -0.02, -0.16 - rnd.uniform(0, 0.08))
            Bd.add(*tube([st, mid, end], [0.019, 0.016, 0.008], segs=5), 'hair', hairw)
    elif h == 'long':
        rows = []
        for i in range(7):
            k = i / 6
            row = []
            for j in range(7):
                a = math.pi * (0.08 + 0.84 * j / 6)
                wdt = lerp(1.0, 1.25, k)
                p = c + V(math.cos(a) * rx * 1.05 * wdt, -math.sin(a) * rf * 1.02 - 0.01 - 0.03 * k, lerp(rz * 0.3, -0.55 * (1.15 if sp['female'] else 1), k))
                row.append(p)
            rows.append(row)
        Bd.add(*slab(rows, 0.035), 'hair', hairw)
    elif h == 'wild':
        rnd = random.Random(5)
        for i in range(12):
            a = math.pi * (-0.15 + 1.3 * i / 11)
            st = c + V(math.cos(a) * rx * 0.95, -math.sin(a) * rf * 0.9, rz * 0.2)
            out = V(math.cos(a), -math.sin(a) * 0.8, 0) * 0.06
            mid = st + out + V(0, -0.03, -0.18)
            end = mid + out * 1.4 + V(0, -0.03, -0.22 - rnd.uniform(0, 0.1))
            Bd.add(*tube([st, mid, end], [0.02, 0.016, 0.004], segs=5), 'hair', hairw)
    elif h == 'braid':
        p = c + V(0, -rf * 1.0, -0.02)
        pts = [p + V(0, -0.02 - 0.01 * k, -0.075 * k) for k in range(8)]
        for k, q in enumerate(pts):
            Bd.add(*ellipsoid(q, (0.026 - k * 0.0015, 0.024, 0.04), 8, 5), 'hair', hairw)
        Bd.add(*torus(pts[-1] + V(0, 0, -0.02), 0.014, 0.006, 8, 4), 'accent', hairw)
    elif h == 'ponytail':
        p = c + V(0, -rf * 0.95, 0.04)
        Bd.add(*tube([p, p + V(0, -0.05, -0.08), p + V(0, -0.06, -0.22), p + V(0, -0.05, -0.32)], [0.025, 0.03, 0.022, 0.006], segs=7), 'hair', hairw)
        Bd.add(*torus(p + V(0, -0.012, -0.012), 0.022, 0.006, 8, 4, rot=Euler((1.2, 0, 0))), 'accent', W)
    elif h == 'short':
        pass
    if sp.get('feather'):
        b = top + V(0.03, -0.01, 0.05)
        Bd.add(*tube([b, b + V(0.04, -0.01, 0.09), b + V(0.07, -0.03, 0.16)], [0.006, 0.02, 0.003], segs=6, flat=(1, 0.25)), 'accent', W)
        Bd.add(*ellipsoid(b + V(0.06, -0.02, 0.13), (0.016, 0.006, 0.02), 6, 4), 'glow', W)


def build_beard(Bd, J, sp, c, rx, rf, rz):
    hs = sp['head']
    bd = sp['beard']
    W = {'head': 1}
    if bd == 'full' or bd == 'short':
        k = 1 if bd == 'full' else 0.75
        Bd.add(*cap_faces(ellipsoid(c + V(0, rf * 0.28, -0.062 * hs), (0.083 * hs, 0.088 * hs * k, 0.066 * hs * k), 14, 8), lambda p: (p - c).z < -0.035 * hs - (0.0 if bd == 'full' else 0.005) or (p - c).y > -rf * 0.2), 'hair', W)
    elif bd == 'long':
        ch = c + V(0, rf * 0.72, -0.09 * hs)
        Bd.add(*cap_faces(ellipsoid(c + V(0, rf * 0.28, -0.062 * hs), (0.083 * hs, 0.088 * hs, 0.066 * hs), 14, 8), lambda p: (p - c).z < -0.035 * hs or (p - c).y > -rf * 0.2), 'hair', W)
        Bd.add(*tube([ch, ch + V(0, 0.02, -0.1), ch + V(0, 0.015, -0.22), ch + V(0, 0.0, -0.3)], [0.05, 0.045, 0.028, 0.006], segs=8, flat=(1, 0.55)),
               'hair', lambda p: {'head': 1})
    if sp['mustache'] or bd in ('full', 'long'):
        for s in (1, -1):
            m0 = c + V(0.004 * s, rf * 0.93, -0.046 * hs)
            Bd.add(*tube([m0, m0 + V(0.025 * s, -0.004, -0.004), m0 + V(0.045 * s, -0.018, -0.01 if sp['mustache'] != 'up' else 0.012)], [0.008, 0.007, 0.002], segs=5), 'hair', W)


def build_horns(Bd, sp, c, rx, rf, rz):
    hs = sp['head']
    kind = sp['horns']
    for s in (1, -1):
        b = c + V(s * rx * 0.62, 0.0, rz * 0.7)
        if kind == 'ram':
            pts = [b + V(s * 0.02 * k + s * 0.05 * math.sin(k * 0.9), -0.05 * math.sin(k * 1.2), 0.05 * math.cos(k * 1.1)) for k in range(6)]
        elif kind == 'long':
            pts = [b + V(s * (0.03 * k + 0.004 * k * k), -0.012 * k, 0.045 * k - 0.003 * k * k) for k in range(7)]
        else:  # short curved
            pts = [b + V(s * 0.022 * k, -0.008 * k, 0.04 * k - 0.002 * k * k) for k in range(5)]
        n = len(pts)
        Bd.add(*tube(pts, [0.03 * hs * (1 - i / n) + 0.003 for i in range(n)], segs=6), 'white' if sp.get('hornwhite') else 'dark', {'head': 1})


def build_crown(Bd, sp, c, rx, rf, rz):
    kind = sp['crown']
    hs = sp['head']
    base = c + V(0, -0.005, rz * 0.42)
    W = {'head': 1}
    if kind in ('mukuta', 'tall'):
        tall = 1.0 if kind == 'mukuta' else 1.3
        prof = [(1.0, 0), (1.05, 0.03), (1.0, 0.045), (0.93, 0.05), (0.97, 0.08), (0.86, 0.1), (0.8, 0.12 * tall), (0.66, 0.15 * tall), (0.7, 0.165 * tall), (0.46, 0.2 * tall), (0.2, 0.235 * tall), (0.03, 0.265 * tall)]
        Bd.add(*lathe([(r * rx * 1.08, h * hs) for r, h in prof], base, segs=12, scale=(1, rf / rx)), 'gold', W, smooth=False)
        Bd.add(*ellipsoid(base + V(0, 0, 0.285 * tall * hs), (0.014, 0.014, 0.026), 6, 4), 'glow', W)
        for k in range(7):  # petals around the band
            a = math.pi / 2 + (k - 3) * 0.42
            p = base + V(math.cos(a) * rx * 1.08, math.sin(a) * rf * 1.1, 0.04)
            Bd.add(*cone(p, p + V(math.cos(a) * 0.012, math.sin(a) * 0.012, 0.075 - abs(k - 3) * 0.008), 0.02, 4), 'gold', W, smooth=False)
        for k in range(5):
            a = math.pi / 2 + (k - 2) * 0.55
            Bd.add(*ellipsoid(base + V(math.cos(a) * rx * 1.1, math.sin(a) * rf * 1.12, 0.02), (0.012, 0.006, 0.014), 6, 4), 'accent', W)
    elif kind == 'band':
        Bd.add(*torus(base + V(0, 0, 0.0), 1.0, 0.012, 16, 4, scale=(rx * 1.07, rf * 1.08, 1)), 'gold', W)
        Bd.add(*ellipsoid(base + V(0, rf * 1.1, 0.0), (0.012, 0.006, 0.016), 6, 4), 'accent', W)
    elif kind in ('spiky', 'dark', 'fire'):
        Bd.add(*torus(base, 1.0, 0.018, 16, 5, scale=(rx * 1.08, rf * 1.08, 1)), 'gold' if kind != 'dark' else 'metal', W)
        for k in range(9):
            a = 2 * math.pi * k / 9 + math.pi / 2
            p = base + V(math.cos(a) * rx * 1.05, math.sin(a) * rf * 1.05, 0.01)
            ln = (0.16 if abs(math.sin(a) - 1) < 0.3 else 0.11) * hs * (1.5 if kind == 'fire' else 1.2)
            Bd.add(*cone(p, p + V(math.cos(a) * 0.04, math.sin(a) * 0.04, ln), 0.02 * hs, 4), 'gold' if kind != 'dark' else 'metal', W, smooth=False)
        Bd.add(*ellipsoid(base + V(0, rf * 1.1, 0.02), (0.015, 0.008, 0.02), 6, 4), 'glow', W)
    elif kind == 'turban':
        for k in range(4):
            Bd.add(*torus(base + V(0, -0.005 * k, 0.022 * k - 0.01), 1.0, 0.022, 16, 5, rot=Euler((0.12 * (k - 1.5) * 0.4, 0, 0)), scale=(rx * (1.1 - 0.05 * k), rf * (1.12 - 0.05 * k), 1)), 'accent', W)
        Bd.add(*ellipsoid(base + V(0, -0.01, 0.06), (rx * 0.9, rf * 0.92, 0.05), 12, 6), 'accent', W)
        Bd.add(*ellipsoid(base + V(0, rf * 1.0, 0.05), (0.014, 0.008, 0.02), 6, 4), 'gold', W)
    elif kind == 'hood':
        pass


# ---------------------------------------------------------------- outfit
def diag_loop(J, sp, lift=0.0, rx=0.17, rf=0.12, ang=0.62, z0=None, n=24):
    B = sp['bulk']
    cz = (J['navel'].z + J['chest'].z) / 2 + 0.06 if z0 is None else z0
    pts = []
    for k in range(n):
        a = 2 * math.pi * k / n
        p = Vector((math.cos(a) * rx * B * sp['chestw'] * (sp['muscle'] ** 0.3), math.sin(a) * rf * B, 0))
        p = Matrix.Rotation(ang, 3, 'Y') @ p
        pts.append(Vector((0, 0, cz + lift)) + p)
    return pts


def torso_weights(J):
    def w(p):
        if p.z > J['chest'].z + 0.02:
            return {'chest': 1}
        if p.z > J['navel'].z:
            k = (p.z - J['navel'].z) / (J['chest'].z - J['navel'].z)
            return {'chest': k, 'spine': 1 - k}
        k = clamp((p.z - J['pelvis'].z) / (J['navel'].z - J['pelvis'].z), 0, 1)
        return {'spine': k, 'hips': 1 - k}
    return w


def leg_weights(J, sp):
    """Weights for skirts and pleats: hips at the waist, sliding to the thighs (by side) further down."""
    top = J['pelvis'].z + 0.05

    def w(p):
        k = clamp((top - p.z) / (top - J['kneeL'].z), 0, 1.4)
        side = smooth(0.5 + p.x / 0.22)
        hipw = clamp(1 - k * 1.1, 0, 1)
        rest = 1 - hipw
        if k > 1:
            sh = clamp((k - 1) / 0.4, 0, 1) * 0.5
            return {'hips': hipw, 'thighL': rest * side * (1 - sh), 'thighR': rest * (1 - side) * (1 - sh), 'shinL': rest * side * sh, 'shinR': rest * (1 - side) * sh}
        return {'hips': hipw, 'thighL': rest * side, 'thighR': rest * (1 - side)}
    return w


def build_outfit(Bd, J, sp):
    B, f = sp['bulk'], sp['female']
    tw = torso_weights(J)
    if sp['thread']:
        Bd.add(*tube(diag_loop(J, sp, 0.0, 0.158, 0.112, 0.75), 0.0045, segs=4, closed=True), 'white', tw)
    if sp['sash']:
        Bd.add(*tube(diag_loop(J, sp, 0.04, 0.162, 0.118, -0.7), 0.012, segs=6, closed=True, flat=(3.4, 0.8)), sp['sash'] if isinstance(sp['sash'], str) else 'accent', tw)
    if sp['belt']:
        pts = [Vector((math.cos(2 * math.pi * k / 20) * 0.135 * B * sp['hipw'] * (1.12 if f else 1) * (1.1 if sp['lower'] == 'dhoti' else 1), math.sin(2 * math.pi * k / 20) * 0.108 * B * max(1, sp['belly'] * 0.9), J['pelvis'].z + 0.07)) for k in range(20)]
        Bd.add(*tube(pts, 0.016, segs=5, closed=True, flat=(0.6, 1.4)), sp['belt'], {'hips': 1})
    if sp['necklace']:
        pts = [J['neck'] + Vector((math.cos(2 * math.pi * k / 18) * 0.075, math.sin(2 * math.pi * k / 18) * 0.068 - 0.01 * max(0, -math.sin(2 * math.pi * k / 18)), -0.03 - 0.06 * max(0, -math.sin(2 * math.pi * k / 18)))) for k in range(18)]
        Bd.add(*tube(pts, 0.008, segs=4, closed=True), 'gold', {'chest': 1})
    if sp['garland']:
        kind = sp['garland']
        n = 13
        for k in range(n):
            a = math.pi * (0.05 + 0.9 * k / (n - 1))
            p = J['neck'] + Vector((math.cos(a) * 0.12 * B, -math.sin(a) * 0.1 * B - 0.02, -0.06 - 0.22 * math.sin(a) ** 2))
            Bd.add(*ellipsoid(p, (0.022, 0.018, 0.022) if kind != 'skull' else (0.028, 0.024, 0.03), 8, 5), 'white' if kind == 'skull' else 'accent', tw)
    if sp['armlets'] or sp['bracelets']:
        for S in 'LR':
            if sp['armlets']:
                a, b = J['shoulder' + S], J['elbow' + S]
                p = lerp(a, b, 0.38)
                u, v, w = frame(b - a)
                Bd.add(*torus(p, 0.058 * sp['muscle'] ** 0.8 * B ** 0.5 * (0.85 if f else 1), 0.008, 12, 4, rot=Matrix((u, v, w)).transposed()), 'gold', {'arm' + S: 1})
            if sp['bracelets']:
                a, b = J['elbow' + S], J['wrist' + S]
                for k in range(2 if f else 1):
                    p = lerp(a, b, 0.86 - k * 0.07)
                    u, v, w = frame(b - a)
                    Bd.add(*torus(p, 0.036, 0.006, 10, 4, rot=Matrix((u, v, w)).transposed()), 'gold' if not sp.get('bangles') else 'accent', {'fore' + S: 1})
    if sp['wrap']:
        for S in 'LR':
            a, b = J['elbow' + S], J['wrist' + S]
            u, v, w = frame(b - a)
            for k in range(4):
                p = lerp(a, b, 0.45 + k * 0.13)
                Bd.add(*torus(p, 0.042, 0.007, 10, 4, rot=Matrix((u, v, w)).transposed() @ Matrix.Rotation(0.25, 3, 'X')), 'dark', {'fore' + S: 1})
    if sp['pleat']:
        top = J['pelvis'] + V(0, 0.122 * B * (1.1 if sp['lower'] == 'dhoti' else 1), 0.03)
        rows = []
        for i in range(6):
            k = i / 5
            row = [top + V((j - 1.5) * 0.034 * (1 + k * 0.25), 0.035 * k + 0.005 * ((j % 2) * 2 - 1), -k * 0.48) for j in range(4)]
            rows.append(row)
        Bd.add(*slab(rows, 0.012), sp['pleat'], leg_weights(J, sp))
    if sp['skirt']:
        kind = sp['skirt']
        top = J['pelvis'].z + 0.07
        bot = {'long': J['ankleL'].z + 0.01, 'short': J['kneeL'].z + 0.12, 'knee': J['kneeL'].z - 0.04, 'rag': J['ankleL'].z + 0.15}[kind]
        r0 = 0.135 * B * sp['hipw'] * (1.12 if f else 1)
        flare = {'long': 0.27, 'short': 0.2, 'knee': 0.22, 'rag': 0.26}[kind]
        prof = []
        for i in range(8):
            k = i / 7
            prof.append((lerp(r0, flare * B ** 0.6, smooth(k) ** 0.8) + 0.02 * math.sin(k * 3.1), lerp(top, bot, k)))
        vs, fs = lathe(prof, Vector((0, 0, 0)), segs=16, scale=(1, 0.88))
        if kind == 'rag':
            rnd = random.Random(11)
            for i in range(16):
                vi = 7 * 16 + i
                vs[vi] = vs[vi] + Vector((0, 0, -rnd.uniform(0, 0.18)))
        fs = [fc for fc in fs if len(fc) == 4 or (vs[fc[0]].z > top - 0.001)]  # drop bottom cap
        Bd.add(vs, fs, sp.get('skirtslot', 'cloth'), leg_weights(J, sp))
    if not sp['legs']:  # spirit: tattered robe trailing into smoke
        top = J['pelvis'].z + 0.06
        prof = [(lerp(0.13 * B, 0.2 * B, smooth(i / 7)) * (1 - 0.6 * (i / 7) ** 2), lerp(top, J['tailBot'].z, i / 7)) for i in range(8)]
        vs, fs = lathe(prof, Vector((0, 0, 0)), segs=14)
        rnd = random.Random(9)
        for i in range(14):
            vs[7 * 14 + i] = vs[7 * 14 + i] + Vector((rnd.uniform(-0.05, 0.05), rnd.uniform(-0.05, 0.05), -rnd.uniform(0, 0.25)))

        def tw2(p):
            k = clamp((top - p.z) / (top - J['tailBot'].z), 0, 1)
            if k < 0.4:
                return {'hips': 1 - k / 0.4, 'tailA': k / 0.4}
            return {'tailA': 1 - (k - 0.4) / 0.6, 'tailB': (k - 0.4) / 0.6}
        Bd.add(vs, fs, 'cloth', tw2)
    if sp['armor']:
        am = sp['armor'] if isinstance(sp['armor'], str) else 'metal'
        trim = 'gold' if am != 'gold' else 'dark'
        bz = lerp(J['navel'], J['chest'], 0.35).z
        pts = [Vector((math.cos(2 * math.pi * k / 20) * 0.128 * B * sp['waist'] * (0.95 + 0.1 * sp['muscle'] ** 0.4), math.sin(2 * math.pi * k / 20) * 0.1 * B * sp['belly'], bz)) for k in range(20)]
        Bd.add(*tube(pts, 0.012, segs=5, closed=True, flat=(0.7, 1.4)), trim, tw)
        pts = [J['neck'] + Vector((math.cos(2 * math.pi * k / 16) * 0.07 * sp['neckr'], math.sin(2 * math.pi * k / 16) * 0.066, -0.015)) for k in range(16)]
        Bd.add(*tube(pts, 0.012, segs=5, closed=True), trim, {'chest': 0.6, 'neck': 0.4})
        cc = J['chest'] + V(0, 0.1 * B * sp['muscle'] ** 0.3 + 0.005, 0.05)
        Bd.add(*ellipsoid(cc, (0.05, 0.012, 0.05), 10, 5), trim, {'chest': 1})
        Bd.add(*ellipsoid(cc + V(0, 0.011, 0), (0.018, 0.006, 0.018), 8, 4), 'glow' if am != 'gold' else 'accent', {'chest': 1})
        for S, s2 in (('L', 1), ('R', -1)):
            sc = J['shoulder' + S] + V(0.012 * s2, 0, 0.022)
            vs, fs = cap_faces(ellipsoid(sc, (0.068 * sp['muscle'] ** 0.5, 0.066, 0.05), 10, 6), lambda p, sc=sc: (p - sc).z > -0.012)
            Bd.add(vs, fs, am, {'arm' + S: 0.6, 'sh' + S: 0.4})
            vs, fs = cap_faces(ellipsoid(sc + V(0.008 * s2, 0, 0.008), (0.06 * sp['muscle'] ** 0.5, 0.058, 0.042), 10, 6), lambda p, sc=sc: (p - sc).z > 0.0)
            Bd.add(vs, fs, trim, {'arm' + S: 0.6, 'sh' + S: 0.4})
    if sp['cloak']:
        rows = []
        n_r, n_c = 8, 9
        for i in range(n_r):
            k = i / (n_r - 1)
            row = []
            for j in range(n_c):
                a = math.pi * (0.06 + 0.88 * j / (n_c - 1))
                wdt = lerp(0.2, 0.3, k) * B * sp['shoulders'] ** 0.5
                dep = lerp(0.11, 0.17, k) * B
                z = lerp(J['neck'].z - 0.02, J['kneeL'].z - 0.15, k)
                row.append(Vector((math.cos(a) * wdt, math.sin(a) * dep + 0.005, z)))
            rows.append(row)
        top_z = J['neck'].z

        def cw(p):
            d = top_z - p.z
            if d < 0.08:
                return {'chest': 1}
            k = clamp((d - 0.08) / 1.0, 0, 1)
            if k < 0.5:
                return {'chest': 1 - k * 2, 'capeA': k * 2}
            return {'capeA': 2 - k * 2, 'capeB': k * 2 - 1}
        Bd.add(*slab(rows, 0.014), 'accent' if sp['cloak'] is True else sp['cloak'], cw)
        if sp['hood']:
            hb = J['neck'] + V(0, -0.07, 0.0)
            Bd.add(*torus(hb, 1.0, 0.04, 16, 6, rot=Euler((-0.35, 0, 0)), scale=(0.11 * B, 0.1 * B, 1)), 'accent' if sp['cloak'] is True else sp['cloak'], {'chest': 0.7, 'neck': 0.3})
    if sp['quiver']:
        a = J['chest'] + V(-0.12, -0.13, 0.2)
        b = J['pelvis'] + V(0.08, -0.14, 0.05)
        Bd.add(*tube([b, a], [0.045, 0.05], segs=8), 'wood', tw)
        for k in range(5):
            q = a + V(0.01 * (k - 2), -0.005 * k, 0.0)
            Bd.add(*tube([q, q + (a - b).normalized() * 0.12], 0.005, segs=3), 'wood', tw)
            Bd.add(*box(q + (a - b).normalized() * 0.12, (0.03, 0.005, 0.05)), 'white', tw)
    if sp['wings']:
        for S, s in (('L', 1), ('R', -1)):
            r0 = J['wingRoot' + S]
            tip = J['wingTip' + S]
            rows = []
            for i in range(4):
                k = i / 3
                row = []
                for j in range(6):
                    t = j / 5
                    spine = lerp(r0, tip, t)
                    sag = math.sin(t * math.pi) * 0.04
                    drop = k * (0.62 * (1 - t) ** 0.6 + 0.05) * (0.85 + 0.15 * math.cos(t * 18))
                    row.append(spine + V(0, -0.02 - sag, -drop))
                rows.append(row)
            Bd.add(*slab(rows, 0.01), sp['wings'], lambda p, S=S, r0=r0: {'wing' + S: clamp((p - r0).length / 0.2, 0, 1), 'chest': 1 - clamp((p - r0).length / 0.2, 0, 1)})
            Bd.add(*tube([r0, lerp(r0, tip, 0.5) + V(0, -0.03, 0.05), tip], [0.02, 0.014, 0.004], segs=5), 'dark', lambda p, S=S, r0=r0: {'wing' + S: clamp((p - r0).length / 0.2, 0, 1), 'chest': 1 - clamp((p - r0).length / 0.2, 0, 1)})
    if sp['claws']:
        for S in 'LR':
            for sfx in ('', '2') if sp['arms2'] else ('',):
                tip, wr = J['hand' + sfx + S], J['wrist' + sfx + S]
                d = (tip - wr).normalized()
                for k in (-1, 0, 1):
                    b = tip + V(0, 0.018 * k, 0.01)
                    Bd.add(*cone(b, b + d * 0.06 + V(0, 0.02, 0), 0.01, 4), 'white', {'hand' + sfx + S: 1})
    if sp['puffs']:
        rnd = random.Random(21)
        segs = [('hips', J['pelvis'], J['navel'], 0.2), ('spine', J['navel'], J['chest'], 0.22), ('chest', J['chest'], J['neck'], 0.24),
                ('head', J['head'], J['headTop'], 0.14), ('tailA', J['pelvis'], J['tailMid'], 0.2), ('tailB', J['tailMid'], J['tailBot'], 0.14)]
        for S in 'LR':
            segs += [('arm' + S, J['shoulder' + S], J['elbow' + S], 0.13), ('fore' + S, J['elbow' + S], J['wrist' + S], 0.11), ('hand' + S, J['wrist' + S], J['hand' + S], 0.08)]
        for bn, a, b, r in segs:
            for k in range(6 if bn not in ('head', 'hand' + 'L', 'handR') else 3):
                t = rnd.random()
                p = lerp(a, b, t) + Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-0.5, 0.5))) * r * 0.6
                if bn == 'head' and (p - J['head']).y < -0.05:
                    continue
                rr = r * rnd.uniform(0.6, 1.0)
                Bd.add(*ellipsoid(p, (rr, rr * 0.9, rr * 0.85), 8, 5), 'cloth' if k % 2 else 'skin', {bn: 1})


def vein_lines(ob, Bd, frac, seed=1):
    """Glowing cracks: random walks over the weighted body surface, built as thin tubes."""
    rnd = random.Random(seed)
    bm = bmesh.new(); bm.from_mesh(ob.data); bm.normal_update()
    dl = bm.verts.layers.deform.active
    gname = {g.index: g.name for g in ob.vertex_groups}
    bm.verts.ensure_lookup_table()
    skin = SLOTS.index('skin')
    cands = [v for v in bm.verts if any(f.material_index == skin for f in v.link_faces)]
    n = int(len(cands) * frac * 0.4)
    for _ in range(n):
        v = rnd.choice(cands)
        path, prev = [v], None
        for k in range(rnd.randint(4, 8)):
            nb = [e.other_vert(v) for e in v.link_edges if e.other_vert(v) is not prev]
            if not nb:
                break
            prev, v = v, rnd.choice(nb)
            path.append(v)
        pts = [p.co + p.normal * 0.006 for p in path]
        ws = [{gname[g]: w for g, w in p[dl].items() if g in gname} if dl else {'hips': 1} for p in path]

        def wf(co, pts=pts, ws=ws):
            i = min(range(len(pts)), key=lambda j: (pts[j] - co).length_squared)
            return ws[i]
        Bd.add(*tube(pts, [0.006 + 0.004 * math.sin(math.pi * i / (len(pts) - 1)) for i in range(len(pts))], segs=4), 'glow', wf)
    bm.free()


# ---------------------------------------------------------------- props (rigid attachments)
def build_prop(kind, sp):
    """Returns (bone, Builder-like list of (verts, faces, slot)), geometry relative to the bone head."""
    out = []
    A = lambda vf, slot: out.append((vf[0], vf[1], slot))
    if kind == 'sword':
        A(tube([V(0, -0.05, 0), V(0, 0.09, 0)], 0.017, segs=6), 'wood')
        A(box(V(0, 0.1, 0), (0.035, 0.03, 0.17)), 'gold')
        A(ellipsoid(V(0, -0.065, 0), (0.024, 0.024, 0.024), 6, 4), 'gold')
        bl = [V(0, 0.11, 0), V(0, 0.5, 0), V(0, 0.92, 0), V(0, 1.02, 0)]
        A(tube(bl, [0.028, 0.026, 0.02, 0.001], segs=4, flat=(0.18, 1)), 'metal')
        return 'handR', V(0, 0.0, -0.085), out
    if kind == 'khadga':  # Kalki's shining sword
        A(tube([V(0, -0.06, 0), V(0, 0.09, 0)], 0.018, segs=6), 'gold')
        A(box(V(0, 0.1, 0), (0.04, 0.03, 0.2)), 'gold')
        bl = [V(0, 0.11, 0), V(0, 0.6, 0), V(0, 1.05, 0), V(0, 1.15, 0)]
        A(tube(bl, [0.034, 0.03, 0.026, 0.001], segs=4, flat=(0.18, 1)), 'glow')
        return 'handR', V(0, 0.0, -0.085), out
    if kind == 'mace':
        A(tube([V(0, -0.08, 0), V(0, 0.7, 0)], [0.022, 0.026], segs=6), 'wood')
        A(ellipsoid(V(0, 0.82, 0), (0.12, 0.13, 0.12), 10, 7), 'gold')
        for k in range(6):
            a = 2 * math.pi * k / 6
            A(box(V(math.cos(a) * 0.1, 0.82, math.sin(a) * 0.1), (0.03, 0.18, 0.03), rot=Euler((0, 0, 0))), 'gold')
        A(cone(V(0, 0.94, 0), V(0, 1.02, 0), 0.03, 5), 'gold')
        return 'handR', V(0, 0, -0.085), out
    if kind == 'club':
        A(tube([V(0, -0.08, 0), V(0, 0.4, 0), V(0, 0.85, 0)], [0.03, 0.05, 0.085], segs=7), 'wood')
        for k in range(7):
            a = 2 * math.pi * k / 7
            A(cone(V(math.cos(a) * 0.07, 0.7, math.sin(a) * 0.07), V(math.cos(a) * 0.13, 0.72, math.sin(a) * 0.13), 0.016, 4), 'white')
        return 'handR', V(0, 0, -0.085), out
    if kind == 'firemace':
        A(tube([V(0, -0.08, 0), V(0, 0.7, 0)], [0.025, 0.03], segs=6), 'dark')
        A(ellipsoid(V(0, 0.84, 0), (0.1, 0.11, 0.1), 10, 7), 'glow')
        for k in range(8):
            a = 2 * math.pi * k / 8
            A(cone(V(math.cos(a) * 0.08, 0.84, math.sin(a) * 0.08), V(math.cos(a) * 0.17, 0.86, math.sin(a) * 0.17), 0.028, 4), 'dark')
        return 'handR', V(0, 0, -0.085), out
    if kind == 'trident':
        A(tube([V(0, 0, -0.9), V(0, 0, 1.0)], 0.016, segs=6), 'dark')
        A(box(V(0, 0, 1.0), (0.26, 0.03, 0.03)), 'glow')
        for x in (-0.12, 0, 0.12):
            A(tube([V(x, 0, 1.0), V(x * 1.1, 0, 1.18 + (0.06 if x == 0 else 0)), V(x * 0.9, 0, 1.3 + (0.08 if x == 0 else 0))], [0.02, 0.016, 0.001], segs=4), 'glow')
        return 'handR', V(0, 0, -0.085), out
    if kind == 'staff':
        A(tube([V(0, 0, -0.95), V(0, 0, 0.6), V(0.03, 0, 0.75)], [0.016, 0.018, 0.012], segs=6), 'wood')
        A(ellipsoid(V(0.03, 0, 0.82), (0.05, 0.05, 0.06), 8, 5), 'glow')
        return 'handR', V(0, 0, -0.085), out
    if kind == 'bow':
        pts = [V(0, 0.05 * math.sin(math.pi * k / 10) ** 0.8 + 0.02, -0.75 + 1.5 * k / 10) for k in range(11)]
        A(tube(pts, [0.008 + 0.012 * math.sin(math.pi * k / 10) for k in range(11)], segs=5), 'wood')
        A(tube([pts[0], pts[-1]], 0.002, segs=3), 'white')
        A(tube([V(0, 0.06, -0.06), V(0, 0.06, 0.06)], 0.02, segs=6), 'gold')
        return 'handL', V(0, -0.02, -0.08), out
    if kind == 'flute':
        A(tube([V(0, 0, 0), V(-0.42, 0, 0)], 0.011, segs=6), 'gold')
        for k in range(3):
            A(torus(V(-0.05 - 0.12 * k, 0, 0), 0.012, 0.003, 8, 3, rot=Euler((0, math.pi / 2, 0))), 'accent')
        return 'handR', V(0.02, 0.02, -0.08), out
    if kind == 'book':
        A(box(V(0, 0.04, 0), (0.05, 0.16, 0.24)), 'wood')
        A(box(V(0, 0.04, 0), (0.058, 0.14, 0.2)), 'white')
        return 'handL', V(0, 0.02, -0.1), out
    if kind == 'lamp':
        A(lathe([(0.0, 0), (0.035, 0.005), (0.045, 0.02), (0.04, 0.03)], V(0, 0.03, 0), segs=10), 'wood')
        A(ellipsoid(V(0, 0.03, 0.055), (0.012, 0.012, 0.03), 6, 4), 'glow')
        return 'handL', V(0, 0.02, -0.1), out
    if kind == 'bowl':
        A(lathe([(0.0, 0), (0.05, 0.005), (0.07, 0.03), (0.075, 0.05), (0.068, 0.05)], V(0, 0.06, 0.0), segs=12), 'wood')
        A(lathe([(0.0, 0.04), (0.066, 0.042)], V(0, 0.06, 0.0), segs=12), 'white')
        return 'handR', V(0, 0.02, -0.08), out
    if kind == 'beads':
        for k in range(12):
            a = 2 * math.pi * k / 12
            A(ellipsoid(V(0, 0.04 + math.sin(a) * 0.05, -0.04 + math.cos(a) * 0.07), (0.01, 0.01, 0.01), 5, 3), 'wood')
        return 'handL', V(0, 0.0, -0.08), out
    if kind == 'firebowl':
        A(lathe([(0.0, 0), (0.06, 0.01), (0.09, 0.05), (0.085, 0.06)], V(0, 0.05, 0.0), segs=10), 'metal')
        A(ellipsoid(V(0, 0.05, 0.1), (0.05, 0.05, 0.09), 8, 5), 'glow')
        return 'hand2L', V(0, 0.02, -0.08), out
    if kind == 'umbrella':
        A(tube([V(0, 0, -0.05), V(0, 0, 0.75)], 0.008, segs=5), 'dark')
        A(lathe([(0.0, 0.9), (0.3, 0.78), (0.48, 0.66), (0.5, 0.64)], V(0, 0, 0), segs=12), 'cloth2')
        A(tube([V(0, 0, -0.05), V(0, 0.03, -0.1), V(0, 0.06, -0.06)], 0.01, segs=4), 'dark')
        return 'handL', V(0, 0.0, -0.08), out
    raise ValueError(kind)
