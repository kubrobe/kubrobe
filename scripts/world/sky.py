"""Cut the sky photographs down to the band the camera sees, with the brightest point in the middle."""
import cv2,numpy as np
out=[]
for n in ["kloppenheim_06","evening_road_01","table_mountain_1","wasteland_clouds","belfast_sunset","qwantani_dusk_2","kloppenheim_07"]:
    a=cv2.imread(f"sk/{n}.png")
    h,w=a.shape[:2]; s=cv2.resize(a,(1024,512),interpolation=3)
    l=cv2.GaussianBlur(s.astype("f4").sum(2),(0,0),9,borderType=cv2.BORDER_REPLICATE); l[256:]=0
    y,x=np.unravel_index(l.argmax(),l.shape); print(n,a.shape,"sun col",x/1024,"el",90-y/512*180)
    a=np.roll(a,w//2-int(x/1024*w),1)
    top,bot=int(h*(90-62)/180),int(h*(90+4)/180); b=cv2.resize(a[top:bot],(4096,int(4096*(bot-top)/w)),interpolation=3)
    cv2.imwrite(f"sk/{n}_cut.png",b); out.append(cv2.resize(b,(1500,275)))
cv2.imwrite("v/sk.jpg",np.vstack(out))
