import bpy, math, os, sys, random
from mathutils import Vector, Matrix, Euler
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PH=ROOT+'/ph'; OUT=ROOT+'/out'
def reset(samples=48, sun=4.2, sky=0.85, transparent=True):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s=bpy.context.scene
    s.render.engine='CYCLES'; s.cycles.device='CPU'; s.cycles.samples=samples
    s.cycles.use_denoising=True; s.cycles.denoiser='OPENIMAGEDENOISE'
    s.cycles.use_adaptive_sampling=True; s.cycles.adaptive_threshold=.03; s.cycles.adaptive_min_samples=5; s.cycles.max_bounces=5; s.cycles.transparent_max_bounces=16; s.cycles.diffuse_bounces=2; s.cycles.glossy_bounces=2
    s.render.use_persistent_data=True
    s.render.film_transparent=transparent
    s.render.image_settings.file_format='PNG'; s.render.image_settings.color_mode='RGBA'
    s.view_settings.view_transform='AgX'; s.view_settings.look='AgX - Medium High Contrast'; s.view_settings.exposure=0.12
    w=bpy.data.worlds.new('w'); s.world=w; w.use_nodes=True
    w.node_tree.nodes['Background'].inputs[0].default_value=(0.62,0.74,0.95,1); w.node_tree.nodes['Background'].inputs[1].default_value=sky
    l=bpy.data.lights.new('sun','SUN'); l.energy=sun; l.color=(1,0.9,0.74); l.angle=0.02
    o=bpy.data.objects.new('sun',l); s.collection.objects.link(o)
    o.rotation_euler=Vector((-25,-17,33)).to_track_quat('Z','Y').to_euler()
    return s
def camera(cx=0,cy=0,cz=0,w=10,px=640,py=None,h=None):
    """Ortho camera at the in-game angle; w = world units across the frame width."""
    s=bpy.context.scene
    c=bpy.data.cameras.new('cam'); c.type='ORTHO'; py=py or px
    c.ortho_scale=w*max(px,py)/px; c.clip_end=400
    o=bpy.data.objects.new('cam',c); s.collection.objects.link(o)
    d=Vector((0,-41,38)); o.location=Vector((cx,cy,cz))+d*2
    o.rotation_euler=d.to_track_quat('Z','Y').to_euler()
    s.camera=o; s.render.resolution_x=px; s.render.resolution_y=py; s.render.resolution_percentage=100
    return o
def catcher(size=60,z=0):
    bpy.ops.mesh.primitive_plane_add(size=size,location=(0,0,z)); o=bpy.context.object; o.is_shadow_catcher=True; o.name='catcher'; return o
def render(path):
    bpy.context.scene.render.filepath=path; bpy.ops.render.render(write_still=True)
LOADED={}
def ph(name, only=None):
    """Append a Poly Haven model; returns its mesh objects (unlinked)."""
    if name in LOADED: return LOADED[name]
    p=f'{PH}/mod/{name}/{name}.blend'
    with bpy.data.libraries.load(p) as (a,b): b.objects=a.objects
    obs=[o for o in b.objects if o and o.type=='MESH']
    LOADED[name]=obs; return obs
def group(obs, loc=(0,0,0), scale=1, rot=0, coll=None):
    """Instance objects under one empty (shared mesh data)."""
    c=coll or bpy.context.scene.collection
    e=bpy.data.objects.new('g',None); c.objects.link(e)
    for o in obs:
        n=bpy.data.objects.new(o.name,o.data); c.objects.link(n); n.matrix_world=o.matrix_world.copy() if o.parent is None else o.matrix_basis.copy(); n.parent=e
    e.location=loc; e.scale=(scale,)*3; e.rotation_euler=(0,0,rot); return e
def bounds(obs):
    bpy.context.view_layer.update()
    v=[o.matrix_basis@Vector(c) for o in obs for c in o.bound_box]
    return [min(p[i] for p in v) for i in range(3)],[max(p[i] for p in v) for i in range(3)]
