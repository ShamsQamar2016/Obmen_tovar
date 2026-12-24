# $1=папка $2=ном $3=W $4=H $5=кадр $6=ҳисса(неча марта) $7=кадр/сония
python3 - "$@" <<'P'
import cv2,numpy as np,os,sys,shutil
d,name,W,H,N,K=sys.argv[1],sys.argv[2],*map(int,sys.argv[3:7]); O=f'out/f_{name}'; shutil.rmtree(O,ignore_errors=True); os.makedirs(O)
dis=cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM); yy,xx=np.mgrid[0:H,0:W].astype(np.float32)
c=[np.array(v,np.float32) for v in ((0xda,0xb7,0x7d),(0xe6,0xd8,0xbc),(0xf7,0xf5,0xf1))] if name=='hero' else [np.array(v,np.float32) for v in ((0xe2,0xc9,0x9b),(0xe8,0xda,0xc0),(0xf0,0xec,0xe3))]
g=np.zeros((H,1,3),np.float32)
for y in range(H):
    t=y/(H-1); g[y,0]=c[0]+(c[1]-c[0])*t/.55 if t<.55 else c[1]+(c[2]-c[1])*(t-.55)/.45
bg=np.repeat(g,W,1)
def load(n):
    i=cv2.imread(f'{d}/{n%N:04d}.png',cv2.IMREAD_UNCHANGED).astype(np.float32); a=i[...,3:]; a=np.maximum(0,a-14)/241; return np.clip(i[...,:3]*a+bg*(1-a),0,255).astype(np.uint8)
def warp(im,a,b,f,r,t):
    w=lambda im,fl,k:cv2.remap(im,xx+fl[...,0]*k,yy+fl[...,1]*k,cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE).astype(np.float32)
    return np.clip(w(a,r,t)*(1-t)+w(b,f,1-t)*t,0,255).astype(np.uint8)
for n in range(N):
    a,b=load(n),load(n+1); ga,gb=[cv2.cvtColor(i,cv2.COLOR_BGR2GRAY) for i in(a,b)]; f=dis.calc(ga,gb,None); r=dis.calc(gb,ga,None)
    cv2.imwrite(f'{O}/{n*K:04d}.png',a)
    for j in range(1,K): cv2.imwrite(f'{O}/{n*K+j:04d}.png',warp(None,a,b,f,r,j/K))
P
P=../../public/film; mkdir -p $P
ffmpeg -y -loglevel error -framerate ${7:-30} -i out/f_$2/%04d.png -c:v libx264 -preset slow -crf 27 -pix_fmt yuv420p -colorspace bt709 -color_primaries bt709 -color_trc bt709 -vf "scale=out_color_matrix=bt709" -movflags +faststart -an $P/$2.mp4
ffmpeg -y -loglevel error -framerate ${7:-30} -i out/f_$2/%04d.png -c:v libvpx-vp9 -b:v 0 -crf 43 -row-mt 1 -cpu-used 2 -pix_fmt yuv420p -colorspace bt709 -color_primaries bt709 -color_trc bt709 -vf "scale=out_color_matrix=bt709" -an $P/$2.webm
node -e "require('sharp')('out/f_$2/0000.png').webp({quality:84}).toFile('../../src/art/film-$2.webp')"
ls -la $P
