import requests,cv2,numpy as np,sys,os
from concurrent.futures import ThreadPoolExecutor
B="https://huggingface.co/datasets/hanshuo123i/polyhaven-textures-1k/resolve/main/"
def get(n,k="diff"):
    f=f"tex/{n}_{k}.jpg"
    if not os.path.exists(f):
        r=requests.get(f"{B}{n}/{n}_{k}_1k.jpg",timeout=60)
        if r.status_code!=200: return None
        open(f,"wb").write(r.content)
    return cv2.imread(f)
if __name__=="__main__":
    N=sys.argv[2].split(",")
    ims=list(ThreadPoolExecutor(8).map(get,N)); t=[]
    for n,i in zip(N,ims):
        i=np.zeros((240,240,3),"uint8") if i is None else cv2.resize(i,(240,240),interpolation=3)
        cv2.putText(i,n[:26],(4,232),0,.45,(255,255,255),1); t.append(i)
    while len(t)%8:t.append(np.zeros((240,240,3),"uint8"))
    cv2.imwrite(sys.argv[1],np.vstack([np.hstack(t[k:k+8]) for k in range(0,len(t),8)]))
