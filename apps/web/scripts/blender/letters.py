# Бўртма сарлавҳа: python letters.py КАЛИТ УСЛУБ PX_EM SPP ЧИҚИШ
import sys,os,json; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from scene import *
key,style,PX,SPP,out=sys.argv[1],sys.argv[2],int(sys.argv[3]),int(sys.argv[4]),sys.argv[5]
G=json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'../lt/glyphs.json')))[key]
T=float(os.environ.get('T','.105')); BV=float(os.environ.get('BV','.016')); PI=math.radians(float(os.environ.get('PITCH','24'))); GAP=float(os.environ.get('GAP','.02'))
L,R,U,Dn=.12,.34,1.02,.62   # расм майдони: чап, ўнг, тепа, паст (em)
WD=G['w']+L+R; HT=U+Dn; reset(); s=setup(round(WD*PX),round(HT*PX),SPP); s.render.film_transparent=True; s.render.image_settings.color_mode='RGBA'
s.view_settings.look='AgX - High Contrast' if style!='steel' else 'AgX - Medium High Contrast'
world('studio.exr',float(os.environ.get('ENV','.5')),float(os.environ.get('ROT','130')))
c=bpy.data.curves.new('g','CURVE'); c.dimensions='2D'; c.fill_mode='BOTH'; c.extrude=T-BV; c.bevel_depth=BV; c.bevel_resolution=5; c.offset=-BV; c.resolution_u=int(os.environ.get('RES','24'))
cp=math.cos(PI)
for seg in G['c']:
    # жуда майда бўлакларни олиб ташлаймиз (тўлдириш бузилмасин)
    k=[]
    for q in seg:
        if k and abs(q[3][0]-q[0][0])+abs(q[3][1]-q[0][1])<.004: k[-1][3]=q[3]; k[-1][2]=k[-1][2] if not k[-1][4] else q[3]
        else: k.append(list(q))
    seg=k
    sp=c.splines.new('BEZIER'); sp.bezier_points.add(len(seg)-1); sp.use_cyclic_u=True; n=len(seg)
    for i,(a,c1,c2,b,ln) in enumerate(seg):
        p=sp.bezier_points[i]; prev=seg[i-1]; p.handle_left_type=p.handle_right_type='FREE'
        f=lambda q:(q[0],q[1]/cp,0)
        p.co=f(a); p.handle_right=f(a) if ln else f(c1); p.handle_left=f(a) if prev[4] else f(prev[2])
def nodes(name,face,side,rf,rs,mf,ms,coat=0):
    m=bpy.data.materials.new(name); m.use_nodes=True; t=m.node_tree; b=t.nodes['Principled BSDF']; g=t.nodes.new('ShaderNodeNewGeometry'); d=t.nodes.new('ShaderNodeVectorMath'); d.operation='DOT_PRODUCT'; d.inputs[1].default_value=(0,-1,0)
    r=t.nodes.new('ShaderNodeMapRange'); r.inputs[1].default_value=.90; r.inputs[2].default_value=.985; t.links.new(g.outputs['Normal'],d.inputs[0]); t.links.new(d.outputs['Value'],r.inputs[0])
    def mix(a,b_,sock):
        x=t.nodes.new('ShaderNodeMix'); x.data_type='RGBA'; x.inputs[6].default_value=(*a,1); x.inputs[7].default_value=(*b_,1); t.links.new(r.outputs[0],x.inputs[0]); t.links.new(x.outputs[2],b.inputs[sock])
    mix(side,face,'Base Color'); mix((rs,)*3,(rf,)*3,'Roughness'); mix((ms,)*3,(mf,)*3,'Metallic'); b.inputs['Coat Weight'].default_value=coat; b.inputs['Coat Roughness'].default_value=.08; return m
INK=(.0035,.0085,.0145); ST=(.86,.88,.9)
M={'ink':lambda:nodes('ink',INK,INK,.42,.3,0,0,.35),'steel':lambda:nodes('steel',ST,ST,.13,.1,1,1),'white':lambda:nodes('white',(.86,.88,.9),(.86,.88,.9),.35,.35,0,0,.3),'brush':lambda:nodes('brush',(.62,.65,.68),ST,.32,.14,1,1),'edge':lambda:nodes('edge',INK,ST,.4,.12,0,1,.2)}[style]()
c.materials.append(M); o=link(bpy.data.objects.new('g',c)); o.rotation_euler=(math.pi/2,0,0); o.location=(0,-T-GAP,0)
w=box('wall',(60,.1,60),(0,.05,0),mat('wall',(.62,.66,.7),.6),None,0); w.is_shadow_catcher=True
if os.environ.get('CARD'): # юздаги акс: катта оқ экран олдинда-тепада
    area((G['w']/2,-6,float(os.environ['CARD'])),7,float(os.environ.get('CP','300')),(1,1,1),(G['w']/2,0,0),3)
sun=bpy.data.lights.new('s','SUN'); sun.energy=float(os.environ.get('SUN','3.6')); sun.angle=math.radians(7); sun.color=(1,.95,.88); so=link(bpy.data.objects.new('s',sun)); so.rotation_euler=Vector((.62,1.0,-.95)).to_track_quat('-Z','Y').to_euler()
area((-2+G['w']/2,-3.2,4.2),5,260,(.9,.96,1),(G['w']/2,0,.3),1.2)
cx=WD/2-L; cy=HT/2-Dn; up=Vector((0,math.sin(PI),cp)); back=Vector((0,-cp,math.sin(PI))); face=-(2*T+GAP)*math.sin(PI)
C=bpy.data.cameras.new('c'); C.type='ORTHO'; C.ortho_scale=max(WD,HT); co=link(bpy.data.objects.new('c',C)); co.location=Vector((cx,0,0))+up*(cy+face)+back*12; co.rotation_euler=(math.pi/2-PI,0,0); s.camera=co
s.render.filepath=out; bpy.ops.render.render(write_still=True); print('OK',s.render.resolution_x,s.render.resolution_y)
w.hide_render=True; s.cycles.samples=64; s.cycles.use_adaptive_sampling=False; s.cycles.use_denoising=False; s.cycles.max_bounces=0; s.render.filepath=out.replace('.png','.m.png'); bpy.ops.render.render(write_still=True)
