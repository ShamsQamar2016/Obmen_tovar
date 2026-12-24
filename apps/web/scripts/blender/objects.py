import bpy, math, random
from mathutils import Vector
D=bpy.data
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
def mat(name,color=(.8,.8,.8),rough=.4,metal=0,coat=0,trans=0,ior=1.45,emit=None,estr=0,spec=.5,sheen=0,aniso=0):
    m=D.materials.new(name); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; I=b.inputs
    I['Base Color'].default_value=(*color,1); I['Roughness'].default_value=rough; I['Metallic'].default_value=metal
    I['Coat Weight'].default_value=coat; I['Coat Roughness'].default_value=.03; I['Transmission Weight'].default_value=trans; I['IOR'].default_value=ior
    I['Specular IOR Level'].default_value=spec; I['Sheen Weight'].default_value=sheen; I['Anisotropic'].default_value=aniso
    if emit: I['Emission Color'].default_value=(*emit,1); I['Emission Strength'].default_value=estr
    return m
def bump(m,scale=200,strength=.25,dist=.002,kind='NOISE',detail=4):
    t=m.node_tree; b=t.nodes['Principled BSDF']
    if kind=='VOR':
        n=t.nodes.new('ShaderNodeTexVoronoi'); n.inputs['Scale'].default_value=scale; out=n.outputs['Distance']
    else:
        n=t.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=scale; n.inputs['Detail'].default_value=detail; out=n.outputs[0]
    c=t.nodes.new('ShaderNodeTexCoord'); t.links.new(c.outputs['Object'],n.inputs['Vector'])
    bp=t.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=strength; bp.inputs['Distance'].default_value=dist
    t.links.new(out,bp.inputs['Height']); t.links.new(bp.outputs['Normal'],b.inputs['Normal']); return m
def link(o,parent=None):
    bpy.context.scene.collection.objects.link(o)
    if parent: o.parent=parent
    return o
def empty(name,parent=None):
    return link(D.objects.new(name,None),parent)
def smooth(o,ang=40):
    for p in o.data.polygons: p.use_smooth=True
    m=o.modifiers.new('es','EDGE_SPLIT'); m.split_angle=math.radians(ang)
def box(name,size,loc,m,parent,bev=.01,seg=4,rot=(0,0,0)):
    x,y,z=[s/2 for s in size]
    me=D.meshes.new(name); v=[(sx*x,sy*y,sz*z) for sx in(-1,1) for sy in(-1,1) for sz in(-1,1)]
    me.from_pydata(v,[],[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)]); me.update()
    o=link(D.objects.new(name,me),parent); o.location=loc; o.rotation_euler=rot; me.materials.append(m)
    if bev>0:
        b=o.modifiers.new('b','BEVEL'); b.width=min(bev,min(size)/2*.98); b.segments=seg; b.limit_method='NONE'; b.harden_normals=True
        for p in me.polygons: p.use_smooth=True
    return o
def rslab(name,w,h,d,r,m,loc,parent,bev=.01,rot=(0,0,0),n=16,seg=4):
    """rounded-rect plate in XZ plane, thickness d along Y"""
    pts=[]
    for cx,cz,a0 in[(w/2-r,h/2-r,0),(-w/2+r,h/2-r,90),(-w/2+r,-h/2+r,180),(w/2-r,-h/2+r,270)]:
        for i in range(n+1):
            a=math.radians(a0+90*i/n); pts.append((cx+r*math.cos(a),cz+r*math.sin(a)))
    k=len(pts); v=[(x,-d/2,z) for x,z in pts]+[(x,d/2,z) for x,z in pts]
    f=[tuple(range(k)),tuple(range(2*k-1,k-1,-1))]+[(i,k+i,k+(i+1)%k,(i+1)%k) for i in range(k)]
    me=D.meshes.new(name); me.from_pydata(v,[],f); me.update(); me.materials.append(m)
    o=link(D.objects.new(name,me),parent); o.location=loc; o.rotation_euler=rot
    if bev>0:
        b=o.modifiers.new('b','BEVEL'); b.width=min(bev,d*.49); b.segments=seg; b.limit_method='ANGLE'; b.angle_limit=math.radians(50); b.harden_normals=True
    for p in me.polygons: p.use_smooth=True
    return o
