# Shared helpers for the headless Blender model builder (run with the `bpy` Python module).
# Coordinates: we author in (left, forward, up) = (x, f, z) and convert to Blender (x, -f, z).
import bpy, bmesh, math, random
from mathutils import Vector, Matrix, Quaternion, Euler
from mathutils.bvhtree import BVHTree

SLOTS = ['skin', 'cloth', 'cloth2', 'gold', 'hair', 'dark', 'eye', 'glow', 'metal', 'white', 'wood', 'accent', 'extra', 'sclera']


def V(x, f, z):
    return Vector((x, -f, z))


def lerp(a, b, t):
    return a + (b - a) * t


def clamp(v, a, b):
    return a if v < a else b if v > b else v


def smooth(t):
    t = clamp(t, 0, 1)
    return t * t * (3 - 2 * t)


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for s in SLOTS:
        bpy.data.materials.new(s)


def link(name, me):
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    for s in SLOTS:
        me.materials.append(bpy.data.materials[s])
    return ob


def select_only(*obs, active=None):
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = active or obs[0]


def frame(axis):
    """Orthonormal frame (u, v, w) with w along axis."""
    w = axis.normalized()
    up = Vector((0, 0, 1)) if abs(w.z) < 0.9 else Vector((1, 0, 0))
    u = w.cross(up).normalized()
    v = w.cross(u).normalized()
    return u, v, w


class Builder:
    """Accumulates accessory geometry with per-vertex bone weights and material slots."""

    def __init__(self, bones):
        self.bm = bmesh.new()
        self.dl = self.bm.verts.layers.deform.verify()
        self.bones = bones
        self.gi = {n: i for i, n in enumerate(bones)}

    def add(self, verts, faces, mat, weights, smooth=True):
        vs = [self.bm.verts.new(v) for v in verts]
        for v in vs:
            w = weights(v.co) if callable(weights) else weights
            for b, x in w.items():
                if x > 0.001:
                    v[self.dl][self.gi[b]] = x
        mi = SLOTS.index(mat)
        for f in faces:
            try:
                face = self.bm.faces.new([vs[i] for i in f])
                face.material_index = mi
                face.smooth = smooth
            except ValueError:
                pass
        return vs

    def to_object(self, name):
        me = bpy.data.meshes.new(name)
        ob = link(name, me)
        for b in self.bones:
            ob.vertex_groups.new(name=b)
        self.bm.to_mesh(me)
        self.bm.free()
        return ob


# ---------- primitive generators: return (verts, faces) ----------

def ellipsoid(c, r, segs=12, rings=8, rot=None, shape=None):
    """r = (rx, ry, rz) in Blender axes. shape(u, v, p) may deform the local point p (Vector) before rotation."""
    verts, faces = [], []
    M = rot.to_matrix() if rot is not None and not isinstance(rot, Matrix) else rot
    for i in range(rings + 1):
        th = math.pi * i / rings
        for j in range(segs):
            ph = 2 * math.pi * j / segs
            p = Vector((math.sin(th) * math.cos(ph) * r[0], math.sin(th) * math.sin(ph) * r[1], math.cos(th) * r[2]))
            if shape:
                p = shape(i / rings, j / segs, p)
            if M is not None:
                p = M @ p
            verts.append(c + p)
    for i in range(rings):
        for j in range(segs):
            a, b = i * segs + j, i * segs + (j + 1) % segs
            c2, d = a + segs, b + segs
            if i == 0:
                faces.append((a, c2, d))
            elif i == rings - 1:
                faces.append((a, c2, b))
            else:
                faces.append((a, c2, d, b))
    # collapse pole rings: keep as is (degenerate points are fine after weld)
    return verts, faces


