"""Esculpe las piezas originales de Mar Revuelto con Blender y las saca a public/modelos/.
    python -m venv bl && bl/bin/pip install bpy scikit-image
    bl/bin/python herramientas/blender/esculpe.py [calavera puno centella honda] [--fotos carpeta]
La forma se esculpe sumando y restando volúmenes suaves; Blender la limpia, la aligera, le pasa las normales finas y la exporta.
Ejes al esculpir: x derecha, y arriba, z hacia el frente (los de three)."""
import sys, os, math
import numpy as np
import bpy
from skimage.measure import marching_cubes

AQUI = os.path.dirname(os.path.abspath(__file__)); SALE = os.path.join(AQUI, '..', '..', 'public', 'modelos')
V = lambda *a: np.array(a, np.float32)

# ---------- volúmenes ----------
def largo(p): return np.sqrt((p * p).sum(-1))
def rota(ang):
    x, y, z = ang; cx, sx, cy, sy, cz, sz = math.cos(x), math.sin(x), math.cos(y), math.sin(y), math.cos(z), math.sin(z)
    return (np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]]) @ np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]]) @ np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]])).astype(np.float32)
def elip(p, c, r, ang=(0, 0, 0)):
    q = (p - V(*c)) @ rota(ang); r = V(*r); k0 = largo(q / r); k1 = largo(q / (r * r)); return k0 * (k0 - 1) / np.maximum(k1, 1e-6)
def caps(p, a, b, ra, rb=None):
    a, b = V(*a), V(*b); rb = ra if rb is None else rb; ab = b - a; h = np.clip(((p - a) @ ab) / (ab @ ab), 0, 1); return largo(p - a - h[..., None] * ab) - (ra + (rb - ra) * h)
def caja(p, c, h, r, ang=(0, 0, 0)):
    q = np.abs((p - V(*c)) @ rota(ang)) - V(*h) + r; return largo(np.maximum(q, 0)) + np.minimum(q.max(-1), 0) - r
def une(a, b, k): h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h)
def quita(a, b, k): return -une(-a, b, k)
def ruido(p, f, s=0.):  # valor suave, tres octavas
    out = 0
    for o in range(3):
        q = p * f * 2 ** o + s + 17 * o; i = np.floor(q); t = q - i; t = t * t * (3 - 2 * t); r = 0
        for d in range(8):
            e = np.array([d & 1, d >> 1 & 1, d >> 2 & 1]); g = i + e; h = np.sin(g.astype(np.float64) @ np.array([12.9898, 78.233, 37.719])) * 43758.5453; h = h - np.floor(h); r = r + h * np.prod(np.where(e, t, 1 - t), -1)
        out = out + r * .5 ** (o + 1)
    return out.astype(np.float32)

# ---------- de volumen a malla de Blender ----------
def malla(nombre, f, lo, hi, paso, caras, mat, color=None, suaviza=2):
    ejes = [np.arange(l, h, paso, np.float32) for l, h in zip(lo, hi)]; vol = np.empty([len(e) for e in ejes], np.float32)
    for i, x in enumerate(ejes[0]):  # por rebanadas, para no llenar la memoria
        Y, Z = np.meshgrid(ejes[1], ejes[2], indexing='ij'); vol[i] = f(np.stack([np.full_like(Y, x), Y, Z], -1))
    v, t, _, _ = marching_cubes(vol, 0, spacing=(paso,) * 3); v = v.astype(np.float32) + V(*lo)
    me = bpy.data.meshes.new(nombre); me.from_pydata([(a, -c, b) for a, b, c in v], [], t.tolist()); me.update()
    fino = bpy.data.objects.new(nombre + '_fino', me); bpy.context.collection.objects.link(fino)
    s = fino.modifiers.new('s', 'SMOOTH'); s.factor = .5; s.iterations = suaviza
    aplica(fino); fino.data.shade_smooth()
    o = fino.copy(); o.data = fino.data.copy(); o.name = nombre; bpy.context.collection.objects.link(o)
    d = o.modifiers.new('d', 'DECIMATE'); d.ratio = min(1, caras / len(o.data.polygons)); d.use_symmetry = False
    n = o.modifiers.new('n', 'DATA_TRANSFER'); n.object = fino; n.use_loop_data = True; n.data_types_loops = {'CUSTOM_NORMAL'}; n.loop_mapping = 'POLYINTERP_NEAREST'
    aplica(o); bpy.data.objects.remove(fino)
    if color is not None:
        P = np.array([w.co for w in o.data.vertices], np.float32); P = np.stack([P[:, 0], P[:, 2], -P[:, 1]], -1); N = np.array([w.normal for w in o.data.vertices], np.float32); N = np.stack([N[:, 0], N[:, 2], -N[:, 1]], -1)
        b0 = f(P); ao = sum(np.clip((f(P + N * h) - b0) / h, 0, 1) * w for h, w in ((.04, .3), (.1, .3), (.22, .25), (.4, .15)))
        c = np.clip(color(P, N, ao), 0, 1); at = o.data.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT'); at.data.foreach_set('color', np.concatenate([c, np.ones((len(c), 1))], 1).astype(np.float32).ravel()); o.data.color_attributes.render_color_index = 0
    o.data.materials.append(mat); return o
