# Builds every character and creature for Ashwatthama: The Undying, headless:
#   python build_models.py <out.bin> [name ...]
# Needs the `bpy` module (Blender 4.2+ as a Python package). Writes one compact pack
# (quantised skinned meshes + skeletons + materials) that src/assets.js reads.
import sys, os, json, struct, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, bmesh
from mathutils import Vector, Matrix, Euler
import lib
from lib import V, SLOTS, reset, link, select_only, Builder, compute_ao
import humanoid as H
from specs import HUMANS
from mhspecs import MH
import numpy as np
import creatures
import mhchar


def three(v):
    return (v.x, v.z, -v.y)


def mesh_data(ob, bone_names, ao=True, rigid_bone=None):
    """Triangulated, split-normal vertex data in Three.js axes."""
    me = ob.data
    occl = compute_ao(ob) if ao else None
    bm = bmesh.new(); bm.from_mesh(me)
    bm.normal_update()
    dl = bm.verts.layers.deform.active
    cl = bm.verts.layers.float_color.get('col')
    gname = {g.index: g.name for g in ob.vertex_groups}
    bidx = {n: i for i, n in enumerate(bone_names)}
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    bm.verts.ensure_lookup_table()
    keymap = {}
    P, N, A, SI, SW, C = [], [], [], [], [], []
    groups = {}
    for f in bm.faces:
        tri = []
        for l in f.loops:
            v = l.vert
            n = v.normal if f.smooth else f.normal
            if n.length < 0.5:
                n = f.normal
            key = (v.index, round(n.x * 40), round(n.y * 40), round(n.z * 40))
            if key not in keymap:
                keymap[key] = len(P)
                P.append(three(v.co)); N.append(three(n.normalized()))
                A.append(occl[v.index] if occl else 1.0)
                if cl is not None:
                    c = v[cl]
                    C.append((c[0], c[1], c[2]))
                if rigid_bone is None:
                    ws = []
                    if dl is not None:
                        for gi, w in v[dl].items():
                            nm = gname.get(gi)
                            if nm in bidx and w > 0.002:
                                ws.append((w, bidx[nm]))
                    ws.sort(reverse=True); ws = ws[:4]
                    if not ws:
                        ws = [(1.0, bidx.get('hips', 1 if len(bone_names) > 1 else 0))]
                    tot = sum(w for w, _ in ws)
                    q = [int(round(w / tot * 255)) for w, _ in ws]
                    q[0] += 255 - sum(q)
                    while len(ws) < 4:
                        ws.append((0, 0)); q.append(0)
                    SI.append([b for _, b in ws]); SW.append(q)
            tri.append(keymap[key])
        groups.setdefault(f.material_index, []).append(tri)
    bm.free()
    idx, grp = [], []
    for mi in sorted(groups):
        start = len(idx)
        for t in groups[mi]:
            idx += t
        grp.append([SLOTS[mi], start, len(idx) - start])
    return dict(P=P, N=N, A=A, SI=SI, SW=SW, I=idx, groups=grp, C=C)


def pack_mesh(d, blob):
    """Appends one mesh to blob: quantised, delta-coded and byte-split so it deflates well."""
    P = d['P']
    n, m = len(P), len(d['I'])
    if n > 65535:
        raise ValueError('too many vertices')
    mn = [min(p[k] for p in P) for k in range(3)]
    mx = [max(p[k] for p in P) for k in range(3)]
    off = len(blob)
    q = []
    for p in P:
        for k in range(3):
            r = (mx[k] - mn[k]) or 1
            q.append(int(round((p[k] - mn[k]) / r * 65534 - 32767)))
    # positions: per-axis deltas (wrapping int16), low bytes then high bytes
    prev = [0, 0, 0]
    dl = []
    for i in range(n):
        for k in range(3):
            v = q[i * 3 + k]
            dl.append((v - prev[k]) & 0xffff)
            prev[k] = v
    blob += bytes(v & 0xff for v in dl) + bytes(v >> 8 for v in dl)
    blob += bytes((max(-127, min(127, int(round(c * 127)))) & 0xff for nn in d['N'] for c in nn))
    blob += bytes(int(round(max(0, min(1, a)) * 255)) for a in d['A'])
    vc = bool(d.get('C'))
    if vc:  # sRGB albedo, colour-major so each channel deflates on its own
        for k in range(3):
            blob += bytes(int(round(max(0, min(1, c[k])) * 255)) for c in d['C'])
    skinned = bool(d['SI'])
    if skinned:
        blob += bytes(b for s in d['SI'] for b in s)
        blob += bytes(w for ws in d['SW'] for w in ws)
    pi, di = 0, []
    for i in d['I']:
        di.append((i - pi) & 0xffff); pi = i
    blob += bytes(v & 0xff for v in di) + bytes(v >> 8 for v in di)
    out = dict(off=off, n=n, m=m, bb=[round(x, 5) for x in mn + mx], g=d['groups'], skin=skinned)
    if vc:
        out['vc'] = 1
    return out


