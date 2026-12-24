# Сарлавҳа ҳарфларининг контури: шрифтдан (Onest, вазн 800) → JSON (1 em = 1 бирлик)
import json,sys,os,glob
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from fontTools.pens.recordingPen import RecordingPen
import uharfbuzz as hb, pathops, io
W=int(os.environ.get('WGHT','750')); TR=float(os.environ.get('TRACK','.008')); F=sys.argv[1]; CJK=sys.argv[2]
LINES={'uz':['Буюмни буюмга','алмаштиринг'],'oz':['Buyumni buyumga','almashtiring'],'ru':['Меняйте','вещь на вещь'],'en':['Swap item','for item'],'zh':['以物换物']}
fonts={}
def font(sub):
    if sub not in fonts:
        f=TTFont(f'{F}/onest-{sub}-wght-normal.woff2'); f=instancer.instantiateVariableFont(f,{'wght':W}); f.flavor=None; b=io.BytesIO(); f.save(b); fonts[sub]=(f,b.getvalue())
    return fonts[sub]
def cjk(ch):
    for p in glob.glob(f'{CJK}/noto-sans-sc-*-700-normal.woff2'):
        f=TTFont(p)
        if ord(ch) in f.getBestCmap(): f.flavor=None; b=io.BytesIO(); f.save(b); return f,b.getvalue()
    raise SystemExit('йўқ: '+ch)
out={}
for lang,ls in LINES.items():
    for i,line in enumerate(ls):
        x=0; C=[]
        runs=[(cjk(c),c) for c in line] if lang=='zh' else [(font('cyrillic' if lang in('uz','ru') else 'latin'),line)]
        for (f,data),txt in runs:
            if lang in('uz','ru'): assert all(ord(c) in f.getBestCmap() or c==' ' for c in txt)
            up=f['head'].unitsPerEm; hf=hb.Font(hb.Face(data)); buf=hb.Buffer(); buf.add_str(txt); buf.guess_segment_properties(); hb.shape(hf,buf); gs=f.getGlyphSet(); go=f.getGlyphOrder(); tr=0 if lang=='zh' else TR
            sp=.25
            for info,pos,ch in zip(buf.glyph_infos,buf.glyph_positions,txt):
                if ch==' ' and info.codepoint==0: # бўшлиқ лотин файлида
                    lf=font('latin')[0]; x+=lf['hmtx'][lf.getBestCmap()[32]][0]/up+tr; continue
                p=pathops.Path(); gs[go[info.codepoint]].draw(p.getPen(glyphSet=gs)); p.simplify(fix_winding=True,keep_starting_points=False)
                r=RecordingPen(); p.draw(r); cur=None; pts=[]
                s=lambda q:((q[0]+pos.x_offset)/up+x,(q[1]+pos.y_offset)/up)
                for op,a in r.value:
                    if op=='moveTo': cur=s(a[0]); seg=[]; start=cur
                    elif op=='lineTo': q=s(a[0]); seg.append([cur,cur,q,q,1]) if q!=cur else None; cur=q
                    elif op=='qCurveTo':
                        off=[s(q) for q in a[:-1]]; end=s(a[-1]); ons=[((off[k][0]+off[k+1][0])/2,(off[k][1]+off[k+1][1])/2) for k in range(len(off)-1)]+[end]
                        for o,e in zip(off,ons):
                            c1=tuple(cur[k]+2/3*(o[k]-cur[k]) for k in(0,1)); c2=tuple(e[k]+2/3*(o[k]-e[k]) for k in(0,1)); seg.append([cur,c1,c2,e,0]); cur=e
                    elif op=='curveTo': c1,c2,e=map(s,a); seg.append([cur,c1,c2,e,0]); cur=e
                    elif op in('closePath','endPath'):
                        if abs(cur[0]-start[0])+abs(cur[1]-start[1])>1e-6: seg.append([cur,cur,start,start,1])
                        if seg: C.append(seg)
                x+=pos.x_advance/up+tr
        out[f'{lang}{i+1}']={'text':line,'w':x-(0 if lang=='zh' else TR),'c':C}; print(lang,i+1,line,round(x,3),len(C))
json.dump(out,open('/home/user/lab/lt/glyphs.json','w'))