def lathe(name,prof,m,loc,parent,rot=(0,0,0),seg=96,ang=35):
    """profile [(r,h)] around local Z"""
    v=[];f=[];n=len(prof)
    for i in range(seg):
        a=2*math.pi*i/seg
        for r,h in prof: v.append((r*math.cos(a),r*math.sin(a),h))
    for i in range(seg):
        for j in range(n-1): f.append((i*n+j,((i+1)%seg)*n+j,((i+1)%seg)*n+j+1,i*n+j+1))
    me=D.meshes.new(name); me.from_pydata(v,[],f); me.update(); me.materials.append(m)
    o=link(D.objects.new(name,me),parent); o.location=loc; o.rotation_euler=rot; smooth(o,ang); return o
def cyl(name,r,h,m,loc,parent,rot=(0,0,0),bev=.004,seg=96):
    b=bev; return lathe(name,[(0,-h/2),(r-b,-h/2),(r-b*.3,-h/2+b*.3),(r,-h/2+b),(r,h/2-b),(r-b*.3,h/2-b*.3),(r-b,h/2),(0,h/2)],m,loc,parent,rot,seg)
def knurl(name,r,h,m,loc,parent,rot=(0,0,0),teeth=72,dep=.004):
    v=[];f=[];k=teeth*2
    for z in(-h/2,h/2):
        for i in range(k):
            a=2*math.pi*i/k; rr=r-(dep if i%2 else 0); v.append((rr*math.cos(a),rr*math.sin(a),z))
    f=[(i,(i+1)%k,k+(i+1)%k,k+i) for i in range(k)]+[tuple(range(k-1,-1,-1)),tuple(range(k,2*k))]
    me=D.meshes.new(name); me.from_pydata(v,[],f); me.update(); me.materials.append(m)
    o=link(D.objects.new(name,me),parent); o.location=loc; o.rotation_euler=rot; return o
def tube(name,pts,r,m,parent,cyclic=False,flat=1,res=16):
    c=D.curves.new(name,'CURVE'); c.dimensions='3D'; c.bevel_depth=r; c.bevel_resolution=8; c.resolution_u=res; c.use_fill_caps=True
    s=c.splines.new('NURBS'); s.points.add(len(pts)-1)
    for p,q in zip(s.points,pts): p.co=(*q,1)
    s.order_u=4; s.use_endpoint_u=True; s.use_cyclic_u=cyclic; c.materials.append(m)
    return link(D.objects.new(name,c),parent)
def torus(name,R,r,m,loc,parent,rot=(0,0,0),sx=1,sy=1):
    bpy.ops.mesh.primitive_torus_add(major_radius=R,minor_radius=r,major_segments=96,minor_segments=32)
    o=bpy.context.object; o.name=name; o.data.materials.append(m); o.parent=parent; o.location=loc; o.rotation_euler=rot; o.scale=(sx,sy,1)
    for p in o.data.polygons: p.use_smooth=True
    return o