def aplica(o):
    bpy.context.view_layer.objects.active = o; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True)
    for m in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)
def material(nombre, color, metal=0, rugoso=.7, luz=0, vcol=False):
    m = bpy.data.materials.new(nombre); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; c = hexa(color); b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Metallic'].default_value = metal; b.inputs['Roughness'].default_value = rugoso
    if luz: b.inputs['Emission Color'].default_value = (*c, 1); b.inputs['Emission Strength'].default_value = luz
    if vcol: a = m.node_tree.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'Color'; m.node_tree.links.new(a.outputs[0], b.inputs['Base Color'])
    return m
def hexa(h): c = np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]); return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
def mezcla(a, b, t): return a + (b - a) * np.clip(t, 0, 1)[..., None]
def tubo(nombre, P, R, mat, lados=8):
    cu = bpy.data.curves.new(nombre, 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = 1; cu.bevel_resolution = max(0, lados // 4 - 1); cu.use_fill_caps = True; s = cu.splines.new('POLY'); s.points.add(len(P) - 1)
    for q, p, r in zip(s.points, P, R): q.co = (p[0], -p[2], p[1], 1); q.radius = r
    o = bpy.data.objects.new(nombre, cu); bpy.context.collection.objects.link(o); bpy.context.view_layer.objects.active = o; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.ops.object.convert(target='MESH'); o = bpy.context.object; o.data.materials.append(mat); o.data.shade_smooth(); return o
def engrane(nombre, c, r, hueco, dientes, grueso, mat, ang=(0, 0, 0)):
    n = dientes * 8; v, caras = [], []
    for z in (-1, 1):
        for i in range(n):
            a = i / n * math.tau; k = (i % 8) / 8; d = np.interp(k, [0, .12, .22, .5, .6, .72, 1], [.84, .84, 1, 1, .84, .84, .84])
            for q in (hueco, r * d): v.append((V(math.cos(a) * q, math.sin(a) * q, z * grueso / 2) @ rota(ang).T) + V(*c))
    for i in range(n):
        j = (i + 1) % n; A, B, C, D = 2 * i, 2 * i + 1, 2 * j, 2 * j + 1; s = 2 * n
        caras += [(A, C, D, B), (A + s, B + s, D + s, C + s), (B, D, D + s, B + s), (A, A + s, C + s, C)]
    me = bpy.data.meshes.new(nombre); me.from_pydata([(p[0], -p[2], p[1]) for p in v], [], caras); me.update(); o = bpy.data.objects.new(nombre, me); bpy.context.collection.objects.link(o)
    b = o.modifiers.new('b', 'BEVEL'); b.width = grueso * .14; b.segments = 2; b.limit_method = 'ANGLE'; b.angle_limit = .6; aplica(o); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode='OBJECT'); o.data.shade_smooth_by_angle(angle=.6) if hasattr(o.data, 'shade_smooth_by_angle') else o.data.shade_smooth(); o.data.materials.append(mat); return o

# ==========================================
def calavera():
    """Hueso viejo de mar: anatomía de verdad, grietas soldadas en oro, un aro de engranaje en el ojo izquierdo y brasas adentro."""
    S = (-1, 1)
    def craneo(p):
        q = p.copy(); q[..., 0] = np.abs(q[..., 0])  # simétrico: se esculpe medio
        d = elip(q, (0, .40, -.20), (.755, .76, .95)); d = une(d, elip(q, (0, .46, .26), (.60, .52, .50)), .22)
        d = une(d, elip(q, (0, .02, -.72), (.42, .40, .34)), .2)                                   # nuca
        d = quita(d, elip(q, (.93, .10, .42), (.27, .46, .46), (0, .25, 0)), .13)                    # sien
        d = une(d, caps(q, (.10, .155, .80), (.36, .235, .74), .085, .10), .09); d = une(d, caps(q, (.36, .235, .74), (.585, .09, .50), .095, .075), .08)   # ceja, caída hacia adentro
        d = une(d, elip(q, (0, -.40, .50), (.35, .34, .36)), .14)                                   # maxilar
        d = une(d, caps(q, (.30, -.27, .72), (.55, -.23, .52), .105, .085), .09); d = une(d, caps(q, (.55, -.23, .52), (.70, -.13, .08), .075, .05), .05); d = une(d, caps(q, (.70, -.13, .08), (.68, -.08, -.16), .05, .07), .06)  # pómulo y su arco
        d = une(d, caps(q, (.585, .09, .50), (.56, -.20, .53), .062, .07), .05)                       # borde de afuera de la cuenca
        d = une(d, elip(q, (.62, -.32, -.22), (.13, .20, .16)), .08)                                 # detrás de la oreja
        d = quita(d, elip(q, (.315, -.015, .86), (.225, .185, .50), (.05, .16, -.30)), .045)           # cuenca, brava
        d = quita(d, elip(q, (.30, -.03, .46), (.165, .14, .22)), .05)
        d = une(d, caps(q, (0, .12, .80), (0, -.085, .915), .062, .052), .055)                          # hueso de la nariz
        d = quita(d, elip(q, (.052, -.305, .88), (.068, .135, .30), (0, 0, .28)), .02); d = quita(d, elip(q, (0, -.19, .92), (.055, .09, .26)), .025)
        d = une(d, caps(q, (0, -.22, .70), (0, -.42, .84), .014, .02), .015)                            # tabique
        d = quita(d, elip(q, (.47, -.52, .50), (.15, .17, .26)), .08)                                 # mejilla hundida
        d = quita(d, elip(q, (0, -.60, -.05), (.30, .30, .42)), .1)                                    # por debajo, hueco
        for i in range(7):                                                                          # raíces de los dientes
            a = (i + .5) * .205; d = une(d, caps(q, (math.sin(a) * .325, -.47, .43 + math.cos(a) * .40), (math.sin(a) * .315, -.60, .42 + math.cos(a) * .395), .030, .036), .03)
        d = d + (ruido(p, 5.) - .44) * .035 + (ruido(p, 17., 5.) - .44) * .010
        # grietas y mellas del lado derecho
        for (c, r) in (((.46, .93, .18), .10), ((.60, .78, -.05), .07), ((-.58, .30, .46), .035)): d = quita(d, elip(p, c, (r, r * .8, r * 1.1)) + (ruido(p, 9.) - .44) * .09, .02)
        return d
    def quijada(p):
        q = p.copy(); q[..., 0] = np.abs(q[..., 0]); d = caps(q, (0, -1.06, .74), (.20, -1.04, .70), .115, .115); d = une(d, caps(q, (.20, -1.04, .70), (.47, -.90, .22), .112, .10), .07)
        d = une(d, elip(q, (.10, -1.13, .80), (.12, .07, .07)), .06); d = une(d, caps(q, (.47, -.90, .22), (.54, -.80, .0), .10, .085), .06)
        ram = elip(q, (.555, -.52, -.04), (.052, .40, .165), (.12, 0, -.06)); d = une(d, ram, .06); d = une(d, elip(q, (.565, -.19, -.13), (.07, .075, .07)), .05); d = une(d, caps(q, (.545, -.30, .06), (.54, -.17, .10), .035, .022), .04)
        for i in range(6): a = (i + .5) * .215; d = une(d, caps(q, (math.sin(a) * .30, -.98, .40 + math.cos(a) * .37), (math.sin(a) * .30, -.86, .40 + math.cos(a) * .375), .034, .032), .035)
        return d + (ruido(p, 6., 3.) - .44) * .03 + (ruido(p, 18., 8.) - .44) * .009
    H = lambda h: hexa(h)
    def hueso(P, N, ao):
        c = mezcla(np.tile(H('#dccba4'), (len(P), 1)), H('#b0905f'), (ruido(P, 3.2) - .38) * 3.6); c = mezcla(c, H('#8d7250'), (ruido(P, 8., 4.) - .50) * 3.6)
        c = mezcla(c, H('#6f8f7f'), np.clip((-.55 - P[:, 1]) * .35 + (ruido(P, 4., 9.) - .5) * 1.4, 0, .4))  # verdín del mar por abajo
        return mezcla(np.tile(H('#3a2420'), (len(P), 1)), c, ao * 1.2 + .1)
    mh = material('hueso', '#efe4c8', vcol=True); mo = material('oro', '#e2a52e', metal=1, rugoso=.3); md = material('diente', '#eadcb8', rugoso=.4, vcol=True); ml = material('brasa', '#00ddff', luz=3); mz = material('laton', '#a8722c', metal=1, rugoso=.4)
    L = [malla('craneo', craneo, (-.95, -.85, -1.3), (.95, 1.3, 1.1), .0135, 13000, mh, hueso), malla('quijada', quijada, (-.75, -1.35, -.4), (.75, 0, 1.05), .0125, 6000, mh, hueso)]
    # dientes, uno a uno, cada cual con su defecto; uno es de oro y falta otro
    rng = np.random.default_rng(8)
    def diente(p, x, y, z, a, w, h, arriba, k): 
        q = (p - V(x, y, z)) @ rota((0, a, k)); t = np.clip(q[..., 1] / h * (1 if arriba else -1) * .5 + .5, 0, 1); q = q / np.stack([1 - .22 * t, np.ones_like(t), 1 - .3 * t], -1); e = np.abs(q) - V(w, h, .05) + .032; return (largo(np.maximum(e, 0)) + np.minimum(e.max(-1), 0) - .032) * .8
    D, O = [], []
    for arr in (True, False):
        n = 7 if arr else 6; paso = .205 if arr else .215; R = (.318, .40) if arr else (.298, .375); y0 = -.695 if arr else -.795
        for i in range(-n, n):
            if (arr and i == 3) : continue
            a = (i + .5) * paso; ancho = [.050, .043, .046, .044, .046, .052, .05][min(abs(i + .5).__int__(), 6)] * (1.08 if arr else .92); alto = [.105, .092, .118, .088, .08, .078, .07][min(abs(i + .5).__int__(), 6)]
            T = (math.sin(a) * R[0], y0 + rng.uniform(-.012, .012), (.42 if arr else .40) + math.cos(a) * R[1], a + rng.uniform(-.09, .09), ancho, alto, arr, rng.uniform(-.06, .06)); (O if (arr and i == -3) else D).append(T)
    fd = lambda T: (lambda p: np.min(np.stack([diente(p, *t) for t in T]), 0))
    marfil = lambda P, N, ao: mezcla(np.tile(H('#6e4f35'), (len(P), 1)), mezcla(np.tile(H('#e2d2a6'), (len(P), 1)), H('#b58e50'), (ruido(P, 11.) - .42) * 3), ao * 1.25 + .12)
    L += [malla('dientes', fd(D), (-.45, -.95, .15), (.45, -.52, .95), .0085, 6500, md, marfil, 1), malla('diente_oro', fd(O), (-.45, -.85, .3), (.0, -.52, .95), .0085, 700, mo, None, 1)]
    # oro en las grietas: un camino que camina por la superficie
    def pega(p):
        for _ in range(14):
            d = craneo(p[None])[0]; g = np.array([(craneo((p + e)[None])[0] - craneo((p - e)[None])[0]) for e in np.eye(3, dtype=np.float32) * .01]); g /= np.linalg.norm(g) + 1e-6; p = (p - g * d).astype(np.float32)
        return p, g.astype(np.float32)
    def grieta(p0, dirs, n, r0, sem, hijos=()):
        r = np.random.default_rng(sem); p, g = pega(V(*p0)); d = V(*dirs); P = [p - g * .012]
        for i in range(n):
            d = d + r.normal(0, .55, 3).astype(np.float32); d -= g * (d @ g); d /= np.linalg.norm(d); d = (d * .6 + V(*dirs) / np.linalg.norm(dirs) * .4); p, g = pega(p + d * .052); P.append(p - g * .004)
            if i in hijos and n > 7: grieta(p, d + np.cross(g, d) * r.choice([-1.2, 1.2]), max(5, n // 2), r0 * .7, sem * 7 + i)
        L.append(tubo('grieta', P, [r0 * (1 - .8 * k / n) * r.uniform(.75, 1.25) for k in range(n + 1)], mo, 8))
    grieta((.42, .88, .35), (-.5, -.55, .45), 15, .021, 3, (4, 8, 11)); grieta((.5, .9, .1), (.1, .1, -1), 14, .019, 5, (5, 9)); grieta((-.6, .3, .45), (.35, 1, -.1), 12, .015, 11, (5,))
    # el ojo de engranaje, encajado en la cuenca, y las brasas
    L += [engrane('aro', (.325, -.02, .775), .275, .165, 11, .075, mz, (.03, .42, 0)), engrane('aro2', (.335, -.02, .80), .185, .135, 16, .06, mo, (.03, .42, .1))]
    for s, r in ((1, .088), (-1, .06)): bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=12, radius=r, location=(s * .30, -.60, -.02)); o = bpy.context.object; o.name = 'brasa'; o.data.materials.append(ml); o.data.shade_smooth(); L.append(o)
    return L

def puno():
    """Puño derecho cerrado, visto desde quien pega: nudillos al frente (z+), dorso arriba, vendaje en la muñeca."""
    dedos = [(-.345, .135, .985), (-.115, .15, 1.04), (.115, .142, 1.0), (.325, .125, .90)]
    def mano(p):
        d = caja(p, (-.01, -.02, -.22), (.42, .20, .42), .15); d = une(d, elip(p, (-.30, -.14, -.28), (.21, .19, .34), (0, .2, 0)), .12); d = une(d, caps(p, (0, -.01, -.55), (0, -.01, -1.12), .255, .225), .16)
        d = quita(d, elip(p, (0, -.36, -.35), (.22, .13, .32)), .1)
        F = 9.
        for i, (x, r, k) in enumerate(dedos):
            m = V(x, .125 * k - (.03 if i == 3 else 0), .215 * k); a = V(x * .97, -.215 * k, .345 * k); b = V(x * .90, -.315 * k, .02); c = V(x * .86, -.17, -.06)
            f = caps(p, m, a, r, r * .90); f = une(f, elip(p, m + V(0, .015, .0), (r * 1.10, r * 1.02, r * 1.10)), .05); f = une(f, elip(p, a, (r * .98, r * .98, r * .98)), .04); f = une(f, caps(p, a, b, r * .88, r * .80), .035); f = une(f, caps(p, b, c, r * .80, r * .72), .03)
            F = une(F, f, .018) if i else f                                                  # los dedos se tocan pero no se funden
            d = une(d, caps(p, m + V(0, .055, -.10), (x * .55, .165, -.56), .034, .022), .055)          # tendones
        d = une(d, F, .05)
        t = caps(p, (-.36, -.13, -.42), (-.485, -.20, -.02), .165, .135); t = une(t, elip(p, (-.485, -.20, -.02), (.148, .145, .15)), .05); t = une(t, caps(p, (-.485, -.20, -.02), (-.33, -.385, .285), .128, .115), .045); t = une(t, caps(p, (-.33, -.385, .285), (-.03, -.425, .335), .113, .092), .04)
        d = une(d, t, .045)
        # pliegues de los nudillos y la uña del pulgar
        for (x, r, k) in dedos: 
            for h in (-.028, .0, .028): d = quita(d, caps(p, (x - .05, -.215 * k + h, .345 * k + r * .97), (x + .05, -.215 * k + h, .345 * k + r * .97), .006), .012)
        d = quita(d, elip(p, (.02, -.425, .435), (.075, .062, .022), (0, 0, 0)), .012)
        return d + (ruido(p, 7.) - .44) * .016
    def venda(p):  # lona enrollada: cada vuelta se monta sobre la anterior y el borde se levanta
        z = p[..., 2] + p[..., 0] * .20 + p[..., 1] * .08; v = (z + .60) * 7.2; k = v - np.floor(v)
        d = caps(p, (0, -.01, -.50), (0, -.01, -1.14), .262, .250) - .030 * (1 - k) - .012 * np.exp(-((k - .06) / .07) ** 2)
        return np.maximum(d + (ruido(p * V(1, 1, 3), 6., 2.) - .44) * .022, np.abs(p[..., 2] + .84) - .30)
    def piel(P, N, ao):
        c = mezcla(np.tile(hexa('#5e2c1b'), (len(P), 1)), np.tile(hexa('#a86a42'), (len(P), 1)), ao * 1.35)
        rojo = np.zeros(len(P))                                                        # nudillos y coyunturas, más encendidos
        for x, r, k in dedos: rojo = np.maximum.reduce([rojo, 1 - largo(P - V(x, .15 * k, .27)) * 4.4, .9 - largo(P - V(x, -.215 * k, .45)) * 4.8])
        c = mezcla(c, hexa('#bd6a48'), np.clip(rojo, 0, .65)); raya = np.zeros(len(P))
        for i, (x, r, k) in enumerate(dedos):                                          # arrugas de cada coyuntura, dibujadas
            for h in (-.045, -.005, .035): raya = np.maximum(raya, np.exp(-((P[:, 1] + .215 * k - h - .18 * (P[:, 0] - x) ** 2) / .0075) ** 2) * (np.abs(P[:, 0] - x) < r * .62) * (P[:, 2] > .30))
            for h in (.0, .05): raya = np.maximum(raya, .8 * np.exp(-((P[:, 2] - .20 - h) / .008) ** 2) * (np.abs(P[:, 0] - x) < r * .5) * (P[:, 1] > .12))
            if i: m = (x + dedos[i - 1][0]) / 2; raya = np.maximum(raya, .9 * np.exp(-((P[:, 0] - m) / .016) ** 2) * (P[:, 2] > .12))    # entre dedo y dedo
        return mezcla(c, hexa('#4a2015'), np.clip(raya, 0, .85))
    def tela(P, N, ao):
        z = P[:, 2] + P[:, 0] * .20 + P[:, 1] * .08; v = (z + .60) * 7.2; k = v - np.floor(v)
        c = mezcla(np.tile(hexa('#b39c72'), (len(P), 1)), hexa('#8d7550'), (ruido(P, 9.) - .42) * 3.2); return mezcla(c, hexa('#4f3c26'), np.exp(-((k - .97) / .07) ** 2) * .85 + (1 - ao) * .5)
    mo = material('laton', '#c98f2e', metal=1, rugoso=.35); ml = material('rayo', '#00ddff', luz=2.5)
    L = [malla('mano', mano, (-.72, -.62, -1.05), (.55, .42, .62), .0105, 13000, material('piel', '#b9774c', vcol=True), piel), malla('venda', venda, (-.42, -.42, -1.18), (.42, .42, -.5), .011, 5000, material('venda', '#efe6d2', vcol=True), tela, 1)]
    L += [engrane('placa', (0, .285, -.86), .155, .05, 9, .05, mo, (math.pi / 2, 0, 0))]; bpy.ops.mesh.primitive_uv_sphere_add(segments=18, ring_count=10, radius=.062, location=(0, .86, .29)); o = bpy.context.object; o.name = 'rayo'; o.data.materials.append(ml); o.data.shade_smooth(); L.append(o)
    return L

def centella():
    """La Centella: hoja larga de sección en rombo con línea de temple, guarda de engranaje calada y mango trenzado. Punta hacia y+, origen en la guarda."""
    acero = material('acero', '#cfd8e6', metal=1, rugoso=.22, vcol=True); oro = material('laton', '#d79a30', metal=1, rugoso=.3); L = []
    n, v, col, caras = 90, [], [], []; largo_h = 4.25
    for i in range(n + 1):
        t = i / n; y = t * largo_h; cx = .36 * t * t; tang = math.atan2(.72 * t / largo_h * 1.0, 1); w = .150 - .028 * t; punta = np.clip((t - .945) / .055, 0, 1); w2 = w * (1 - punta ** 1.6); g = .036 * (1 - .35 * t) * (1 - punta * .7)
        # filo (x+), plano del temple, lomo (x-)
        perfil = [(w - (w - w2) * 1.0 - (0 if punta < 1 else 0), 0), (w * .30 * (1 - punta * .5) , g), (-w * .55, g * .98), (-w, g * .42), (-w, -g * .42), (-w * .55, -g * .98), (w * .30 * (1 - punta * .5), -g)]
        if punta > 0: perfil = [(-w + (a + w) * (1 - punta ** 1.8), b * (1 - punta ** 3)) for a, b in [(w, 0)] + perfil[1:]]
        for k, (a, b) in enumerate(perfil): v.append((cx + a * math.cos(tang), y - a * math.sin(tang), b))
        ola = .5 + .5 * math.sin(i * .9) * math.sin(i * .37 + 1); col += [hexa('#ffffff'), mezcla(hexa('#aebfd6')[None], hexa('#eaf2fb'), np.array([ola]))[0], hexa('#7387a6'), hexa('#3d4c68'), hexa('#3d4c68'), hexa('#7387a6'), mezcla(hexa('#aebfd6')[None], hexa('#eaf2fb'), np.array([ola]))[0]]
    m = 7
    for i in range(n):
        for k in range(m): a, b = i * m + k, i * m + (k + 1) % m; caras.append((a, a + m, b + m, b))
    caras.append(tuple(range(m)))
    me = bpy.data.meshes.new('hoja'); me.from_pydata([(p[0], -p[2], p[1]) for p in v], [], caras); me.update(); o = bpy.data.objects.new('hoja', me); bpy.context.collection.objects.link(o); at = me.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT'); at.data.foreach_set('color', np.concatenate([np.array(col), np.ones((len(col), 1))], 1).astype(np.float32).ravel()); me.materials.append(acero)
    bpy.context.view_layer.objects.active = o; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode='OBJECT'); L.append(o)
    L += [engrane('guarda', (0, -.03, 0), .46, .30, 12, .085, oro, (math.pi / 2, 0, 0)), engrane('guarda2', (0, -.03, 0), .20, .06, 24, .13, oro, (math.pi / 2, 0, 0))]
    for i in range(6): a = i * math.tau / 6 + .2; L.append(tubo('rayo', [(math.cos(a) * .15, -.03, math.sin(a) * .15), (math.cos(a + .28) * .24, -.03, math.sin(a + .28) * .24), (math.cos(a + .05) * .33, -.03, math.sin(a + .05) * .33)], [.032, .024, .032], oro, 8))
    def mango(p):
        y = p[..., 1]; r = .118 + .012 * np.cos((y + .85) * 2.6); d = np.sqrt((p[..., 0] / 1.12) ** 2 + (p[..., 2] / .86) ** 2) - r; d = np.maximum(d, np.abs(y + .86) - .74); a = np.arctan2(p[..., 2], p[..., 0]) / math.tau
        t = 9e9
        for s in (1, -1): f = np.abs(((y * 2.35 + s * a * 1.0) % .5) - .25); t = np.minimum(t, f)
        return d - np.clip((.155 - t) * .22, 0, .022)                                          # la trenza deja rombos hundidos
    pelo = lambda P, N, ao: mezcla(np.tile(hexa('#c9b98f'), (len(P), 1)), hexa('#16233f'), np.clip((np.sqrt((P[:, 0] / 1.12) ** 2 + (P[:, 2] / .86) ** 2) - (.118 + .012 * np.cos((P[:, 1] + .85) * 2.6)) - .004) * 160, 0, 1)) * (.55 + .5 * ao)[:, None]
    L.append(malla('mango', mango, (-.2, -1.65, -.2), (.2, -.08, .2), .0075, 9000, material('trenza', '#16233f', vcol=True, rugoso=.8), pelo, 1))
    L += [tubo('casquillo', [(0, -.10, 0), (0, -.20, 0)], [.145, .142], oro, 20), tubo('pomo', [(0, -1.56, 0), (0, -1.62, 0), (0, -1.72, 0), (0, -1.78, 0)], [.14, .165, .15, .06], oro, 20), engrane('ojo', (0, -1.68, .13), .07, .02, 8, .07, material('rayo', '#00ddff', luz=2.5))]
    return L

def honda():
    """Honda de palo de guayabo: la horqueta con su corteza pelada, amarres de soga y dos argollas de latón. Mira hacia z-, mango abajo."""
    R = [((0, -1.35, 0), (.02, -.55, 0), .125, .118), ((.02, -.55, 0), (0, .02, 0), .118, .135), ((0, .02, 0), (-.30, .38, .01), .115, .098), ((-.30, .38, .01), (-.47, .98, 0), .098, .082), ((0, .02, 0), (.27, .36, -.01), .112, .096), ((.27, .36, -.01), (.45, .96, 0), .096, .08)]
    def palo(p):
        q = p + (ruido(p, 1.6)[..., None] - .44) * V(.10, 0, .08); d = 9.
        for a, b, r0, r1 in R: d = une(d, caps(q, a, b, r0, r1), .055)
        for c, r in (((.10, -.80, .06), .05), ((-.09, -.28, .07), .045), ((-.40, .62, .07), .035), ((.12, -.05, -.10), .05)): d = une(d, elip(q, c, (r, r * 1.2, r)), .05)   # nudos
        d = d + (ruido(p * V(1, .22, 1), 13.) - .44) * .022 + np.sin((p[..., 0] + p[..., 2]) * 60 + ruido(p, 3.) * 9) * .0018
        for x, y in ((-.462, .87), (.442, .85)): d = quita(d, np.abs(largo(np.stack([p[..., 0] - x, p[..., 2]], -1)) - .098) + np.abs(p[..., 1] - y) - .022, .01)
        return d
    def soga(p):
        y = p[..., 1]; d = 9.
        for c, h, r in (((.01, -.95, 0), .24, .148), ((0, .0, 0), .05, .17)):
            k = largo(np.stack([p[..., 0] - c[0], p[..., 2] - c[2]], -1)) - r - .016 * np.abs(np.sin((y * 26 + np.arctan2(p[..., 2], p[..., 0]) / math.tau * math.pi)))
            d = np.minimum(d, np.maximum(k, np.abs(y - c[1]) - h))
        return d
    vet = lambda P, N, ao: mezcla(mezcla(np.tile(hexa('#5a3320'), (len(P), 1)), mezcla(np.tile(hexa('#a8703f'), (len(P), 1)), hexa('#d9a468'), (ruido(P * V(1, .18, 1), 9., 3.) - .40) * 4), ao * 1.25), hexa('#6f8a4a'), np.clip((ruido(P, 3., 7.) - .60) * 5, 0, .45))
    cu = lambda P, N, ao: mezcla(np.tile(hexa('#4a3018'), (len(P), 1)), hexa('#c9a35c'), ao * 1.3)
    mo = material('laton', '#c98f2e', metal=1, rugoso=.35)
    L = [malla('palo', palo, (-.72, -1.55, -.3), (.72, 1.12, .3), .0115, 9000, material('palo', '#a8703f', vcol=True), vet), malla('soga', soga, (-.25, -1.25, -.25), (.25, .1, .25), .0095, 6000, material('soga', '#c9a35c', vcol=True), cu, 1)]
    for x, y in ((-.462, .87), (.442, .85)): L.append(tubo('argolla', [(x + math.cos(a) * .098, y, math.sin(a) * .098) for a in np.linspace(0, math.tau, 25)], [.02] * 25, mo, 8))
    L.append(engrane('chapa', (0, .02, .165), .085, .03, 9, .035, mo)); return L

# ==========================================
def saca(nombre, fotos):
    bpy.ops.wm.read_factory_settings(use_empty=True); L = globals()[nombre]()
    # une por material: menos llamadas de dibujo
    por = {}
    for o in L: por.setdefault(o.data.materials[0].name, []).append(o)
    for k, G in por.items():
        if len(G) > 1: bpy.ops.object.select_all(action='DESELECT'); [g.select_set(True) for g in G]; bpy.context.view_layer.objects.active = G[0]; bpy.ops.object.join(); G[0].name = k
    bpy.ops.object.select_all(action='SELECT'); f = os.path.join(SALE, nombre + '.glb'); tri = 0
    for o in bpy.data.objects:
        if o.type == 'MESH': o.data.calc_loop_triangles(); tri += len(o.data.loop_triangles)
    bpy.ops.export_scene.gltf(filepath=f, export_format='GLB', export_yup=True, export_apply=True, export_texcoords=False, export_vertex_color='MATERIAL', export_animations=False)
    print(nombre, tri, 'triángulos', os.path.getsize(f) // 1024, 'KB', flush=True)
    if fotos: foto(os.path.join(fotos, 'bl-' + nombre + '.png'))
def foto(ruta):
    from mathutils import Vector
    P = [o.matrix_world @ Vector(c) for o in bpy.data.objects if o.type == 'MESH' for c in o.bound_box]; c = sum(P, Vector()) / len(P); r = max((p - c).length for p in P); s = bpy.context.scene
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); s.collection.objects.link(cam); s.camera = cam; cam.data.lens = 60; cam.location = c + Vector((.42, -1, .22)).normalized() * r * 2.55; cam.rotation_euler = (c - cam.location).to_track_quat('-Z', 'Y').to_euler()
    for d, e, k in (((-1.2, -1, 1.4), 900, (1, .93, .82)), ((1.4, .6, .8), 700, (.45, .7, 1)), ((.3, -1.5, -.4), 120, (1, .8, .8))): l = bpy.data.objects.new('l', bpy.data.lights.new('l', 'AREA')); l.data.energy = e * r * r / 4; l.data.size = r; l.data.color = k; l.location = c + Vector(d) * r * 2; l.rotation_euler = (c - l.location).to_track_quat('-Z', 'Y').to_euler(); s.collection.objects.link(l)
    w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.05, .08, .14, 1); s.render.engine = 'CYCLES'; s.cycles.samples = 24; s.cycles.use_denoising = False; s.render.resolution_x = s.render.resolution_y = 620; s.render.filepath = ruta; bpy.ops.render.render(write_still=True)

if __name__ == '__main__':
    A = sys.argv[1:]; fotos = A[A.index('--fotos') + 1] if '--fotos' in A else None; quienes = [a for a in A if a in ('calavera', 'puno', 'centella', 'honda')] or ['calavera', 'puno', 'centella', 'honda']
    os.makedirs(SALE, exist_ok=True)
    for q in quienes: saca(q, fotos)
