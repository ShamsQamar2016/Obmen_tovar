from bike_clip import *
def fabric(name,c,scale=140,st=.5):
    return bump(mat(name,c,.92,sheen=.08),scale,st,.004,'VOR')
def grid(name,nx,ny,fn,m,parent,thick=0,sub=0):
    v=[fn(i/(nx-1),j/(ny-1)) for i in range(nx) for j in range(ny)]; f=[(i*ny+j,(i+1)*ny+j,(i+1)*ny+j+1,i*ny+j+1) for i in range(nx-1) for j in range(ny-1)]
    me=D.meshes.new(name); me.from_pydata(v,[],f); me.update(); me.materials.append(m); o=link(D.objects.new(name,me),parent)
    for p in me.polygons: p.use_smooth=True
    if thick: s=o.modifiers.new('s','SOLIDIFY'); s.thickness=thick; s.offset=0
    if sub: s=o.modifiers.new('u','SUBSURF'); s.levels=s.render_levels=sub
    return o
def pillow(name,size,loc,m,parent,r=.35,rot=(0,0,0),puff=.25):
    """юмшоқ ёстиқ: юмалоқ четли, ўртаси бўртган"""
    x,y,z=[s/2 for s in size]; n=24; v=[];f=[]
    import bmesh
    bpy.ops.mesh.primitive_uv_sphere_add(segments=64,ring_count=32,radius=1); o=bpy.context.object; o.name=name; p=3.6
    for q in o.data.vertices:
        a,b,c=q.co; k=(abs(a)**p+abs(b)**p+abs(c)**(2.4))**(1/p); a,b,c=a/k,b/k,c/max(k,.001); q.co=(a*x,b*y,c*z*(1+puff*(1-abs(a)**2)*(1-abs(b)**2)))
    o.data.materials.append(m); o.parent=parent; o.location=loc; o.rotation_euler=rot
    for q in o.data.polygons: q.use_smooth=True
    return o
