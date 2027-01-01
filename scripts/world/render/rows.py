# rows.py OUT.jpg HEIGHT folder…  : the pictures of each folder in one row
import glob,sys
from PIL import Image
h=int(sys.argv[2]); r=[]
for d in sys.argv[3:]:
    x=[Image.open(f).convert('RGB') for f in sorted(glob.glob(d+'/*.png')+glob.glob(d+'/*.jpg'))]
    if x: r.append([i.resize((round(i.width*h/i.height),h)) for i in x])
m=Image.new('RGB',(max(sum(i.width+3 for i in x) for x in r),h*len(r)))
for y,x in enumerate(r):
    a=0
    for i in x: m.paste(i,(a,y*h)); a+=i.width+3
m.save(sys.argv[1],quality=86); print(m.size)
