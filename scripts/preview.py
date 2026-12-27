# python3 scripts/preview.py NEW_FOLDER, after `npx astro build`: makes the private preview (relative paths, no contact details, unpacked data) from the site's dist
import sys,re,shutil,gzip,glob,os,json
D=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../dist/'); O=sys.argv[1].rstrip('/')+'/'
os.makedirs(O+'app'); os.makedirs(O+'img')  # give it a folder that does not exist yet
h=open(D+'index.html').read()
h=re.sub(r'<script type="application/ld\+json">.*?</script>','',h,flags=re.S)
h=re.sub(r'<link rel="canonical"[^>]*>','',h)
h=re.sub(r' srcset="[^"]*"','',h)
h=h.replace('<title>KUBROBE · Najmiddin Kurganov</title>','<title>Kubrobe site preview</title><meta name="claude:search" content="A preview of a portfolio site: five floating islands on black, each a real place, that open into 3D maps with short texts about projects. Dark, cinematic look.">',1)
h=h.replace('<meta name="color-scheme" content="dark light">','<meta name="color-scheme" content="dark">',1)
def img(m):
    f=m.group(1); n=os.path.basename(f).split('.')[0]
    if n=='ielts-test-report': return 'img/ielts.webp'
    shutil.copy(D+'_astro/'+os.path.basename(f),O+f'img/{n}.webp'); return f'img/{n}.webp'
h=re.sub(r'/_astro/([^"\s)]*\.webp)',img,h)
h=re.sub(r'mailto:[^"]*','#start',h); h=re.sub(r'tel:\+[^"]*','#start',h); h=re.sub(r'[\w.]+@(?:<wbr[^>]*>)?gmail\.com','your email',h); h=re.sub(r'\+998[\d ]{9,14}','Your phone number',h)
start=re.search(r'/_astro/(Isles\.astro[^"]*\.js)',h).group(1)
h=h.replace('/_astro/'+start,'app/start.js').replace('/_astro/','app/')
h=re.sub(r'href="/(#[^"]*)"',r'href="\1"',h); h=h.replace('href="/"','href="#start"')
h=re.sub(r'href="/((?:work|contact|certifications|about)/[^"]*)"',r'href="https://www.kubrobe.uz/\1"',h)
h=re.sub(r'"/(isles/[^"?]*)\?v=\d+"',r'"\1"',h)
h=re.sub(r'(href|src)="/(favicon|apple)',r'\1="\2',h)
keep='<script>document.documentElement.dataset.theme="dark";new MutationObserver(function(){var d=document.documentElement;if(d.dataset.theme!=="dark")d.dataset.theme="dark"}).observe(document.documentElement,{attributes:true,attributeFilter:["data-theme"]})</script>'
h=h.replace('<link rel="preload"',keep+'<link rel="preload"',1)
diag='<script type="module">{const d=document.documentElement,w=document.querySelector("[data-map-why]"),m=document.querySelector("[data-map]"),show=()=>{if(!w||!("still" in m.dataset))return;let g="no WebGL2";try{const c=document.createElement("canvas").getContext("webgl2");if(c){const e=c.getExtension("WEBGL_debug_renderer_info");g=e?c.getParameter(e.UNMASKED_RENDERER_WEBGL):"WebGL2";c.getExtension("WEBGL_lose_context")?.loseContext()}}catch{}let p=w.querySelector("[data-check]");if(!p){p=document.createElement("span");p.dataset.check="";p.style.cssText="display:block;font-size:.8125rem;opacity:.75;overflow-wrap:anywhere";w.append(p)}p.textContent=`Details for the fix: ${m.dataset.still}, ${g}, ${navigator.deviceMemory??"?"} GB, ${innerWidth} by ${innerHeight}`};show();new MutationObserver(show).observe(m,{attributes:true,attributeFilter:["data-still"]})}</script>'
h=h.replace('</body>',diag+'</body>')
open(O+'index.html','w').write(h)
for f in ['favicon.svg','favicon-32.png','apple-touch-icon.png']: shutil.copy(D+f,O+f)
for f in glob.glob(D+'_astro/*latin-wght*'): shutil.copy(f,O+'app/')
for f in glob.glob(D+'_astro/*.js'):
    n=os.path.basename(f); s=open(f).read()
    s=s.replace(start,'start.js').replace('.gz','.bin').replace('`/world/','`world/').replace('"/world/','"world/').replace("'/world/","'world/").replace('/_astro/','app/').replace('_astro/','app/')
    open(O+'app/'+('start.js' if n==start else n),'w').write(s)
for r,_,fs in os.walk(D+'world'):
    for n in fs:
        t=O+'world/'+os.path.relpath(r,D+'world')+'/'; os.makedirs(t,exist_ok=True); p=r+'/'+n
        if n.endswith('.gz'): open(t+n[:-3]+'.bin','wb').write(gzip.open(p).read())
        else: shutil.copy(p,t+n)
shutil.copytree(D+'isles',O+'isles')
print(sum(len(f) for _,_,f in os.walk(O)),'files')
