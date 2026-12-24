import json,os
from objects import *
V=Vector
STEEL=(.8,.81,.83)
def rod(name,a,b,r,m,parent,r2=None,seg=32):
    a,b=V(a),V(b); d=b-a; L=d.length; r2=r if r2 is None else r2
    o=lathe(name,[(0,0),(r,0),(r2,L),(0,L)],m,a,parent,seg=seg,ang=50); o.rotation_mode='QUATERNION'; o.rotation_quaternion=d.to_track_quat('Z','Y'); return o
def ptube(name,pts,r,m,parent,cyclic=False,seg=10):
    c=D.curves.new(name,'CURVE'); c.dimensions='3D'; c.bevel_depth=r; c.bevel_resolution=seg; c.use_fill_caps=True
    s=c.splines.new('POLY'); s.points.add(len(pts)-1); s.use_cyclic_u=cyclic; s.use_smooth=True
    for p,q in zip(s.points,pts): p.co=(*q,1)
    c.materials.append(m); return link(D.objects.new(name,c),parent)
def sphere(name,r,m,loc,parent,scale=(1,1,1),seg=64):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg,ring_count=seg//2,radius=r); o=bpy.context.object; o.name=name; o.data.materials.append(m); o.parent=parent; o.location=loc; o.scale=scale
    for p in o.data.polygons: p.use_smooth=True
    return o
def woodmat(name,c1,c2,scale=9,rough=.38,coat=.3,axis=(1,1,1)):
    m=mat(name,c1,rough,0,coat); t=m.node_tree; tc=t.nodes.new('ShaderNodeTexCoord'); mp=t.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=axis
    n=t.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=scale; n.inputs['Detail'].default_value=6; n.inputs['Distortion'].default_value=.6
    cr=t.nodes.new('ShaderNodeValToRGB'); cr.color_ramp.elements[0].position=.33; cr.color_ramp.elements[1].position=.68; cr.color_ramp.elements[0].color=(*c2,1); cr.color_ramp.elements[1].color=(*c1,1)
    t.links.new(tc.outputs['Object'],mp.inputs[0]); t.links.new(mp.outputs[0],n.inputs['Vector']); t.links.new(n.outputs[0],cr.inputs[0]); t.links.new(cr.outputs[0],t.nodes['Principled BSDF'].inputs['Base Color']); return m
def clip_obj():
    e=empty('clip'); m=mat('csteel',(.86,.88,.9),.07,1); P=json.load(open(os.path.join(os.path.dirname(__file__),'clip.json')))
    r=.0255; P=[(x,y,z+r) for x,y,z in P]; ptube('wire',P,r,m,e,seg=14)
    for p in(P[0],P[-1]): sphere('end',r,m,p,e,seg=32)
    return e
