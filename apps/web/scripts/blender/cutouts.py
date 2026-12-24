import sys; sys.path.insert(0,__import__('os').path.dirname(__file__))
from scene import *; import categories as cats
W,H,S=int(sys.argv[1]),int(sys.argv[2]),int(sys.argv[3]); names=sys.argv[4].split(','); yaw=float(sys.argv[5]); out=sys.argv[6]
for nm in names:
    reset(); s=setup(W,H,S); s.render.film_transparent=True; s.render.image_settings.color_mode='RGBA'; world('studio.exr',.55,130)
    f=box('floor',(80,80,.1),(0,0,-.05),mat('floor',(.62,.66,.7),.5),None,0); f.is_shadow_catcher=True
    sun=bpy.data.lights.new('s','SUN'); sun.energy=3.4; sun.angle=math.radians(3); sun.color=(1,.94,.86); so=link(bpy.data.objects.new('s',sun)); so.rotation_euler=(math.radians(42),math.radians(6),math.radians(-34)); area((-4,-3,3.2),2.2,90,(.85,.95,1))
    o=getattr(cats,nm+'_obj')(); o.rotation_euler[2]=math.radians(yaw); bpy.context.view_layer.update()
    # объектни кадрга сиғдириш
    pts=[]; dg=bpy.context.evaluated_depsgraph_get()
    for x in bpy.data.objects:
        if x.type in('MESH','CURVE') and x.location.z>-4 and x.name!='floor': 
            ev=x.evaluated_get(dg); me=ev.to_mesh(); pts+=[x.matrix_world@v.co for v in list(me.vertices)[::max(1,len(me.vertices)//200)]]; ev.to_mesh_clear()
    mn=[min(p[i] for p in pts) for i in range(3)]; mx=[max(p[i] for p in pts) for i in range(3)]
    ce=Vector([(a+b)/2 for a,b in zip(mn,mx)]); size=max(mx[2]-mn[2],(mx[0]-mn[0])*H/W,(mx[1]-mn[1])*.8)*float(os.environ.get('PAD','1.18'))
    lens=85; sens=36; dist=size*lens/(sens*min(1,H/W))*1.02
    c=cam((ce.x,ce.y-dist*math.cos(math.radians(13)),ce.z+dist*math.sin(math.radians(13))),ce,lens)
    s.render.filepath=f'{out}/{nm}.png'; bpy.ops.render.render(write_still=True); print('OK',nm,flush=True)
