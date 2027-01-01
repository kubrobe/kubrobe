// what a phone has to do: perf.mjs view…  (name=land,x,z,h,dist,az,el,mood) → load time by step, script time per frame, triangles per thing
import './env.mjs'; import { makeCanvas } from './shim.mjs'; import { build } from 'esbuild'; import fs from 'node:fs';
const SITE=process.env.SITE??new URL('../../..', import.meta.url).pathname.replace(/\/$/, ''), b=`${import.meta.dirname}/.q-${process.pid}.mjs`;
await build({ entryPoints:[`${import.meta.dirname}/entry.ts`], bundle:true, format:'esm', platform:'browser', outfile:b, alias:{'@':SITE+'/src','three/addons':SITE+'/node_modules/three/examples/jsm',three:SITE+'/node_modules/three/build/three.module.js'}, logLevel:'error' });
const { World, PLACES, MOODS, ORIGIN, K } = await import(b); fs.unlinkSync(b);
const [W,H]=[412,830], { cv, gl } = makeCanvas(W*1.6|0, H*1.6|0); 
const q={fine:false,dpr:1.6,samples:2,shadow:2048,trees:0.35,step:2,bloom:5}, world=new World(cv,q); world.size(W,H);
let tris=0, calls=0, up=0; const per=new Map();
const list=process.argv.slice(2).map(a=>{const [n,r]=a.split('='),[land,x,z,h,dist,az,el,mood='day']=r.split(',');return{n,land,mood,pose:{lon:ORIGIN[land][0]+x/(K*Math.cos((ORIGIN[land][1]-z/K)*Math.PI/180)),lat:ORIGIN[land][1]-z/K,h:+h,dist:+dist,az:+az,el:+el,ox:0,oy:0,fov:34,free:true}};});
const land=list[0].land; let t=performance.now(), c0=process.cpuUsage(); await world.loadBase(land); const t1=performance.now(); await world.loadLand(land,PLACES[land]); const t2=performance.now(), c=process.cpuUsage(c0);
console.log(`LOAD ${land} base ${(t1-t).toFixed(0)} land ${(t2-t1).toFixed(0)} ms, cpu ${(c.user/1000).toFixed(0)}`);
for (const s of list) { const go=(az,time)=>{ world.light.mix(MOODS[s.mood],MOODS[s.mood],0); world.shoot({...s.pose,az:s.pose.az+az},s.land,time,{az:0,el:0},0,s.mood); };
  go(0,1); go(0.1,1.1); const info=[world.info.calls,world.info.triangles];
  const time=(n=4)=>{ const T=[]; for(let i=0;i<n;i++){ const a=performance.now(); go(i*0.3,3+i*0.033); gl.finish(); const b=new Uint8Array(4); gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,b); T.push(performance.now()-a);} T.sort((a,b)=>a-b); return T[1]; };
  const sc=world.stage(s.land), full=time(5), kinds={}; sc.traverse(o=>{ if(!o.isMesh||!o.visible) return; const k=o.material.customProgramCacheKey?.()??''; const n=k.startsWith('ground')?'ground':k==='city'||k.startsWith('wall')?'walls':k==='leafy'?'trees near':k==='car'?'cars':/road/.test(k)?'roads':o.userData.soft?'soft':'rest'; (kinds[n]??=[]).push(o); });
  console.log(`VIEW ${s.n} calls ${info[0]} tris ${(info[1]/1e6).toFixed(2)}M frame ${full.toFixed(0)} ms`);
  const base=full; if (process.env.PARTS) { for (const [n,l] of Object.entries(kinds)) { const vis=l.filter(o=>o.visible); vis.forEach(o=>o.layers.disable(0)); go(0,9); const t=time(3); const tr=world.info.triangles; vis.forEach(o=>o.layers.enable(0)); console.log(`   without ${n} (${vis.length}) -${(base-t).toFixed(0)} ms, -${((info[1]-tr)/1000).toFixed(0)}k tris`); } }
}
console.log('PROGRAMS', world.renderer.info.programs.length); if (process.env.KEYS) for (const p of world.renderer.info.programs) console.log('  ',p.name,p.usedTimes,p.cacheKey.replace(/\n/g,' ').slice(0,200));
process.exit(0);
