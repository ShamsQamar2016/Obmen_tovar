# ҳарф + юмшатилган кўкимтир соя → png (ҳарф юзи ўзгармайди)
import cv2,numpy as np,sys
K=float(sys.argv[1])
for p in sys.argv[2:]:
    i=cv2.imread(p,-1).astype(np.float32)/255; m=cv2.imread(p.replace('.png','.m.png'),-1)[...,3].astype(np.float32)/255
    a=i[...,3]; pre=i[...,:3]*a[...,None]; s=np.clip((a-m)/np.maximum(1-m,1e-3),0,1)*(m<.995); s=np.clip((s-.075)/.925,0,1)*K
    H,W=s.shape; n=int(H*.09); e=np.ones_like(s); r=np.linspace(0,1,n); e[:n]*=r[:,None]; e[-n:]*=r[::-1][:,None]; e[:,:n]*=r; e[:,-n:]*=r[::-1]; s*=e
    tint=np.array([.27,.15,.045]); A=m+(1-m)*s; P=np.minimum(pre,m[...,None])+tint*((1-m)*s)[...,None]
    o=np.dstack([P/np.maximum(A,1e-4)[...,None],A]); cv2.imwrite(p.replace('.png','.f.png'),np.clip(o*255+.5,0,255).astype(np.uint8))
