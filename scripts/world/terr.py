"""Terrain heights (terrarium tiles) resampled to a lon/lat box."""
import sys, json, io, math, numpy as np, requests
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
s=requests.Session()
def grid(box,W,H,z):
    n=2**z; X=lambda lo:(lo+180)/360*n; Y=lambda la:(1-math.asinh(math.tan(math.radians(la)))/math.pi)/2*n
    x0,x1=int(X(box[0])),int(X(box[2])); y0,y1=int(Y(box[3])),int(Y(box[1]))
    def g(t):
        r=s.get(f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{t[0]}/{t[1]}.png",timeout=30); r.raise_for_status()
        a=np.asarray(Image.open(io.BytesIO(r.content)).convert('RGB')).astype(float); return t,a[...,0]*256+a[...,1]+a[...,2]/256-32768
    M=np.zeros(((y1-y0+1)*256,(x1-x0+1)*256))
    with ThreadPoolExecutor(16) as ex:
        for t,a in ex.map(g,[(x,y) for x in range(x0,x1+1) for y in range(y0,y1+1)]): M[(t[1]-y0)*256:(t[1]-y0+1)*256,(t[0]-x0)*256:(t[0]-x0+1)*256]=a
    la=np.linspace(box[3],box[1],H); lo=np.linspace(box[0],box[2],W)
    px=np.clip((np.array([X(v) for v in lo])-x0)*256-.5,0,M.shape[1]-1.001); py=np.clip((np.array([Y(v) for v in la])-y0)*256-.5,0,M.shape[0]-1.001)
    ix,iy=px.astype(int),py.astype(int); fx,fy=px-ix,(py-iy)[:,None]
    return (M[iy][:,ix]*(1-fx)+M[iy][:,ix+1]*fx)*(1-fy)+(M[iy+1][:,ix]*(1-fx)+M[iy+1][:,ix+1]*fx)*fy
for n,box,W,H,z in [('uz_region',[67.5,39.4,71.3,42.6],512,512,8),('kr_region',[125.9,36.2,128.7,38.6],512,512,8),('uz_strip',[68.9,40.05,69.75,41.5],512,1024,10),('bek',[69.18,40.15,69.34,40.27],384,384,12),('tas',[69.22,41.235,69.40,41.375],256,256,12),('kr_strip',[126.7,37.1,127.4,37.75],512,640,10),('suw',[126.99,37.24,127.10,37.325],384,384,13),('seo',[126.91,37.46,127.15,37.60],512,384,12)]:
    g=grid(box,W,H,z); np.save(f'img/h_{n}.npy',g.astype('float32')); print(n,g.min().round(),g.max().round(),g.mean().round())