def tube(pts, radii, segs=8, cap=True, closed=False, flat=None, twist=0.0):
    """Sweep a circle (or ellipse if flat=(sx, sy)) along a polyline."""
    n = len(pts)
    verts, faces = [], []
    prev_u = None
    for i, p in enumerate(pts):
        if closed:
            t = (pts[(i + 1) % n] - pts[i - 1])
        else:
            t = (pts[min(i + 1, n - 1)] - pts[max(i - 1, 0)])
        u, v, w = frame(t)
        if prev_u is not None:  # minimise twisting
            u = (prev_u - w * prev_u.dot(w)).normalized()
            v = w.cross(u).normalized()
        prev_u = u
        r = radii[i] if isinstance(radii, (list, tuple)) else radii
        sx, sy = flat if flat else (1, 1)
        for j in range(segs):
            a = 2 * math.pi * j / segs + twist * i
            verts.append(p + u * math.cos(a) * r * sx + v * math.sin(a) * r * sy)
    rows = n if closed else n - 1
    for i in range(rows):
        i2 = (i + 1) % n
        for j in range(segs):
            j2 = (j + 1) % segs
            faces.append((i * segs + j, i * segs + j2, i2 * segs + j2, i2 * segs + j))
    if cap and not closed:
        c0 = len(verts); verts.append(pts[0])
        c1 = len(verts); verts.append(pts[-1])
        for j in range(segs):
            j2 = (j + 1) % segs
            faces.append((c0, j2, j))
            faces.append((c1, (n - 1) * segs + j, (n - 1) * segs + j2))
    return verts, faces


def lathe(profile, c, segs=12, axis_rot=None, scale=(1, 1)):
    """profile: list of (radius, height) from bottom to top; revolve around local z."""
    verts, faces = [], []
    M = axis_rot.to_matrix() if axis_rot is not None and not isinstance(axis_rot, Matrix) else axis_rot
    for (r, h) in profile:
        for j in range(segs):
            a = 2 * math.pi * j / segs
            p = Vector((math.cos(a) * r * scale[0], math.sin(a) * r * scale[1], h))
            if M is not None:
                p = M @ p
            verts.append(c + p)
    for i in range(len(profile) - 1):
        for j in range(segs):
            j2 = (j + 1) % segs
            faces.append((i * segs + j, i * segs + j2, (i + 1) * segs + j2, (i + 1) * segs + j))
    # caps
    if profile[0][0] > 0.0005:
        ci = len(verts); verts.append(c + (M @ Vector((0, 0, profile[0][1])) if M is not None else Vector((0, 0, profile[0][1]))))
        for j in range(segs):
            faces.append((ci, (j + 1) % segs, j))
    if profile[-1][0] > 0.0005:
        k = len(profile) - 1
        ci = len(verts); verts.append(c + (M @ Vector((0, 0, profile[-1][1])) if M is not None else Vector((0, 0, profile[-1][1]))))
        for j in range(segs):
            faces.append((ci, k * segs + j, k * segs + (j + 1) % segs))
    return verts, faces


def box(c, size, rot=None, taper=1.0):
    sx, sy, sz = size[0] / 2, size[1] / 2, size[2] / 2
    M = rot.to_matrix() if rot is not None and not isinstance(rot, Matrix) else rot
    vs = []
    for z in (-sz, sz):
        k = 1 if z < 0 else taper
        for (x, y) in ((-sx, -sy), (sx, -sy), (sx, sy), (-sx, sy)):
            p = Vector((x * k, y * k, z))
            vs.append(c + (M @ p if M is not None else p))
    faces = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    return vs, faces


def cone(base, tip, r, segs=6, r2=0.0):
    axis = tip - base
    u, v, w = frame(axis)
    verts, faces = [], []
    for j in range(segs):
        a = 2 * math.pi * j / segs
        verts.append(base + (u * math.cos(a) + v * math.sin(a)) * r)
    if r2 > 0:
        for j in range(segs):
            a = 2 * math.pi * j / segs
            verts.append(tip + (u * math.cos(a) + v * math.sin(a)) * r2)
        for j in range(segs):
            j2 = (j + 1) % segs
            faces.append((j, j2, segs + j2, segs + j))
        ci = len(verts); verts.append(tip)
        for j in range(segs):
            faces.append((ci, segs + j, segs + (j + 1) % segs))
    else:
        ti = len(verts); verts.append(tip)
        for j in range(segs):
            faces.append((j, (j + 1) % segs, ti))
    bi = len(verts); verts.append(base)
    for j in range(segs):
        faces.append((bi, (j + 1) % segs, j))
    return verts, faces