X90=(math.pi/2,0,0)
def camera_obj():
    """mirrorless camera, 1.0 wide, lens towards -Y"""
    e=empty('camera')
    leather=bump(mat('leather',(.018,.018,.02),.55,spec=.4),95,.55,.004,'VOR'); black=mat('blk',(.012,.012,.014),.32,.3); alu=bump(mat('alu',(.78,.79,.8),.26,1),900,.06,.001)
    glass=mat('lensglass',(.02,.03,.05),.0,0,1,0,1.6,spec=1); ring=mat('ring',(.03,.03,.034),.38,.6); rubber=mat('rub',(.015,.015,.016),.7)
    rslab('body',1.12,.56,.34,.09,leather,(0,0,.34),e,.03)
    rslab('bottom',1.13,.07,.35,.034,alu,(0,0,.075),e,.012)
    rslab('top',1.13,.13,.35,.05,alu,(0,0,.655),e,.02)
    rslab('grip',.2,.52,.16,.07,leather,(-.44,-.2,.34),e,.06)
    # viewfinder hump
    rslab('hump',.34,.15,.32,.05,alu,(.02,0,.765),e,.03); rslab('evf',.24,.1,.05,.03,rubber,(.02,.18,.77),e,.015)
    box('shoe',(.13,.14,.02),(.02,0,.85),black,e,.004)
    for x,r,h in[(-.4,.085,.07),(-.21,.06,.05),(.4,.075,.06)]:
        knurl('dial',r,h,alu if x!=-.21 else black,(x,.02,.72+h/2),e); cyl('dialtop',r*.86,h+.012,alu,(x,.02,.72+h/2),e)
    cyl('shutter',.035,.05,mat('shut',(.8,.8,.82),.18,1),(-.43,-.17,.735),e)
    # lens
    cx,cz=.07,.36
    L=lambda n,p,m:lathe(n,p,m,(cx,-.17,cz),e,(math.pi/2,0,0))
    L('mount',[(.0,0),(.262,0),(.262,.03),(.25,.034),(.25,.05)],alu)
    L('barrel',[(.25,.05),(.255,.055),(.255,.15),(.248,.155),(.248,.165)],ring)
    knurl('focus',.262,.13,rubber,(cx,-.17-.23,cz),e,X90,110,.006)
    L('front',[(.25,.295),(.258,.30),(.258,.38),(.25,.392),(.226,.392),(.214,.37),(.19,.34),(.17,.33)],ring)
    L('goldline',[(.2585,.318),(.2595,.32),(.2595,.327),(.2585,.329)],mat('gl',(.9,.55,.2),.25,1))
    L('inner',[(.17,.33),(.15,.30),(.12,.27),(0,.26)],black)
    # front element dome with coating
    dome=[(.186*math.sin(a),.298+.055*math.cos(a)) for a in[math.radians(90*i/16) for i in range(17)]]
    coat=mat('coatg',(.25,.16,.5),.02,.0,1,.85,1.7,spec=1); L('elem',dome,coat)
    L('elem2',[(.1*math.sin(math.radians(90*i/12)),.262+.03*math.cos(math.radians(90*i/12))) for i in range(13)],mat('c2',(.03,.2,.16),.02,.2,1))
    # орқаси: экран ва тугмалар
    rslab('lcdf',.6,.4,.02,.03,black,(-.1,.18,.33),e,.006); rslab('lcd',.54,.35,.006,.012,mat('lcdg',(.01,.013,.02),.04,0,1,spec=.9),(-.1,.192,.33),e,0)
    cyl('dpad',.075,.02,black,(.37,.18,.3),e,X90,.004); cyl('dpad2',.032,.03,alu,(.37,.18,.3),e,X90,.004); knurl('thumb',.05,.03,black,(.42,.15,.585),e,X90,40)
    for z in(.45,.15): cyl('bbt',.022,.02,alu,(.37,.178,z),e,X90,.003)
    return e