def screenmat(seed=0):
    s=D.materials.new('scr'); s.use_nodes=True; t=s.node_tree; b=t.nodes['Principled BSDF']; b.inputs['Roughness'].default_value=.08; tc=t.nodes.new('ShaderNodeTexCoord'); no=t.nodes.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value=1.3; no.inputs['Detail'].default_value=1; no.inputs['Distortion'].default_value=1.4
    cr=t.nodes.new('ShaderNodeValToRGB'); r=cr.color_ramp; r.elements[0].position=.3; r.elements[0].color=(.0,.05,.14,1); r.elements[1].position=.72; r.elements[1].color=(1,.5,.2,1)
    for p,c in[(.45,(.0,.22,.4,1)),(.57,(.25,.6,.75,1))]: q=r.elements.new(p); q.color=c
    t.links.new(tc.outputs['Object'],no.inputs['Vector']); t.links.new(no.outputs[0],cr.inputs[0]); t.links.new(cr.outputs[0],b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value=1.2; b.inputs['Base Color'].default_value=(0,0,0,1); return s
def electronics_obj():
    e=empty('laptop'); alu=mat('al',(.62,.64,.67),.3,1); blk=mat('k',(.012,.012,.014),.5); 
    o=rslab('base',1.5,1.02,.045,.07,alu,(0,0,.03),e,.012,X90); 
    for r in range(5):
        n=13
        for c in range(n): box('key',(.088,.082,.012),(-.6+c*.1,.27-r*.096,.056),blk,e,.006,2)
    box('space',(.5,.082,.012),(0,-.21,.056),blk,e,.006); box('pad',(.5,.24,.003),(0,-.375,.0535),mat('tp',(.5,.52,.55),.35,1),e,.001)
    l=empty('lid',e); l.location=(0,.49,.055); l.rotation_euler=(math.radians(-17),0,0)
    rslab('lidb',1.5,.98,.028,.06,alu,(0,.012,.5),l,.01); rslab('gl',1.47,.95,.004,.05,mat('g',(.003,.003,.004),.05,0,1),(0,-.0035,.5),l,0); rslab('sc',1.41,.86,.002,.03,screenmat(),(0,-.0065,.515),l,0)
    cyl('hinge',.018,1.1,blk,(0,0,0),l,(0,math.pi/2,0),.003); return e
def phones_cat_obj():
    e=empty('two'); a=phone_obj(); a.parent=e; a.location=(-.22,-.12,0); a.rotation_euler[2]=math.radians(14); b=phone_obj(); b.parent=e; b.location=(.36,.32,0); b.rotation_euler[2]=math.radians(200); return e
def clothes_obj():
    """тахланган кўйлак ва свитерлар"""
    e=empty('knit'); z=0
    def fold(w,d,h,m,z,y=0):
        # буклама: олд чети юмалоқ, орқаси очиқ қатламлар
        t=h/2
        for k in range(2): rslab('ply',w,d,t*.96,.09,m,(0,y,z+t*(k+.5)),e,t*.46,X90,seg=6)
        cyl('roll',h*.5,w-.12,m,(0,y-d/2+.055,z+h/2),e,(0,math.pi/2,0),bev=h*.3)
    for i,(c,w,d,h) in enumerate([((.018,.04,.085),1.18,.9,.2),((.5,.43,.34),1.14,.88,.21),((.25,.055,.03),1.12,.86,.22)]):
        m=fabric('kn%d'%i,c,34,1); t=m.node_tree; wv=t.nodes.new('ShaderNodeTexWave'); wv.inputs['Scale'].default_value=16; wv.inputs['Distortion'].default_value=.4; tc=t.nodes.new('ShaderNodeTexCoord'); bp=t.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=.8; bp.inputs['Distance'].default_value=.006; t.links.new(tc.outputs['Object'],wv.inputs['Vector']); t.links.new(wv.outputs[0],bp.inputs['Height']); t.links.new(bp.outputs[0],t.nodes['Principled BSDF'].inputs['Normal'])
        fold(w,d,h,m,z); z+=h+.004
    m=fabric('rb',(.19,.04,.022),40,.9); torus('neck',.19,.03,m,(0,-.02,z+.012),e,(0,0,0),1.2,.72); lathe('in',[(0,0),(.17,0),(.17,.002),(0,.002)],mat('ins',(.09,.02,.012),.95),(0,-.02,z),e).scale=(1.2,.72,1)
    box('label',(.13,.004,.055),(0,.085,z+.02),mat('lb',(.9,.88,.84),.7),e,.001,rot=(math.radians(-35),0,0)); return e
def home_obj():
    e=empty('kettle'); st=mat('ks',(.83,.84,.86),.11,1); wd=woodmat('kw',(.36,.17,.07),(.2,.08,.03),6,axis=(8,1,1)); bk=mat('kb',(.02,.02,.022),.4)
    lathe('body',[(0,0),(.52,0),(.56,.015),(.575,.05),(.56,.2),(.5,.4),(.4,.55),(.3,.63),(.27,.645),(.27,.655)],st,(0,0,0),e); lathe('lid',[(.275,.655),(.272,.668),(.2,.7),(.08,.722),(0,.726)],st,(0,0,0),e)
    sphere('knob',.05,wd,(0,0,.775),e); cyl('kn',.018,.05,st,(0,0,.735),e)
    q=[]; n=26
    for i in range(n):
        t=i/(n-1); q.append((.44+.42*t,0,.33+.02*t+.36*t**1.5))
    prev=None; v=[];f=[];k=32
    for i,p in enumerate(q):
        t=i/(n-1); r=.105-.062*t**.7; a=V(q[min(i+1,n-1)])-V(q[max(i-1,0)]); a.normalize(); u=V((-a.z,0,a.x))
        for j in range(k):
            b=2*math.pi*j/k; w=V(p)+u*r*math.cos(b)+V((0,1,0))*r*math.sin(b); v.append(tuple(w))
    f=[(i*k+j,i*k+(j+1)%k,(i+1)*k+(j+1)%k,(i+1)*k+j) for i in range(n-1) for j in range(k)]; me=D.meshes.new('sp'); me.from_pydata(v,[],f); me.update(); me.materials.append(st); o=link(D.objects.new('sp',me),e); s=o.modifiers.new('s','SOLIDIFY'); s.thickness=.008
    for p in me.polygons: p.use_smooth=True
    h=[(-.43,0,.5),(-.44,0,.75),(-.36,0,1.0),(-.12,0,1.13),(.12,0,1.13),(.36,0,1.0),(.44,0,.75),(.43,0,.5)]; tube('hd',h,.016,st,e); g=[(-.27,0,1.075),(-.12,0,1.128),(.12,0,1.128),(.27,0,1.075)]; tube('grip',g,.04,wd,e); return e
def furniture_obj():
    e=empty('chair'); f1=fabric('fa',(.05,.2,.17),110,.55); wd=woodmat('ow',(.42,.21,.09),(.26,.11,.045),7,axis=(1,1,.15))
    pillow('seat',(1.0,.95,.3),(0,-.05,.5),f1,e,puff=.12); pillow('back',(1.0,.28,.86),(0,.42,.86),f1,e,rot=(math.radians(-13),0,0),puff=.0); pillow('lum',(.62,.2,.36),(0,.2,.8),fabric('fb',(.62,.36,.16),90,.5),e,rot=(math.radians(-16),0,0),puff=.1)
    for s in(-1,1):
        rod('lf',(s*.5,-.46,0),(s*.53,-.42,.62),.024,wd,e,.032); rod('lb',(s*.5,.56,0),(s*.53,.42,.72),.024,wd,e,.032); tube('arm',[(s*.54,-.52,.66),(s*.55,-.3,.7),(s*.55,.1,.7),(s*.54,.46,.72)],.036,wd,e); rod('rl',(s*.52,-.42,.33),(s*.52,.48,.33),.022,wd,e)
    rod('fr',(-.52,-.43,.35),(.52,-.43,.35),.022,wd,e); rod('br',(-.52,.49,.35),(.52,.49,.35),.022,wd,e); return e
def transport_obj():
    e=empty('wheel'); w=empty('w',e); w.location=(0,0,.62); w.rotation_euler=(math.pi/2,0,0); ru=bump(mat('ty',(.02,.02,.021),.72),60,.12,.002); al=mat('rim',(.72,.74,.77),.18,1,.6); dk=mat('dr',(.09,.09,.1),.4,.8)
    lathe('tyre',[(.40,-.13),(.44,-.15),(.52,-.165),(.58,-.15),(.61,-.12),(.62,-.09),(.62,.09),(.61,.12),(.58,.15),(.52,.165),(.44,.15),(.40,.13)],ru,(0,0,0),w,seg=160)
    for z in(-.06,0,.06): lathe('gr',[(.6215,z-.007),(.6225,z-.006),(.6225,z+.006),(.6215,z+.007)],mat('gb',(.004,.004,.004),.9),(0,0,0),w,seg=160)
    lathe('barrel',[(.40,-.13),(.42,-.145),(.425,-.13),(.40,-.1),(.37,-.06),(.36,.1),(.41,.13)],al,(0,0,0),w,seg=128); 
    for sgn in(1,): lathe('lip',[(.36,.1),(.385,.118),(.415,.143),(.425,.138),(.40,.12)],al,(0,0,0),w,seg=128)
    lathe('disc',[(.08,.0),(.29,.0),(.29,.02),(.08,.02)],mat('dc',(.55,.55,.57),.3,1),(0,0,0),w); lathe('dback',[(0,-.03),(.36,-.03)],dk,(0,0,0),w); box('cal',(.12,.2,.07),(-.24,.0,.02),mat('cl',(.55,.03,.02),.3,0,1),w,.02)
    lathe('hub',[(0,.105),(.05,.105),(.06,.098),(.11,.085),(.12,.06),(.12,.03)],al,(0,0,0),w)
    for i in range(5):
        for s in(-1,1):
            a=2*math.pi*i/5+math.pi/2; b=a+s*.2; a0=a+s*.32
            v=[];sec=[(0,.0),(1,.0)]
            p0=V((.09*math.cos(a0),.09*math.sin(a0),.075)); p1=V((.385*math.cos(b),.385*math.sin(b),.115)); d=(p1-p0).normalized(); n=V((-d.y,d.x,0)).normalized()
            for p,wd,dp in((p0,.036,.06),(p0.lerp(p1,.5)+V((0,0,.004)),.026,.05),(p1,.034,.06)): v+=[tuple(p-n*wd-V((0,0,dp))),tuple(p-n*wd*.8),tuple(p+n*wd*.8),tuple(p+n*wd-V((0,0,dp)))]
            f=[(k*4+j,k*4+j+1,k*4+j+5,k*4+j+4) for k in range(2) for j in range(3)]; me=D.meshes.new('sp'); me.from_pydata(v,[],f); me.update(); me.materials.append(al); o=link(D.objects.new('sp',me),w); b_=o.modifiers.new('b','BEVEL'); b_.width=.006; b_.segments=3; 
        a=2*math.pi*i/5+math.pi/2+math.pi/5; cyl('nut',.013,.03,dk,(.068*math.cos(a),.068*math.sin(a),.098),w,seg=6)
    return e
def kids_obj():
    e=empty('rings'); wb=woodmat('kw',(.68,.47,.27),(.52,.33,.17),5); cyl('b',.5,.1,wb,(0,0,.05),e,bev=.03); rod('p',(0,0,.1),(0,0,1.22),.05,wb,e)
    z=.1
    for i,(c,R,r) in enumerate([((.05,.2,.32),.36,.115),((.1,.34,.24),.31,.11),((.75,.5,.16),.265,.1),((.7,.24,.12),.22,.095),((.8,.74,.64),.175,.09)]): z+=r; torus('r',R,r,mat('kr%d'%i,c,.35,0,.5),(0,0,z),e); z+=r*.93
    sphere('top',.115,wb,(0,0,z+.1),e); return e
def sport_obj():
    e=empty('ball'); R=.6; m=bump(mat('bb',(.46,.13,.03),.5),70,1,.004,'VOR'); b=empty('b',e); b.location=(0,0,R); b.rotation_euler=(math.radians(22),math.radians(-28),math.radians(18)); sphere('s',R,m,(0,0,0),b,seg=128); k=mat('sm',(.012,.012,.012),.7)
    torus('a',R,.0085,k,(0,0,0),b); torus('c',R,.0085,k,(0,0,0),b,X90)
    for s in(-1,1):
        q=[]
        for i in range(80):
            a=2*math.pi*i/80; v=V((s*(.62+.16*math.cos(2*a)),math.cos(a)*.8,math.sin(a)*.8)).normalized()*R; q.append(tuple(v))
        ptube('l',q,.0085,k,b,True)
    return e
def books_obj():
    e=empty('books'); pg=bump(mat('pg',(.82,.77,.66),.9),40,.2,.002); z=0
    pa=pg.node_tree; 
    for i,(c,w,d,h,r) in enumerate([((.03,.1,.2),1.15,.82,.17,4),((.5,.12,.06),1.05,.76,.13,-7),((.75,.7,.6),1.1,.78,.15,3),((.02,.2,.15),.95,.7,.11,-11)]):
        b=empty('bk',e); b.location=(0,0,z); b.rotation_euler[2]=math.radians(r); m=bump(mat('bc%d'%i,c,.6),260,.35,.002); t=.018
        for zz in(t/2,h-t/2): box('cv',(w,d,t),(0,0,zz),m,b,.005)
        box('pgs',(w-.05,d-.05,h-2*t),(.0,.012,h/2),pg,b,.004)
        for k in range(9): box('ln',(w-.048,d-.048,.0012),(0,.0125,t+(h-2*t)*(k+.5)/9),mat('pl%d%d'%(i,k),(.62,.56,.45),.9),b,0)
        grid('spn',12,3,lambda u,v_:((v_-.5)*w,-d/2-.028*math.sin(math.pi*u),h*u),m,b,.012); gd=mat('gd%d'%i,(.85,.6,.25),.3,1)
        for x in(-.36,.36): box('gl',(.01,.004,h*.7),(x,-d/2-.0355,h/2),gd,b,0)
        box('gt',(.34,.004,h*.2),(0,-d/2-.0355,h/2),gd,b,0); z+=h+.001
    return e
def tools_obj():
    e=empty('tools'); st=mat('ts',(.62,.64,.66),.2,1); pol=mat('tp',(.8,.81,.83),.1,1); wd=woodmat('tw',(.55,.33,.15),(.38,.2,.08),8,axis=(6,6,.7)); ru=bump(mat('tr',(.02,.02,.022),.7),120,.3,.002)
    h=empty('hammer',e); h.rotation_euler=(0,math.radians(-14),0); h.location=(.16,0,0)
    n=20; prof=[(0,0),(.05,.004),(.062,.03),(.062,.1),(.052,.3),(.047,.55),(.04,.8),(.038,1.12),(0,1.12)]; o=lathe('hdl',prof,wd,(0,0,0),h); o.scale=(1,.72,1); o=lathe('hg',[(0,-.002),(.054,.0),(.067,.03),(.067,.1),(.058,.3),(.055,.42),(.05,.425)],ru,(0,0,0),h); o.scale=(1,.74,1)
    box('eye',(.15,.13,.16),(0,0,1.1),st,h,.03); rod('nk',(.06,0,1.1),(.2,0,1.1),.052,st,h,.05); cyl('face',.085,.1,pol,(.24,0,1.1),h,(0,math.pi/2,0),.012)
    for s in(-1,1):
        v=[]; m=9
        for i in range(m):
            t=i/(m-1); x=-.06-.34*t; zc=1.115-.17*t**2.2; w=.05*(1-.35*t); th=.055*(1-.82*t); y0=s*.012*min(1,t*3)
            v+=[(x,y0,zc+th),(x,y0+s*w,zc+th*.8),(x,y0+s*w,zc-th*.8),(x,y0,zc-th)]
        f=[(i*4+j,i*4+(j+1)%4,(i+1)*4+(j+1)%4,(i+1)*4+j) for i in range(m-1) for j in range(4)]+[(4*m-4,4*m-3,4*m-2,4*m-1)]; me=D.meshes.new('cw'); me.from_pydata(v,[],f); me.update(); me.materials.append(pol); o=link(D.objects.new('cw',me),h); b=o.modifiers.new('b','BEVEL'); b.width=.008; b.segments=3
    # калит
    w=empty('wrench',e); w.location=(-.42,.12,0); w.rotation_euler=(0,math.radians(-14),0); rslab('sh',.085,.8,.035,.03,pol,(0,0,.52),w,.012); rslab('shi',.045,.62,.04,.02,st,(0,0,.52),w,.004); lathe('ring',[(.062,-.03),(.105,-.03),(.112,-.02),(.112,.02),(.105,.03),(.062,.03),(.062,-.03)],pol,(0,0,.112),w,X90,seg=48)
    q=[]; 
    for i in range(25):
        a=math.radians(128+284*i/24); q.append((.1*math.cos(a),0,1.02+.1*math.sin(a)))
    P=[]; 
    for i in range(25):
        a=math.radians(130+280*i/24); P.append((.135*math.cos(a),.135*math.sin(a)))
    P+=[(.075,.125),(.068,.0),(.04,-.045),(-.04,-.045),(-.068,.0),(-.075,.125)]
    k=len(P); v=[(x,-.028,1.02+z) for x,z in P]+[(x,.028,1.02+z) for x,z in P]; f=[tuple(range(k)),tuple(range(2*k-1,k-1,-1))]+[(i,k+i,k+(i+1)%k,(i+1)%k) for i in range(k)]; me=D.meshes.new('jaw'); me.from_pydata(v,[],f); me.update(); me.materials.append(pol); o=link(D.objects.new('jaw',me),w); b=o.modifiers.new('b','BEVEL'); b.width=.008; b.segments=3; return e
def hobby_obj():
    e=empty('guitar'); g=empty('g',e); g.rotation_euler=(math.radians(-9),0,0); top=woodmat('gt',(.72,.42,.18),(.58,.3,.11),10,.25,.8,(9,1,.5)); side=woodmat('gs',(.2,.07,.03),(.1,.03,.015),8,.25,.9,(1,1,3)); eb=mat('eb',(.025,.018,.014),.4); st=mat('gs2',(.8,.8,.78),.2,1)
    def hw(t): # t 0 паст .. 1 тепа
        return .37*math.sin(math.pi*min(1,t/.62+.0))**.62 if t<.31 else None
    R=[(0,0),(.12,.01),(.24,.05),(.335,.13),(.385,.25),(.375,.37),(.32,.47),(.265,.55),(.25,.62),(.265,.70),(.285,.78),(.28,.87),(.235,.95),(.15,.995),(0,1.01)]
    from mathutils.geometry import interpolate_bezier
    C=[V((x,0,z)) for x,z in R]; S=[]
    for i in range(len(C)-1):
        p0,p1=C[max(i-1,0)],C[i]; p2,p3=C[i+1],C[min(i+2,len(C)-1)]
        for k in range(8):
            t=k/8; S.append(.5*((2*p1)+(p2-p0)*t+(2*p0-5*p1+4*p2-p3)*t*t+(-p0+3*p1-3*p2+p3)*t**3))
    S.append(C[-1]); L=[(p.x,p.z) for p in S]+[(-p.x,p.z) for p in S[-2:0:-1]]; k=len(L)
    def plate(nm,y0,y1,sc,m,bev):
        cx,cz=0,.5; v=[(x*sc,y,cz+(z-cz)*sc) for y in(y0,y1) for x,z in L]; f=[tuple(range(k)),tuple(range(2*k-1,k-1,-1))]+[(i,k+i,k+(i+1)%k,(i+1)%k) for i in range(k)]; me=D.meshes.new(nm); me.from_pydata(v,[],f); me.update(); me.materials.append(m); o=link(D.objects.new(nm,me),g)
        if bev: b=o.modifiers.new('b','BEVEL'); b.width=bev; b.segments=3; b.limit_method='ANGLE'
    plate('sides',-.08,.1,1,side,.006); plate('bind',-.088,-.079,1.0,mat('bi',(.85,.8,.7),.4),.002); plate('top',-.0915,-.085,.985,top,.002)
    lathe('hole',[(0,0),(.095,0),(.095,.001),(0,.001)],mat('hl',(.008,.005,.004),.9),(0,-.0935,.64),g,X90); 
    for r in(.105,.118): torus('ros',r,.0028,eb,(0,-.0925,.64),g,X90)
    box('bridge',(.2,.018,.035),(0,-.099,.29),eb,g,.006); box('sad',(.12,.012,.006),(0,-.11,.296),mat('sd',(.9,.87,.8),.4),g,.001)
    box('neck',(.075,.05,.86),(0,-.075,1.25),side,g,.02); box('fb',(.072,.014,1.02),(0,-.103,1.17),eb,g,.004)
    for i in range(1,19): box('fr',(.07,.004,.004),(0,-.1115,1.68-1.384*(1-2**(-i/12))),st,g,.001)
    rslab('head',.13,.26,.03,.02,side,(0,-.075,1.80),g,.006)
    for s in(-1,1):
        for z in(1.73,1.80,1.87): cyl('tn',.008,.03,st,(s*.042,-.1,z),g,X90,.002); rod('tp',(s*.06,-.075,z),(s*.09,-.075,z),.004,st,g); box('tk',(.03,.012,.026),(s*.1,-.075,z),st,g,.005)
    for i in range(6): x=-.026+i*.0105; rod('str',(x*1.6,-.114,.296),(x,-.1165,1.68),.0011,st,g,seg=8)
    return e
def pets_obj():
    e=empty('bowl'); st=mat('ps',(.82,.83,.85),.12,1); lathe('b',[(0,.02),(.3,.02),(.36,.05),(.4,.14),(.43,.24),(.45,.262),(.47,.265),(.485,.25),(.52,.1),(.56,.02),(.555,.0),(.53,.0)],st,(0,0,0),e); cyl('rb',.54,.03,mat('pr',(.02,.02,.02),.8),(0,0,.013),e,bev=.01)
    ms=[bump(mat('kb%d'%i,c,.85),50,.5,.004) for i,c in enumerate([(.34,.17,.07),(.42,.22,.1),(.26,.12,.05)])]; random.seed(4)
    for i in range(150):
        a=random.uniform(0,6.283); r=.37*math.sqrt(random.random()); z=.17+.11*(1-(r/.38)**2)+random.uniform(-.015,.02); o=torus('k',.028,.0165,ms[i%3],(r*math.cos(a),r*math.sin(a),z),e,(random.uniform(-.9,.9),random.uniform(-.9,.9),0))
    # бўйинбоғ
    lea=bump(mat('col',(.36,.13,.05),.45,0,.2),90,.25,.003); c=empty('c',e); c.location=(.62,-.36,.0); 
    lathe('cl',[(.255,.0),(.27,.0),(.27,.075),(.255,.075),(.255,.0)],lea,(0,0,0),c); cyl('tag',.055,.008,mat('tg',(.85,.62,.28),.18,1),(0,-.275,-.0+.06),c,(math.radians(80),0,0),.002); torus('rg',.02,.004,st,(0,-.274,.105),c,(0,math.pi/2,0)); box('bk',(.09,.03,.09),(-.19,-.19,.0375),st,c,.01,rot=(0,0,math.radians(-45))); return e
def other_obj():
    e=empty('box'); cb=bump(mat('cb',(.52,.34,.19),.85),70,.12,.002); tp=mat('tpe',(.62,.47,.28),.25,0,.6); w,d,h=1.15,.85,.75
    box('b',(w,d,h),(0,0,h/2),cb,e,.008)
    for s in(-1,1): box('fl',(w-.004,d/2-.004,.01),(0,s*d/4,h+.004),cb,e,.003)
    box('t',(w+.002,.13,.003),(0,0,h+.0105),tp,e,0)
    for s in(-1,1): box('t2',(.003,.13,.2),(s*(w/2+.001),0,h-.09),tp,e,0)
    bk=mat('ink',(.05,.04,.035),.8)
    for k in range(2):
        x=.3+k*.16; box('a',(.02,.002,.12),(x,-d/2-.001,.17),bk,e,0); 
        for s in(-1,1): box('a2',(.05,.002,.016),(x+s*.017,-d/2-.001,.217),bk,e,0,rot=(0,math.radians(45*s),0))
    box('a3',(.26,.002,.012),(.38,-d/2-.001,.095),bk,e,0); box('lab',(.36,.002,.24),(-.3,-d/2-.001,.5),mat('lbl',(.9,.9,.88),.6),e,0)
    for i in range(5): box('ll',(.28-.05*(i%2),.002,.012),(-.32+.0,-d/2-.0025,.57-i*.035),bk,e,0)
    return e
def free_obj():
    e=empty('gift'); pp=mat('gp',(.88,.86,.82),.5); rb=mat('rb',(.02,.22,.12),.28,.0,.3,sheen=.6); w,h=1.0,.66
    box('b',(w,w,h),(0,0,h/2),pp,e,.012); box('l',(w+.05,w+.05,.17),(0,0,h+.03),pp,e,.012); T=h+.115
    for a in(0,1):
        s=(.13,w+.056,.0) if a else (w+.056,.13,.0); box('r1',(s[0],s[1],.004),(0,0,T+.002),rb,e,0); 
        for q in(-1,1): box('r2',(.13,.004,T) if a else (.004,.13,T),(0,q*(w/2+.028),T/2) if a else (q*(w/2+.028),0,T/2),rb,e,0)
    W=.06
    for s,ph in((1,.0),(-1,.0),(1,1.3),(-1,1.3)):
        def fn(u,v_,s=s,ph=ph):
            t=2*math.pi*u; r=.34*(math.sin(t/2)**.9); an=(t/2-math.pi/2)*.92; x=s*(.02+r*math.cos(an)); z=T+.045+ .5*r*math.sin(an)+.11*math.sin(t/2); y=(v_-.5)*2*W*(1+.35*math.sin(t/2)); c,sn=math.cos(ph),math.sin(ph); return (x*c-y*sn,x*sn+y*c,z)
        grid('bow',48,7,fn,rb,e,.004,1)
    for s,ph in((1,.55),(-1,.75)):
        def fn(u,v_,s=s,ph=ph):
            x=s*(.03+.52*u); y=(v_-.5)*2*W; z=T+.02+.035*math.sin(u*9)*(1-u*.4)+.01; c,sn=math.cos(-ph),math.sin(-ph); return (x*c-y*sn,x*sn+y*c,z)
        grid('tail',40,7,fn,rb,e,.004,1)
    pillow('knot',(.13,.15,.11),(0,0,T+.07),rb,e,puff=.1); return e
def swap_cat_obj():
    e=empty('sw'); a=phones_obj(); a.parent=e; a.location=(-.48,0,0); a.rotation_euler[2]=math.radians(24); a.scale=(.95,)*3; b=phone_obj(); b.parent=e; b.location=(.5,.05,0); b.rotation_euler[2]=math.radians(-2); b.scale=(.66,)*3; return e