def build_humanoid(name, spec):
    reset()
    sp = dict(H.DEFAULTS); sp.update(spec)
    J = H.joints(sp)
    defs, extra = H.bone_defs(J, sp)
    arm = H.make_armature(defs, legs=sp['legs'])
    body = H.body_object(J, sp)
    H.body_materials(body, defs, J, sp)
    for b in [d[0] for d in defs + extra]:
        if b not in body.vertex_groups:
            pass
    select_only(body, arm, active=arm)
    bpy.ops.object.parent_set(type='ARMATURE_AUTO')
    # accessories
    names = [d[0] for d in defs + extra]
    Bd = Builder(names)
    H.build_head(Bd, J, sp)
    H.build_outfit(Bd, J, sp)
    if sp['cracks']:
        H.vein_lines(body, Bd, sp['cracks'])
    acc = Bd.to_object('acc')
    for nm in names:
        if nm not in body.vertex_groups:
            body.vertex_groups.new(name=nm)
    # detach body from armature (keep weights) and merge
    body.parent = None
    for m in list(body.modifiers):
        body.modifiers.remove(m)
    select_only(body, acc, active=body)
    bpy.ops.object.join()
    data = mesh_data(body, names)
    bones = []
    for (n, p, h, t) in defs + extra:
        bones.append([n, names.index(p) if p else -1] + [round(c, 5) for c in three(h)])
    props = []
    for key in ('weapon', 'weapon2', 'weapon3'):
        kind = sp.get(key)
        if not kind:
            continue
        bone, grip, parts = H.build_prop(kind, sp)
        bh = dict((d[0], d[2]) for d in defs + extra)[bone]
        anchor = (J['wrist' + bone[-1]] if bone.startswith('hand') and not bone.startswith('hand2') else J['wrist2' + bone[-1]]) if bone.startswith('hand') else bh
        hand_c = lib.lerp(bh, (J['hand' + bone[-1]] if not bone.startswith('hand2') else J['hand2' + bone[-1]]), 0.45)
        Bp = Builder([bone])
        for vs, fs, slot in parts:
            Bp.add([hand_c - bh + v for v in vs], fs, slot, {bone: 1}, smooth=slot not in ('metal', 'glow', 'gold'))
        po = Bp.to_object('prop')
        pd = mesh_data(po, [bone], ao=False, rigid_bone=bone)
        props.append(dict(name=kind, bone=bone, mesh=pd))
    c, (rx, rf, rz) = H.head_center(J, sp)
    hb = J['head']
    pts = {'brow': ['head', *three(c + V(0, rf * 1.08, 0.052 * sp['head']) - hb)], 'eyes': ['head', *three(c + V(0, rf * 0.95, 0.015 * sp['head']) - hb)],
           'top': ['head', *three(J['headTop'] - hb)], 'chest': ['chest', *three(V(0, 0.12, 0.05))]}
    for S in 'LR':
        pts['hand' + S] = ['hand' + S, *three(lib.lerp(J['wrist' + S], J['hand' + S], 0.5) - J['wrist' + S])]
    height = (J['headTop'].z + 0.02)
    return dict(kind='humanoid', bones=bones, mesh=data, props=props, pts=pts, height=round(height, 4), colors=spec.get('colors', {}), glow=spec.get('glowI', 1.6), floats=not sp['legs'])


