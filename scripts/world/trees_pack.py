"""Joins the rows into trees.webp (colour, alpha) and trees_n.webp (normal.xy, shade), spreading colour past the edges."""
import cv2, numpy as np, sys
from PIL import Image
T=int(sys.argv[1]); W=T*8; d='out/tr/'; out=sys.argv[2]
C=np.zeros((W,W,4),'f4'); N=np.zeros((W,W,3),'f4')
for k in range(8):
    for m in (0,1):
        a=np.fromfile(f'{d}{k}_{m}.f32','f4').reshape(T,W,4); A=a[...,3]/16; x=a[...,:3]/16
        for c in range(8):
            s=slice(c*T,c*T+T); q,w=x[:,s].copy(),A[:,s].copy(); acc,ww=q.copy(),w.copy()
            for sg in (1.5,4,12,40):
                bx,bw=cv2.GaussianBlur(q,(0,0),sg),cv2.GaussianBlur(w,(0,0),sg); u=ww<0.03; acc[u]=bx[u]; ww[u]=bw[u]
            v=acc/np.maximum(ww,1e-4)[...,None]
            if m==0: C[k*T:k*T+T,s,:3]=np.clip(v,0,1)**(1/2.2); C[k*T:k*T+T,s,3]=np.clip(w*(1.35 if k not in(5,6) else 1.9),0,1)
            else: N[k*T:k*T+T,s]=np.clip(v,0,1)
Image.fromarray((C*255).astype('u1')).save(out+'/trees.webp',quality=56,alpha_quality=62,method=5)
Image.fromarray((cv2.resize(N,(W//2,W//2),interpolation=cv2.INTER_AREA)*255).astype('u1')).save(out+'/trees_n.webp',quality=62,method=5)
bg=np.array([.5,.55,.6]); v=C[...,:3]*C[...,3:]+bg*(1-C[...,3:]); Image.fromarray((v*255).astype('u1')).resize((1600,1600)).save('out/trees_look.jpg')
import os; print(os.path.getsize(out+'/trees.webp'),os.path.getsize(out+'/trees_n.webp'))