def phone_obj():
    e=empty('phone')
    fr=mat('frame',(.42,.44,.47),.2,1); back=mat('back',(.05,.13,.12),.28,.15,.6); gl=mat('glassf',(.004,.004,.005),.03,0,1,spec=.8)
    w,h,d=.76,1.6,.085
    rslab('frame',w,h,d,.125,fr,(0,0,h/2),e,.03); rslab('bk',w-.03,h-.03,.02,.115,back,(0,d/2-.004,h/2),e,.008)
    rslab('fg',w-.02,h-.02,.016,.118,gl,(0,-d/2+.002,h/2),e,.007)
    # screen
    s=D.materials.new('screen'); s.use_nodes=True; t=s.node_tree; b=t.nodes['Principled BSDF']; b.inputs['Roughness'].default_value=.05
    tc=t.nodes.new('ShaderNodeTexCoord'); no=t.nodes.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value=1.1; no.inputs['Detail'].default_value=1; no.inputs['Distortion'].default_value=1.6
    cr=t.nodes.new('ShaderNodeValToRGB'); r=cr.color_ramp; r.elements[0].position=.28; r.elements[0].color=(.0,.05,.09,1); r.elements[1].position=.72; r.elements[1].color=(1,.42,.12,1)
    for p,c in[(.42,(.0,.28,.26,1)),(.52,(.15,.62,.45,1)),(.6,(.95,.75,.45,1))]: q=r.elements.new(p); q.color=c
    t.links.new(tc.outputs['Object'],no.inputs['Vector']); t.links.new(no.outputs[0],cr.inputs[0]); t.links.new(cr.outputs[0],b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value=1.1; b.inputs['Base Color'].default_value=(0,0,0,1)
    rslab('scr',w-.06,h-.06,.004,.1,s,(0,-d/2-.0065,h/2),e,0)
    rslab('isl',.2,.055,.004,.027,mat('is',(.0,.0,.0),.1),(0,-d/2-.009,h-.095),e,0)
    rslab('bump',.36,.38,.035,.09,back,(-.16+.0,d/2+.014,h-.24),e,.014)
    for x,z in[(-.25,h-.155),(-.25,h-.325),(-.08,h-.24)]:
        cyl('lr',.074,.03,fr,(x,d/2+.036,z),e,X90,.006); cyl('lg',.06,.034,mat('lgg',(.01,.012,.02),.02,0,1,spec=1),(x,d/2+.036,z),e,X90,.004); cyl('li',.022,.036,mat('lii',(.05,.08,.16),.05,.4,1),(x,d/2+.036,z),e,X90,.002)
    box('btn',(.012,.04,.17),(w/2+.003,0,h*.66),fr,e,.005)
    return e
def phones_obj():
    e=empty('headphones')
    lea=bump(mat('hl',(.34,.16,.075),.42,spec=.5),60,.25,.004); met=mat('hm',(.72,.73,.75),.2,1); shell=mat('hs',(.02,.022,.025),.3,.2,.5); cloth=mat('hc',(.01,.01,.011),.95)
    H=.905
    arc=[(.5*math.cos(a)*1.0,0,H-.5+.56*math.sin(a)) for a in[math.radians(12+156*i/14) for i in range(15)]]
    for dy in(-.035,.035): tube('bandm',[(x,dy,z) for x,y,z in arc],.0085,met,e)
    pad=[(.475*math.cos(a),0,H-.5+.525*math.sin(a)) for a in[math.radians(28+124*i/12) for i in range(13)]]
    p=tube('pad',pad,.034,lea,e); p.scale=(1,1.9,1)
    for s in(-1,1):
        x=s*.49
        cy=empty('cup',e); cy.location=(x,0,.285); cy.rotation_euler=(0,math.radians(-6*s),0)
        rot=(0,math.radians(90*s),0)
        lathe('shell',[(0,.115),(.15,.112),(.2,.1),(.232,.07),(.24,.03),(.235,-.01),(.2,-.03),(0,-.03)],shell,(0,0,0),cy,rot).scale=(1.18,1,1)
        lathe('disc',[(0,.1185),(.12,.1185),(.128,.1165),(.13,.112)],met,(0,0,0),cy,rot).scale=(1.18,1,1)
        torus('cush',.165,.064,lea,(-s*.055,0,0),cy,rot,1.2,1)
        cyl('mesh',.13,.01,cloth,(-s*.05,0,0),cy,rot)
        # yoke
        yk=[(s*.01,.262*math.cos(a),.0+.3*math.sin(a)) for a in[math.radians(180*i/10) for i in range(11)]]
        tube('yoke',yk,.012,met,cy); box('slider',(.028,.07,.2),(s*.012,0,.36),met,cy,.008)
        for yy in(-1,1): cyl('piv',.022,.03,met,(s*.01,yy*.262,0),cy,X90)
    return e
def leafy(name,center,rad,n,m,parent,seed=1,sz=.035):
    random.seed(seed); v=[];f=[]
    for i in range(n):
        d=Vector((random.gauss(0,1),random.gauss(0,1),random.gauss(0,1))).normalized()*(random.random()**.35)
        p=Vector((center[0]+d.x*rad[0],center[1]+d.y*rad[1],center[2]+d.z*rad[2]))
        a=Vector((random.gauss(0,1),random.gauss(0,1),random.gauss(0,1))).normalized(); b=a.orthogonal().normalized(); s=sz*random.uniform(.6,1.3)
        k=len(v); v+= [p-a*s,p+b*s*.45,p+a*s,p-b*s*.45]; f.append((k,k+1,k+2,k+3))
    me=D.meshes.new(name); me.from_pydata(v,[],f); me.update(); me.materials.append(m); return link(D.objects.new(name,me),parent)
def villa_obj():
    e=empty('villa')
    conc=bump(mat('conc',(.86,.85,.82),.75),18,.12,.004); dark=mat('dk',(.05,.052,.055),.45,.5); stone=bump(mat('st',(.42,.4,.37),.6),25,.2,.004); grass=bump(mat('gr',(.1,.2,.05),.95),120,.9,.012)
    wood=mat('wd',(.42,.21,.09),.42); t=wood.node_tree; wv=t.nodes.new('ShaderNodeTexWave'); wv.inputs['Scale'].default_value=14; wv.inputs['Distortion'].default_value=1.4; tc=t.nodes.new('ShaderNodeTexCoord'); cr=t.nodes.new('ShaderNodeValToRGB'); cr.color_ramp.elements[0].color=(.2,.085,.03,1); cr.color_ramp.elements[1].color=(.5,.26,.11,1); t.links.new(tc.outputs['Object'],wv.inputs['Vector']); t.links.new(wv.outputs[0],cr.inputs[0]); t.links.new(cr.outputs[0],t.nodes['Principled BSDF'].inputs['Base Color'])
    glass=mat('vg',(.85,.95,.95),.0,0,0,1,1.02,spec=.9); water=bump(mat('wa',(.03,.32,.36),.02,0,1,.35,1.33),9,.1,.01); warm=mat('wm',(1,.8,.6),.5,emit=(1,.62,.3),estr=5); wallin=mat('wi',(.8,.66,.5),.7); sofa=mat('so',(.25,.28,.3),.9); leaf=mat('lf',(.07,.16,.04),.6)
    box('base',(2.5,1.9,.1),(0,0,.05),dark,e,.012); box('lawn',(2.44,1.84,.03),(0,0,.105),grass,e,.004)
    box('terr',(1.75,1.35,.05),(.05,-.12,.13),stone,e,.004)
    # ground floor
    z0=.155; h1=.46
    box('slab1',(1.55,.95,.05),(.1,.12,z0+h1+.025),conc,e,.004); box('backw',(1.5,.04,h1),(.1,.56,z0+h1/2),conc,e,.002); box('sidew',(.05,.86,h1),(-.62,.14,z0+h1/2),conc,e,.002)
    box('woodw',(.5,.05,h1),(-.36,-.27,z0+h1/2),wood,e,.002); box('fl',(1.45,.86,.01),(.1,.12,z0+.006),wood,e,0)
    box('gf',(.92,.008,h1),(.38,-.27,z0+h1/2),glass,e,0); box('gs',(.008,.82,h1),(.84,.14,z0+h1/2),glass,e,0)
    for x in(-.08,.15,.38,.61,.84): box('mu',(.014,.022,h1),(x,-.27,z0+h1/2),dark,e,.001)
    for y in(.0,.27,.55): box('mu',(.022,.014,h1),(.84,y,z0+h1/2),dark,e,.001)
    box('lamp',(1.1,.5,.01),(.25,.15,z0+h1-.008),warm,e,0); box('part',(.03,.5,h1),(.1,.3,z0+h1/2),wallin,e,0)
    box('sofa',(.36,.14,.09),(.45,.2,z0+.055),sofa,e,.02); box('sofab',(.36,.05,.17),(.45,.28,z0+.09),sofa,e,.02); box('tbl',(.2,.1,.04),(.45,.03,z0+.03),wood,e,.004)
    # upper floor, cantilevered
    z1=z0+h1+.05; h2=.4
    box('sl2',(1.22,1.0,.05),(-.22,.0,z1+.025),conc,e,.004); box('roof',(1.3,1.08,.055),(-.22,.0,z1+h2+.075),conc,e,.004); box('soff',(1.2,.98,.008),(-.22,.0,z1-.003),wood,e,0)
    box('b2',(1.18,.04,h2),(-.22,.46,z1+.05+h2/2),conc,e,.002); box('s2',(.05,.96,h2),(-.8,.0,z1+.05+h2/2),conc,e,.002); box('s3',(.05,.5,h2),(.36,.23,z1+.05+h2/2),conc,e,.002)
    box('g2',(1.1,.008,h2),(-.22,-.44,z1+.05+h2/2),glass,e,0); box('g3',(.008,.44,h2),(.36,-.24,z1+.05+h2/2),glass,e,0)
    for x in(-.5,-.22,.07,.35): box('mu2',(.014,.022,h2),(x,-.44,z1+.05+h2/2),dark,e,.001)
    box('lamp2',(.9,.6,.01),(-.22,.0,z1+.05+h2-.008),warm,e,0); box('bed',(.4,.45,.1),(-.3,.15,z1+.1),mat('bd',(.75,.73,.7),.9),e,.03); box('in2',(.03,.8,h2),(.05,.05,z1+.05+h2/2),wallin,e,0)
    # wood slats
    for i in range(9): box('sl',(.012,.03,h2),(-.76+i*.03,-.46,z1+.05+h2/2),wood,e,.001)
    # pool + deck
    box('poolr',(.96,.42,.03),(.35,-.68,.125),conc,e,.004); box('pool',(.88,.34,.02),(.35,-.68,.135),water,e,.002)
    box('deck',(.5,.42,.03),(-.42,-.68,.125),wood,e,.003)
    for i in range(2): box('loung',(.09,.24,.03),(-.52+i*.18,-.68,.165),mat('ln%d'%i,(.85,.84,.8),.8),e,.01)
    for i,(x,y,r,h) in enumerate([(-1.0,.42,.15,.5),(1.06,.62,.17,.62),(1.06,.1,.12,.36),(-1.04,-.3,.11,.32),(-.72,.78,.14,.5)]):
        random.seed(i+20); tr=mat('tr%d'%i,(.16,.11,.07),.8)
        for k in range(3):
            dx,dy=random.uniform(-.6,.6)*r,random.uniform(-.6,.6)*r
            tube('trunk',[(x,y,.1),(x+dx*.3,y+dy*.3,.1+h*.45),(x+dx,y+dy,.1+h*1.05)],.0065,tr,e)
        for k in range(7):
            a_=k*2.4; q=r*random.uniform(.25,.7); leafy('leaf',(x+math.cos(a_)*q,y+math.sin(a_)*q,.1+h*random.uniform(.72,1.35)),(r*.55,r*.55,r*random.uniform(.4,.62)),650,leaf,e,i*10+k,.017)
    leafy('hedge',(.1,.82,.2),(1.0,.07,.1),5000,leaf,e,9,.018)
    return e