def detail_group(ob, contrast=0.12):
    """A vertex group of the vertices on a sharp colour change (both ends of any edge whose colours differ
    by more than `contrast`), for the decimator to protect. None if there are none."""
    me = ob.data
    ca = me.color_attributes.get('col')
    if ca is None:
        return None
    C = np.zeros(len(me.vertices) * 4, np.float32)
    ca.data.foreach_get('color', C)
    C = C.reshape(-1, 4)[:, :3]
    E = np.zeros(len(me.edges) * 2, np.int64)
    me.edges.foreach_get('vertices', E)
    E = E.reshape(-1, 2)
    hard = np.abs(C[E[:, 0]] - C[E[:, 1]]).max(1) > contrast
    idx = np.unique(E[hard].ravel())
    if not len(idx):
        return None
    g = ob.vertex_groups.new(name='_detail')
    g.add(idx.tolist(), 1.0, 'REPLACE')
    return g.name


def build_mh(name, spec):
    body, ob = mhchar.build(name, spec)
    dec = spec.get('decimate')
    if dec:
        md = ob.modifiers.new('dec', 'DECIMATE'); md.ratio = dec
        keep = detail_group(ob)
        if keep:   # leave colour borders (hems, tilaks, lacing) alone: collapsing them would blur the edge
            md.vertex_group = keep; md.invert_vertex_group = True; md.vertex_group_factor = 400.0
        select_only(ob)
        bpy.ops.object.modifier_apply(modifier='dec')
        if keep:
            ob.vertex_groups.remove(ob.vertex_groups[keep])
    used = set(n for n, p, j in mhchar.mh.GAME)
    for g in ob.vertex_groups:
        if g.name not in used:
            idx = g.index
            if any(any(e.group == idx and e.weight > 0.003 for e in v.groups) for v in ob.data.vertices):
                used.add(g.name)
                p = mhchar.PARENT[g.name]
                while p and p not in used:
                    used.add(p); p = mhchar.PARENT[p]
    bones, names = body.bones(used)
    data = mesh_data(ob, names, ao=spec.get('ao', True))
    L = body.local
    hb = body.heads['head']
    pts = {'brow': ['head', *[round(float(c), 5) for c in (body.eyes + body.hy * 0.03 + body.hz * 0.02 - hb)]],
           'eyes': ['head', *[round(float(c), 5) for c in (body.eyes + body.hz * 0.02 - hb)]],
           'top': ['head', *[round(float(c), 5) for c in (body.top - hb)]],
           'chest': ['chest', *[round(float(c), 5) for c in (np.array([0, 0.05, 0.12]))]]}
    for S in 'LR':
        pts['hand' + S] = ['hand' + S, *[round(float(c), 5) for c in (body.grip[S] - body.heads['hand' + S])]]
    colors = {s: '#ffffff' for s in ('skin', 'cloth', 'cloth2', 'hair', 'dark', 'eye', 'white', 'wood', 'accent', 'extra', 'sclera')}
    colors.update(spec.get('colors', {}))
    props = [mh_prop(body, kind, bone) for kind, bone in spec.get('props', [])]
    out = dict(kind='humanoid', bones=bones, mesh=data, props=props, pts=pts, height=round(body.height, 4),
               colors=colors, glow=spec.get('glowI', 1.6), floats=bool(spec.get('floats', False)))
    for k in ('scale', 'hunch'):
        if spec.get(k):
            out[k] = spec[k]
    if spec.get('arm2_splay') is not None:   # how far the second pair of arms hangs out from the first (radians)
        out['arm2Splay'] = spec['arm2_splay']
    if spec.get('arm_spread'):               # the arms held out from the body in every clip (radians)
        out['armSpread'] = spec['arm_spread']
    return out