def bike_obj():
    """шаҳар велосипеди: узунлиги X бўйлаб, олди +X"""
    e=empty('bike'); paint=mat('paint',(.012,.16,.085),.22,.25,1); chrome=mat('chr',STEEL,.12,1); alu=mat('ba',(.7,.71,.73),.24,1); rub=bump(mat('tyre',(.022,.021,.02),.72),160,.3,.002); wall=mat('twall',(.55,.33,.16),.7); lea=bump(mat('sad',(.3,.13,.055),.4,0,.2),70,.2,.003); blk=mat('bb',(.015,.015,.017),.35,.4)
    R=.345; rw=(-.51,0,R+.022); fw=(.545,0,R+.022); bb=(-.085,0,.29); st=(-.255,0,.83); ht=(.355,0,.86); hb=(.392,0,.735)
    for c,rear in((rw,1),(fw,0)):
        w=empty('wheel',e); w.location=c; w.rotation_euler=(math.pi/2,0,0); w.name='wheel_r' if rear else 'wheel_f'
        torus('tyre',R,.0205,rub,(0,0,0),w); torus('wallt',R-.006,.0185,wall,(0,0,0),w)
        lathe('rim',[(R-.045,-.006),(R-.042,-.012),(R-.022,-.0125),(R-.018,-.0105),(R-.018,.0105),(R-.022,.0125),(R-.042,.012),(R-.045,.006),(R-.045,-.006)],chrome,(0,0,0),w,seg=128)
        lathe('hub',[(0,-.05),(.01,-.05),(.01,-.036),(.03,-.035),(.03,-.031),(.015,-.026),(.013,0),(.015,.026),(.03,.031),(.03,.035),(.01,.036),(.01,.05),(0,.05)],alu,(0,0,0),w,seg=48)
        for i in range(32):
            s=1 if i%2 else -1; a=2*math.pi*i/32; b=a+(.62 if (i//2)%2 else -.62)
            rod('sp',(.027*math.cos(b),.027*math.sin(b),s*.033),((R-.044)*math.cos(a),(R-.044)*math.sin(a),0),.00125,chrome,w,seg=8)
        rod('valve',((R-.044),0,0),((R-.085),0,0),.003,chrome,w,seg=12)
    # рама
    T=.0165
    rod('down',(hb[0],0,hb[2]+.02),bb,.019,paint,e); rod('top',(ht[0]-.004,0,ht[2]-.035),(st[0]+.004,0,st[2]-.04),T,paint,e); rod('seat',bb,(st[0],0,st[2]),T,paint,e)
    rod('head',hb,(ht[0]-.008,0,ht[2]+.012),.022,paint,e)
    for s in(-1,1):
        rod('cs',(bb[0]-.02,s*.024,bb[2]),(rw[0],s*.056,rw[2]),.0095,paint,e,.0075); rod('ss',(st[0]+.008,s*.017,st[2]-.05),(rw[0],s*.056,rw[2]),.0085,paint,e,.0065)
        cyl('drop',.017,.007,chrome,(rw[0],s*.056,rw[2]),e,X90,.002); cyl('axn',.011,.02,chrome,(rw[0],s*.066,rw[2]),e,X90,.003)
        # вилка
        tube('fork',[(hb[0]+.006,s*.03,hb[2]-.02),(hb[0]+.03,s*.045,hb[2]-.12),(hb[0]+.075,s*.05,hb[2]-.25),(fw[0]-.035,s*.05,fw[2]+.06),(fw[0],s*.05,fw[2])],.0105,paint,e); cyl('axf',.011,.02,chrome,(fw[0],s*.06,fw[2]),e,X90,.003)
    box('crown',(.05,.085,.03),(hb[0]+.008,0,hb[2]-.022),chrome,e,.012)
    cyl('bbs',.024,.075,paint,bb,e,X90,.004); cyl('hs1',.026,.012,chrome,(hb[0]-.001,0,hb[2]-.004),e,(0,math.radians(-16),0),.003); cyl('hs2',.026,.014,chrome,(ht[0]-.01,0,ht[2]+.018),e,(0,math.radians(-16),0),.003)
    # эгар
    rod('post',(st[0]+.004,0,st[2]-.01),(st[0]-.03,0,.965),.0135,chrome,e); cyl('clamp',.021,.028,chrome,(st[0],0,st[2]-.004),e,(0,math.radians(-13),0),.004)
    prof=[(-.145,.075),(-.13,.083),(-.09,.08),(-.05,.058),(0,.034),(.05,.024),(.1,.02),(.135,.013)]; v=[];f=[];n=14
    for i,(x,w) in enumerate(prof):
        for j in range(n+1):
            a=math.pi*j/n; y=w*math.cos(a); v.append((x,y,.028*math.sin(a)**.55-.03*(abs(y)/.083)**2+(.016 if i==0 else .012*(abs(x)/.14)**2)))
    k=n+1; f=[(i*k+j,(i+1)*k+j,(i+1)*k+j+1,i*k+j+1) for i in range(len(prof)-1) for j in range(n)]
    me=D.meshes.new('saddle'); me.from_pydata(v,[],f); me.update(); me.materials.append(lea); o=link(D.objects.new('saddle',me),e); o.location=(st[0]-.025,0,.985)
    so=o.modifiers.new('s','SOLIDIFY'); so.thickness=.012; so.offset=1; su=o.modifiers.new('u','SUBSURF'); su.levels=su.render_levels=2
    for p in me.polygons: p.use_smooth=True
    for s in(-1,1): tube('rail',[(st[0]-.15,s*.03,.985),(st[0]-.08,s*.022,.965),(st[0],s*.022,.962),(st[0]+.06,s*.012,.985)],.0035,chrome,e)
    # руль
    rod('stem',(ht[0]-.012,0,ht[2]+.02),(ht[0]-.03,0,.955),.013,chrome,e); rod('stemh',(ht[0]-.03,0,.95),(ht[0]+.045,0,.965),.0125,chrome,e); cyl('stc',.019,.042,chrome,(ht[0]+.05,0,.966),e,X90,.004)
    h0=ht[0]+.05
    tube('bar',[(h0-.13,-.265,.985),(h0-.06,-.25,.985),(h0+.01,-.2,.985),(h0+.01,-.09,.968),(h0,-.03,.966),(h0,.03,.966),(h0+.01,.09,.968),(h0+.01,.2,.985),(h0-.06,.25,.985),(h0-.13,.265,.985)],.0105,chrome,e)
    for s in(-1,1):
        rod('gripb',(h0-.15,s*.267,.985),(h0-.045,s*.243,.985),.0155,lea,e); cyl('gcap',.0165,.006,chrome,(h0-.152,s*.267,.985),e,(0,math.pi/2,0),.002)
        tube('lever',[(h0-.01,s*.225,.975),(h0-.03,s*.24,.955),(h0-.11,s*.26,.95)],.0045,chrome,e)
        tube('cable',[(h0+.01,s*.2,.975),(h0+.075,s*.13,.99),(h0+.07,s*.04,.9),(hb[0]+.045,s*.012,.8)],.0024,blk,e)
    # чироқ
    lathe('lampb',[(0,-.03),(.016,-.028),(.03,-.008),(.034,.016),(.034,.022),(.03,.024)],chrome,(hb[0]+.065,0,.845),e,(0,math.pi/2,0)); lathe('lampg',[(.03,.022),(.018,.03),(0,.033)],mat('lg2',(.95,.95,.9),.05,0,1,.3),(hb[0]+.065,0,.845),e,(0,math.pi/2,0)); rod('lbr',(hb[0]+.0,0,.83),(hb[0]+.06,0,.84),.005,chrome,e)
    # крило
    for c,a0,a1 in((rw,-10,150),(fw,35,150)):
        q=[]
        for i in range(29):
            a=math.radians(a0+(a1-a0)*i/28); q.append(a)
        v=[];f=[];w=9
        for a in q:
            for j in range(w):
                y=-.03+.06*j/(w-1); rr=R+.038+.010*(1-(y/.03)**2); v.append((c[0]-rr*math.cos(a),y,c[2]+rr*math.sin(a)))
        f=[(i*w+j,i*w+j+1,(i+1)*w+j+1,(i+1)*w+j) for i in range(28) for j in range(w-1)]
        me=D.meshes.new('fender'); me.from_pydata(v,[],f); me.update(); me.materials.append(paint); o=link(D.objects.new('fender',me),e); s_=o.modifiers.new('s','SOLIDIFY'); s_.thickness=.002
        for p in me.polygons: p.use_smooth=True
    # узатма
    Y=-.052
    lathe('ring',[(.088,-.002),(.099,-.002),(.099,.002),(.088,.002),(.088,-.002)],chrome,(bb[0],Y,bb[2]),e,X90,seg=88); knurl('teeth',.103,.0025,chrome,(bb[0],Y,bb[2]),e,X90,44,.006)
    lathe('ringin',[(0,-.004),(.03,-.004),(.03,.004),(0,.004)],chrome,(bb[0],Y,bb[2]),e,X90)
    for i in range(5):
        a=2*math.pi*i/5+.3; rod('arm',(bb[0],Y,bb[2]),(bb[0]+.092*math.cos(a),Y,bb[2]+.092*math.sin(a)),.007,chrome,e,.005)
    knurl('cog',.038,.004,chrome,(rw[0],Y,rw[2]),e,X90,18,.006)
    ca=math.radians(-38)
    for s in(-1,1):
        p=(bb[0]+s*-1*.165*math.cos(ca),s*.078,bb[2]+s*-1*.165*math.sin(ca)); rod('crank',(bb[0],s*.062,bb[2]),p,.0115,chrome,e,.009); q=(p[0],s*.13,p[2])
        rod('pax',p,(p[0],s*.18,p[2]),.005,chrome,e); box('pedal',(.085,.075,.022),(p[0],s*.135,p[2]),blk,e,.006); 
    # занжир
    c1,r1,c2,r2=V((bb[0],0,bb[2])),.1,V((rw[0],0,rw[2])),.036
    d=(c1-c2); L=d.length; th=math.atan2(d.z,d.x); al=math.acos((r1-r2)/L); ch=[]
    for i in range(33):
        a=th+al-(2*al)*i/32; ch.append((c1.x+r1*math.cos(a),Y,c1.z+r1*math.sin(a)))
    for i in range(33):
        a=th-al-(2*math.pi-2*al)*i/32; ch.append((c2.x+r2*math.cos(a),Y,c2.z+r2*math.sin(a)))
    ptube('chain',ch,.0042,bump(mat('chn',(.35,.35,.36),.35,1),220,.8,.003),e,True)
    tube('stand',[(bb[0]-.05,.03,bb[2]-.01),(bb[0]-.1,.09,.15),(bb[0]-.14,.13,.008)],.007,chrome,e)
    return e
def gem_obj():
    """оддий скрепка: тик турган, йўғон жилоли пўлат сим"""
    e=empty('gem'); m=mat('csteel',(.86,.88,.9),.07,1); r=.03; P=[]
    def arc(cx,cz,R,a0,a1,n=24):
        for i in range(n+1):
            a=math.radians(a0+(a1-a0)*i/n); P.append((cx+R*math.cos(a),cz+R*math.sin(a)))
    P.append((.115,.34)); arc(0,.80,.115,0,180); arc(.045,.19,.16,180,360); arc(.0,1.0,.205,0,180); P.append((-.205,.36))
    # бир текис қадам
    Q=[V((x,0,z)) for x,z in P]; D_=[]
    for a,b in zip(Q,Q[1:]):
        n=max(1,int((b-a).length/.012)); D_+=[a.lerp(b,i/n) for i in range(n)]
    D_.append(Q[-1]); n=len(D_)
    for i,p in enumerate(D_): p.y=.028*(1-2*i/(n-1)); p.z=(p.z-.03+r)
    ptube('gem',[tuple(p) for p in D_],r,m,e,seg=16)
    for p in(D_[0],D_[-1]): sphere('end',r,m,p,e,seg=32)
    return e