def torus(c, R, r, segs=16, rsegs=6, rot=None, scale=(1, 1, 1), arc=2 * math.pi):
    verts, faces = [], []
    M = rot.to_matrix() if rot is not None and not isinstance(rot, Matrix) else rot
    full = arc >= 2 * math.pi - 1e-6
    n = segs if full else segs + 1
    for i in range(n):
        a = arc * i / segs
        for j in range(rsegs):
            b = 2 * math.pi * j / rsegs
            p = Vector(((R + r * math.cos(b)) * math.cos(a) * scale[0], (R + r * math.cos(b)) * math.sin(a) * scale[1], r * math.sin(b) * scale[2]))
            verts.append(c + (M @ p if M is not None else p))
    for i in range(segs):
        i2 = (i + 1) % n if full else i + 1
        for j in range(rsegs):
            j2 = (j + 1) % rsegs
            faces.append((i * rsegs + j, i2 * rsegs + j, i2 * rsegs + j2, i * rsegs + j2))
    return verts, faces


def slab(grid, thick=0.012, normal_hint=None):
    """grid: rows of points (a curved sheet). Builds a thin closed slab so both sides render."""
    rows, cols = len(grid), len(grid[0])
    verts, faces = [], []
    # per-point normal from neighbours
    def nrm(i, j):
        a = grid[min(i + 1, rows - 1)][j] - grid[max(i - 1, 0)][j]
        b = grid[i][min(j + 1, cols - 1)] - grid[i][max(j - 1, 0)]
        n = a.cross(b)
        if n.length < 1e-9:
            n = normal_hint or Vector((0, 1, 0))
        return n.normalized()
    for side in (1, -1):
        for i in range(rows):
            for j in range(cols):
                verts.append(grid[i][j] + nrm(i, j) * thick * 0.5 * side)
    off = rows * cols
    for i in range(rows - 1):
        for j in range(cols - 1):
            a, b, c2, d = i * cols + j, i * cols + j + 1, (i + 1) * cols + j + 1, (i + 1) * cols + j
            faces.append((a, b, c2, d))
            faces.append((off + a, off + d, off + c2, off + b))
    # rim
    border = [(0, j) for j in range(cols)] + [(i, cols - 1) for i in range(1, rows)] + [(rows - 1, j) for j in range(cols - 2, -1, -1)] + [(i, 0) for i in range(rows - 2, 0, -1)]
    for k in range(len(border)):
        (i1, j1), (i2, j2) = border[k], border[(k + 1) % len(border)]
        a, b = i1 * cols + j1, i2 * cols + j2
        faces.append((a, off + a, off + b, b))
    return verts, faces


def transform(vf, M):
    vs, fs = vf
    return [M @ v for v in vs], fs


def compute_ao(ob, rays=20, dist=0.32, strength=0.9):
    """Per-vertex ambient occlusion by ray casting against the mesh itself."""
    me = ob.data
    bm = bmesh.new(); bm.from_mesh(me)
    bvh = BVHTree.FromBMesh(bm)
    rnd = random.Random(7)
    dirs = []
    for k in range(rays):  # cosine-weighted hemisphere samples around +Z
        u1, u2 = (k + rnd.random()) / rays, rnd.random()
        rr = math.sqrt(u1); th = 2 * math.pi * u2
        dirs.append(Vector((rr * math.cos(th), rr * math.sin(th), math.sqrt(max(0, 1 - u1)))))
    out = []
    for v in bm.verts:
        n = v.normal
        if n.length < 0.5:
            out.append(1.0); continue
        u, vv, w = frame(n)
        occ = 0.0
        o = v.co + n * 0.003
        for d in dirs:
            dd = u * d.x + vv * d.y + w * d.z
            hit = bvh.ray_cast(o, dd, dist)
            if hit[0] is not None:
                occ += 1 - (hit[3] / dist) * 0.5
        out.append(clamp(1 - strength * occ / rays, 0.38, 1))
    bm.free()
    return out
