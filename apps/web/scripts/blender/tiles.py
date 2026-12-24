import sys; sys.path.insert(0,__import__('os').path.dirname(__file__))
from scene import *; import categories as cats
W,H,S=int(sys.argv[1]),int(sys.argv[2]),int(sys.argv[3]); names=sys.argv[4].split(','); yaw=float(sys.argv[5]); out=sys.argv[6]
for nm in names:
    reset(); s=setup(W,H,S); world('studio.exr',.8,130)
    st=mat('plate',(.80,.83,.86),.3,1,aniso=.6); t=st.node_tree; tc=t.nodes.new('ShaderNodeTexCoord'); mp=t.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(.6,150,150); no=t.nodes.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value=2; no.inputs['Detail'].default_value=3
    bp=t.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=.10; bp.inputs['Distance'].default_value=.0022; L_=t.links.new; L_(tc.outputs['Object'],mp.inputs[0]); L_(mp.outputs[0],no.inputs['Vector']); L_(no.outputs[0],bp.inputs['Height']); L_(bp.outputs[0],t.nodes['Principled BSDF'].inputs['Normal']); mr=t.nodes.new('ShaderNodeMapRange'); mr.inputs['To Min'].default_value=.2; mr.inputs['To Max'].default_value=.42; L_(no.outputs[0],mr.inputs[0]); L_(mr.outputs[0],t.nodes['Principled BSDF'].inputs['Roughness'])
    prof=[(-9,0)]+[(2.2+2.6*math.sin(math.radians(a)),2.6-2.6*math.cos(math.radians(a))) for a in range(0,91,5)]+[(4.8,14)]
    k=len(prof); me=bpy.data.meshes.new('cove'); me.from_pydata([(x,y,z) for x in(-14,14) for y,z in prof],[],[(i,i+1,k+i+1,k+i) for i in range(k-1)]); me.materials.append(st); f=link(bpy.data.objects.new('floor',me)); 
    for q in me.polygons: q.use_smooth=True
    sun=bpy.data.lights.new('s','SUN'); sun.energy=3.4; sun.angle=math.radians(3); sun.color=(1,.94,.86); so=link(bpy.data.objects.new('s',sun)); so.rotation_euler=(math.radians(42),math.radians(6),math.radians(-34)); area((-4,-3,3.2),2.2,90,(.85,.95,1))
    o=getattr(cats,nm+'_obj')(); o.rotation_euler[2]=math.radians(yaw); bpy.context.view_layer.update()
    # объектни кадрга сиғдириш
    pts=[]; dg=bpy.context.evaluated_depsgraph_get()
    for x in bpy.data.objects:
        if x.type in('MESH','CURVE') and x.location.z>-4 and x.name!='floor': 
            ev=x.evaluated_get(dg); me=ev.to_mesh(); pts+=[x.matrix_world@v.co for v in list(me.vertices)[::max(1,len(me.vertices)//200)]]; ev.to_mesh_clear()
    mn=[min(p[i] for p in pts) for i in range(3)]; mx=[max(p[i] for p in pts) for i in range(3)]
    ce=Vector([(a+b)/2 for a,b in zip(mn,mx)]); ex=mx[0]-mn[0]; ez=(mx[2]-mn[2])*.97+(mx[1]-mn[1])*.22; k_=1.55/max(ex,ez*1.02); o.scale=(k_,)*3; ce=ce*k_; ce.z=.62; size=1.0; FIT=2.15
    lens=85; sens=36; dist=size*lens/(sens*min(1,W/H))*FIT
    c=cam((ce.x,ce.y-dist*math.cos(math.radians(13)),ce.z+dist*math.sin(math.radians(13))),(ce.x,ce.y,ce.z-.28),lens)
    s.render.filepath=f'{out}/{nm}.png'; bpy.ops.render.render(write_still=True); print('OK',nm,flush=True)