def mh_prop(body, kind, bone):
    """A rigid prop in a hand. 'fist' props are built along +Z with the grip at the origin and turned so they
    leave the fist past the thumb (pinky knuckle -> index knuckle), Y up; 'palm' props stand on the open palm.
    Props for the second pair of hands follow that copy of the arm."""
    import items, items2
    sword = kind.startswith('sword')
    parts, mount = (items.sword_parts(kind), 'fist') if sword else items2.prop_parts(kind)
    if bone == 'hips':   # worn, not held: hung from the belt at the left hip, hilt forward and up, tip back
        lv = __import__('outfits').levels(body)
        yb = lv['waist'] + 0.02 * body.height / 1.8
        # from inside the body outwards, so a hanging arm is never taken for the hip
        hit = body.surf.ray(np.array([0.0, yb, body.heads['hips'][2] + 0.02]), np.array([1.0, 0, 0]), 0.5)
        side_x = hit[0][0] if hit else 0.16
        z = mhchar.unit(np.array([0.05, -0.8, -0.6]))
        y = mhchar.unit(np.array([0, 0, 1.0]) - z * z[2])
        mouth = np.array([side_x + 0.035, yb - 0.02, body.heads['hips'][2] + 0.035])
        org = mouth - z * 0.11
        x = np.cross(y, z)
        R = np.stack([x, y, z], 1)
        org = org - body.heads[bone]
        acc = mhchar.Acc(len(mhchar.NAMES))
        w = np.zeros(len(mhchar.NAMES)); w[mhchar.NAMES.index(bone)] = 1
        for V, F, slot, col in parts:
            acc.add(org + np.asarray(V) @ R.T, F, slot, w, col)
        ob = acc.to_object('prop_' + kind)
        return dict(name=kind, bone=bone, mesh=mesh_data(ob, [bone], ao=False, rigid_bone=bone))
    S = bone[-1]
    s = 1 if S == 'L' else -1
    J = body.J
    i1, p1, wr = J['finger2-1.%s____head' % S], J['finger5-1.%s____head' % S], J['wrist.%s____head' % S]
    if mount == 'palm':
        fdir = mhchar.unit((i1 + p1) / 2 - wr)
        z = mhchar.unit(np.cross(mhchar.unit(p1 - i1), fdir)) * s
        y = mhchar.unit(fdir - z * (z @ fdir))
        org = (wr + i1 + p1 + J['finger3-1.%s____head' % S]) / 4 + z * 0.014
    else:
        z = mhchar.unit(i1 - p1)
        y = mhchar.unit(np.array([0, 1.0, 0]) - z * z[1])
        org = body.grip[S]
    x = np.cross(y, z)
    R = np.stack([x, y, z], 1)
    sc = 1.0
    if bone.startswith('hand2'):
        a0, a2, sc = body.arm2[S]
        org = a2 + (org - a0) * sc
    org = org - body.heads[bone]
    acc = mhchar.Acc(len(mhchar.NAMES))
    w = np.zeros(len(mhchar.NAMES)); w[mhchar.NAMES.index(bone)] = 1
    flat = []
    for V, F, slot, col in parts:
        acc.add(org + (np.asarray(V) * sc) @ R.T, F, slot, w, col)
        flat += [sword and slot in ('metal', 'gold', 'white')] * len(F)
    ob = acc.to_object('prop_' + kind)
    for p, f in zip(ob.data.polygons, flat):
        p.use_smooth = not f
    return dict(name=kind, bone=bone, mesh=mesh_data(ob, [bone], ao=False, rigid_bone=bone))


def main():
    out = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else sys.argv[1]
    only = sys.argv[sys.argv.index('--') + 2:] if '--' in sys.argv else sys.argv[2:]
    blob = bytearray()
    index = {}
    todo = [(n, 'm', s) for n, s in MH.items()] + [(n, 'h', s) for n, s in HUMANS.items() if n not in MH] + [(n, 'c', f) for n, f in creatures.CREATURES.items()]
    for name, kind, spec in todo:
        if only and name not in only:
            continue
        m = build_mh(name, spec) if kind == 'm' else build_humanoid(name, spec) if kind == 'h' else spec()
        m['mesh'] = pack_mesh(m['mesh'], blob)
        for p in m.get('props', []):
            p['mesh'] = pack_mesh(p['mesh'], blob)
        index[name] = m
        print('built', name, m['mesh']['n'], 'verts', m['mesh']['m'] // 3, 'tris', 'props', len(m.get('props', [])), flush=True)
    js = json.dumps(index, separators=(',', ':')).encode()
    while len(js) % 4:
        js += b' '
    import zlib
    z = zlib.compress(bytes(blob), 9)
    with open(out, 'wb') as f:
        f.write(struct.pack('<II', len(js), len(blob)))
        f.write(js)
        f.write(z)
    print('wrote', out, len(js) + len(z) + 8, 'bytes (raw', len(blob), ')')


if __name__ == '__main__':
    main()
