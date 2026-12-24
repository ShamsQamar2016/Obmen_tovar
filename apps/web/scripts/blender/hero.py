import sys; sys.path.insert(0,__import__('os').path.dirname(__file__))
from scene import *; from bike_clip import *
W,H,SPP=int(sys.argv[1]),int(sys.argv[2]),int(sys.argv[3]); frames=eval(sys.argv[4]); N=int(sys.argv[5]); out=sys.argv[6]; os.makedirs(out,exist_ok=True)
reset(); s=setup(W,H,SPP); s.render.film_transparent=True; s.render.image_settings.color_mode='RGBA'; world('studio.exr',.55,130)
f=box('floor',(80,80,.1),(0,0,-.05),mat('floor',(.62,.66,.7),.5),None,0); f.is_shadow_catcher=True
sun=bpy.data.lights.new('s','SUN'); sun.energy=3.4; sun.angle=math.radians(3.5); sun.color=(1,.94,.86); so=link(bpy.data.objects.new('s',sun)); so.rotation_euler=(math.radians(36),math.radians(4),math.radians(-28)); area((-4,-3,3.2),2.2,90,(.85,.95,1))
# (модель, масштаб, жойи, бошланғич бурчак, айланиш йўналиши)
K=[(bike_obj,1.5,(0,1.75),-28,1),(camera_obj,.84,(-.86,-.45),-24,1),(gem_obj,.98,(.0,-.95),24,1),(phones_obj,.88,(.88,-.42),30,-1)]
B_=int(os.environ.get('BN','8')); s.cycles.max_bounces=B_; s.cycles.adaptive_min_samples=4; s.cycles.adaptive_threshold=float(os.environ.get('AT','.03'))
R=[]
for fn,k,(x,y),a,d in K:
    o=fn(); o.scale=(k,)*3; o.location=(x,y,0); R.append((o,math.radians(a),d))
B=[o for o in bpy.data.objects if o.name.startswith('wheel_')]
c=cam((0,-9.6,3.3),(0,.25,.70),96)
for n in frames:
    p=f'{out}/{n:04d}.png'
    if os.path.exists(p): continue
    for o,a,d in R: o.rotation_euler[2]=a+d*2*math.pi*n/N
    s.render.filepath=p; bpy.ops.render.render(write_still=True); print('OK',n,flush=True)
