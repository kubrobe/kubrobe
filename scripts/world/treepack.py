"""Pack the tree pictures into two atlases: colour + alpha, and normal.xy + shade. 8 directions across, 2 heights per kind down."""
import cv2,numpy as np
T=256
def lin(x): return x**2.2
C=np.zeros((T*8,T*8,4),"f4"); N=np.zeros((T*8,T*8,3),"f4")
for s in range(4):
    for e in range(2):
        for i in range(8):
            c=cv2.imread(f"tr/{s}_{e}_{i}_c.png",-1).astype("f4")/255; n=cv2.imread(f"tr/{s}_{e}_{i}_n.png",-1).astype("f4")/255
            a=c[...,3:]; f=lambda x:cv2.resize(x,(T,T),interpolation=cv2.INTER_AREA)
            A=f(a)[...,None]; col=f(lin(c[...,:3])*a); nn=f(n[...,:3]*a)
            # spread colour outward so edges never show a dark rim
            for x,k in ((col,0),(nn,1)):
                acc,w=x.copy(),A[...,0].copy()
                for sg in (2,5,14,40):
                    bx,bw=cv2.GaussianBlur(x,(0,0),sg),cv2.GaussianBlur(A[...,0],(0,0),sg)
                    m=w<0.04; acc[m]=bx[m]; w[m]=bw[m]
                x[:]=acc/np.maximum(w,1e-4)[...,None]
            y0,x0=(s*2+e)*T,i*T
            C[y0:y0+T,x0:x0+T,:3]=np.clip(col,0,1)**(1/2.2); C[y0:y0+T,x0:x0+T,3]=np.clip(A[...,0]*1.25,0,1); N[y0:y0+T,x0:x0+T]=np.clip(nn,0,1)
cv2.imwrite("tr/atlas.png",(C*255).astype("u1"))
from PIL import Image
Image.fromarray(cv2.cvtColor((C*255).astype("u1"),cv2.COLOR_BGRA2RGBA)).save("out/trees.webp",quality=62,alpha_quality=70,method=6)
Image.fromarray(cv2.cvtColor((cv2.resize(N,(1024,1024),interpolation=3)*255).astype("u1"),cv2.COLOR_BGR2RGB)).save("out/trees_n.webp",quality=72,method=6)
