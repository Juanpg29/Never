"""Cae la tela sobre el cuerpo con Blender (bpy) sin interfaz. Uso interno de ropa.py: python3 tela_sim.py entrada.npz salida.npz"""
import sys, bpy, numpy as np
d = np.load(sys.argv[1]); bpy.ops.wm.read_factory_settings(use_empty=True)
def obj(n, v, f): m = bpy.data.meshes.new(n); m.from_pydata(v.tolist(), [], f.tolist()); m.update(); o = bpy.data.objects.new(n, m); bpy.context.scene.collection.objects.link(o); return o
E = float(d['esc']); c = obj('cuerpo', d['cv'], d['cf']); mo = c.modifiers.new('col', 'COLLISION'); c.collision.thickness_outer = .006 * E; c.collision.cloth_friction = 12
o = obj('tela', d['v'], d['f']); g = o.vertex_groups.new(name='pin')
for i, p in enumerate(d['pin']):
    if p > 0: g.add([i], float(p), 'REPLACE')
m = o.modifiers.new('tela', 'CLOTH'); s = m.settings; s.quality = 7; s.mass = .35; s.tension_stiffness = 22; s.compression_stiffness = 22; s.shear_stiffness = 8; s.bending_stiffness = float(d['rig']); s.air_damping = 2; s.vertex_group_mass = 'pin'; s.pin_stiffness = 4
s.use_dynamic_mesh = False; s.effector_weights.gravity = 1; s.shrink_min = float(d['enc'])
k = m.collision_settings; k.collision_quality = 3; k.distance_min = .003 * E; k.use_self_collision = bool(d['auto']); k.self_distance_min = .003 * E
sc = bpy.context.scene; sc.gravity = (0, -9.81, 0); n = int(d['n']); m.point_cache.frame_end = n; sc.frame_end = n
for i in range(1, n + 1): sc.frame_set(i)
e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).data; r = np.empty(len(e.vertices) * 3); e.vertices.foreach_get('co', r); r = r.reshape(-1, 3); np.savez(sys.argv[2], v=r); print('mov', np.abs(r - d['v']).max())
