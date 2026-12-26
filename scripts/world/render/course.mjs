// Lays the drone races: xvfb-run -a node course.mjs uz|kr, with the rings laid by hand in courses.json   → prints rings that clear whatever is built, and how free the way between them is
import './env.mjs'; import { makeCanvas } from './shim.mjs'; import { build } from 'esbuild'; import fs from 'node:fs';
const HERE=import.meta.dirname, SITE=HERE+'/../../..', b=`${HERE}/.c-${process.pid}.mjs`;
await build({ stdin:{contents:"export { World } from '@/world/world'; export { PLACES } from '@/world/places'; export { Cover } from '@/scripts/walk'; export * as THREE from 'three'; export { MOODS } from '@/world/moods';",resolveDir:SITE+'/src',loader:'ts'}, bundle:true, format:'esm', platform:'browser', outfile:b, alias:{'@':SITE+'/src','three/addons':SITE+'/node_modules/three/examples/jsm',three:SITE+'/node_modules/three/build/three.module.js'}, logLevel:'error' });
const { World, PLACES, Cover } = await import(b); fs.unlinkSync(b);
const { cv } = makeCanvas(320, 200), world = new World(cv, { fine:true, dpr:1, samples:0, shadow:512, trees:0.3, step:1, bloom:4 }); world.size(320,200);
const land = process.argv[2]; await world.loadBase(land); await world.loadLand(land, PLACES[land]);
const C = JSON.parse(fs.readFileSync(HERE+'/courses.json'))[land];
for (const [id, c] of Object.entries(C)) {
  const [cx, cz] = c.at, far = Math.max(...c.w.flatMap(([x,z])=>[Math.abs(x),Math.abs(z)]))+90, m = new Cover(world, land, cx, cz, far, 1024), g=(x,z)=>world.heightAt(land,cx+x,cz+z), top=(x,z)=>m.top(cx+x,cz+z), R=c.r;
  const p = c.w.map(([x,z,h])=>({x,z,y:g(x,z)+Math.max(h,R+1.4)})), n=p.length;
  const dir=(i)=>{const a=p[Math.max(0,i-1)],b=p[Math.min(n-1,i+1)],l=Math.hypot(b.x-a.x,b.z-a.z);return[(b.x-a.x)/l,(b.z-a.z)/l];};
  for (let i=0;i<n;i++){ const [dx,dz]=dir(i); let t=-1e9; for(let k=-1;k<=1;k+=0.1) for (const o of [-3,0,3]) { const x=p[i].x-dz*k*R+dx*o, z=p[i].z+dx*k*R+dz*o; t=Math.max(t, top(x,z)+Math.sqrt(Math.max(0,1-k*k))*R+1.2); } p[i].y=Math.max(p[i].y,t); }
  const lane=(a,b)=>{ let w=-1e9; const l=Math.hypot(b.x-a.x,b.z-a.z); for(let s=0;s<=l;s+=1.5){const u=s/l; const x=a.x+(b.x-a.x)*u,z=a.z+(b.z-a.z)*u,y=a.y+(b.y-a.y)*u; w=Math.max(w, top(x,z)+1.5-y);} return w; };
  // where a wall stands between two rings, both come up a little: hard, but never blind
  for (let r=0;r<40;r++) for (let i=0;i<n-1;i++){ const w=lane(p[i],p[i+1]); if (w>c.slack) { p[i].y+=(w-c.slack)*0.5; p[i+1].y+=(w-c.slack)*0.5; } }
  let len=0; for(let i=1;i<n;i++) len+=Math.hypot(p[i].x-p[i-1].x,p[i].z-p[i-1].z,p[i].y-p[i-1].y);
  console.log('OUT', JSON.stringify({ id, at:c.at, r:R, speed:c.v, len:Math.round(len), rings:p.map(q=>[Math.round(q.x),Math.round(q.z),+(q.y-g(q.x,q.z)).toFixed(1)]), over:p.slice(1).map((q,i)=>+lane(p[i],q).toFixed(0)) }));
}
process.exit(0);
