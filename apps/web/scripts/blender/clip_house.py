import sys; sys.path.insert(0,__import__('os').path.dirname(__file__))
from scene import *; from bike_clip import *
W,H,SPP=int(sys.argv[1]),int(sys.argv[2]),int(sys.argv[3]); frames=eval(sys.argv[4]); N=int(sys.argv[5]); out=sys.argv[6]; os.makedirs(out,exist_ok=True)
reset(); s=setup(W,H,SPP); s.render.film_transparent=True; s.render.image_settings.color_mode='RGBA'; world('studio.exr',.6,130); s.cycles.max_bounces=5
f=box('floor',(80,80,.1),(0,0,-.05),mat('floor',(.62,.66,.7),.5),None,0); f.is_shadow_catcher=True
sun=bpy.data.lights.new('s','SUN'); sun.energy=3.4; sun.angle=math.radians(3.5); sun.color=(1,.94,.86); so=link(bpy.data.objects.new('s',sun)); so.rotation_euler=(math.radians(36),math.radians(4),math.radians(-28)); area((-4,-3,3.2),2.2,90,(.85,.95,1))
o=clip_obj(); cam((0,-14,.72),(0,0,.40),270)
def ang(t):
    x=t*4; k=int(x); u=x-k; return (k+u-.8*math.sin(2*math.pi*u)/(2*math.pi))*math.pi/2
for n in frames:
    p=f'{out}/{n:04d}.png'
    if os.path.exists(p): continue
    o.rotation_euler[2]=ang(n/N); s.render.filepath=p; bpy.ops.render.render(write_still=True); print('OK',n,flush=True)
