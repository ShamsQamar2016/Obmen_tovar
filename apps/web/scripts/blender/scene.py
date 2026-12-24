import bpy, math, sys, os
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from objects import *
from mathutils import Vector
def setup(W,H,spp):
    s=bpy.context.scene; s.render.engine='CYCLES'; c=s.cycles; c.device='CPU'; c.samples=spp; c.use_denoising=True; c.denoiser='OPENIMAGEDENOISE'; c.use_adaptive_sampling=True; c.adaptive_threshold=.03
    c.max_bounces=8; c.glossy_bounces=4; c.transmission_bounces=6; c.caustics_reflective=False; c.caustics_refractive=False; c.sample_clamp_indirect=6
    s.render.resolution_x=W; s.render.resolution_y=H; s.render.threads_mode='FIXED'; s.render.threads=4; s.render.use_persistent_data=True
    s.view_settings.view_transform='AgX'; s.view_settings.look='AgX - Medium High Contrast'; s.render.image_settings.file_format='PNG'
    return s
def world(exr,strength,rot=0):
    w=bpy.data.worlds.new('w'); bpy.context.scene.world=w; w.use_nodes=True; t=w.node_tree; bg=t.nodes['Background']
    e=t.nodes.new('ShaderNodeTexEnvironment'); e.image=bpy.data.images.load(bpy.utils.resource_path('LOCAL')+'/datafiles/studiolights/world/'+exr); m=t.nodes.new('ShaderNodeMapping'); m.inputs['Rotation'].default_value[2]=math.radians(rot); c=t.nodes.new('ShaderNodeTexCoord')
    t.links.new(c.outputs['Generated'],m.inputs['Vector']); t.links.new(m.outputs[0],e.inputs[0]); t.links.new(e.outputs[0],bg.inputs[0]); bg.inputs[1].default_value=strength
def area(loc,size,power,color=(1,1,1),target=(0,0,.5),sy=None):
    l=bpy.data.lights.new('a','AREA'); l.energy=power; l.size=size; l.color=color
    if sy: l.shape='RECTANGLE'; l.size_y=sy
    o=link(bpy.data.objects.new('a',l)); o.location=loc; o.rotation_euler=(Vector(target)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); return o
def cam(loc,target,lens,fstop=None,focus=None):
    c=bpy.data.cameras.new('c'); o=link(bpy.data.objects.new('c',c)); o.location=loc; o.rotation_euler=(Vector(target)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); c.lens=lens; bpy.context.scene.camera=o
    if fstop: c.dof.use_dof=True; c.dof.aperture_fstop=fstop; c.dof.focus_distance=focus
    return o
