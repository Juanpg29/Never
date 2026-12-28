"""Vista rápida en arcilla (Blender Cycles, CPU) para revisar geometría. ver(lista de (v, caras, color), archivo, camaras)"""
import numpy as np, bpy, math
from mathutils import Vector
def ver(mallas, salida, camaras, tam=(420, 640), muestras=12, suave=True):
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.samples = muestras; s.cycles.use_denoising = False; s.render.resolution_x, s.render.resolution_y = tam; s.view_settings.view_transform = 'Standard'
    for v, f, c in mallas:
        me = bpy.data.meshes.new('m'); me.from_pydata([(p[0], p[2] * -1, p[1]) for p in np.asarray(v, float).tolist()], [], [list(dict.fromkeys(q)) for q in np.asarray(f).tolist()]); me.shade_smooth() if suave else None
        o = bpy.data.objects.new('m', me); s.collection.objects.link(o); mt = bpy.data.materials.new('c'); mt.use_nodes = True; b = mt.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Roughness'].default_value = .6; me.materials.append(mt)
    w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.35, .4, .5, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .6
    l = bpy.data.objects.new('l', bpy.data.lights.new('l', 'SUN')); l.data.energy = 3.2; l.data.angle = .1; l.rotation_euler = (math.radians(50), math.radians(-12), math.radians(150)); s.collection.objects.link(l)
    c = bpy.data.objects.new('c', bpy.data.cameras.new('c')); s.collection.objects.link(c); s.camera = c; R = []
    for i, (ojo, a, fov) in enumerate(camaras):
        e = Vector((ojo[0], -ojo[2], ojo[1])); q = Vector((a[0], -a[2], a[1])); c.location = e; c.rotation_euler = (q - e).to_track_quat('-Z', 'Y').to_euler(); c.data.angle = math.radians(fov); s.render.filepath = f'{salida}_{i}.png'; bpy.ops.render.render(write_still=True); R.append(s.render.filepath)
    from PIL import Image
    I = [Image.open(r).convert('RGB') for r in R]; o = Image.new('RGB', (sum(i.width for i in I), I[0].height)); x = 0
    for i in I: o.paste(i, (x, 0)); x += i.width
    o.save(salida + '.png')
