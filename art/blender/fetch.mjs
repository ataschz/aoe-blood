import {mkdirSync,writeFileSync,existsSync} from 'node:fs'; import {dirname} from 'node:path';
const H={headers:{'User-Agent':'asset-fetch'}};
const tex=process.argv[2].split(',').filter(Boolean), mod=(process.argv[3]||'').split(',').filter(Boolean);
const get=async(u,f)=>{if(existsSync(f))return;const r=await fetch(u,H);if(!r.ok)throw Error(u+r.status);mkdirSync(dirname(f),{recursive:true});writeFileSync(f,Buffer.from(await r.arrayBuffer()))};
const jobs=[...tex.map(n=>async()=>{const j=await(await fetch('https://api.polyhaven.com/files/'+n,H)).json();
 for(const k of ['Diffuse','nor_gl','Rough','Displacement']){const f=j[k]?.['1k']?.jpg; if(f)await get(f.url,`ph/tex/${n}/${k}.jpg`)} return 'T '+n}),
 ...mod.map(n=>async()=>{const j=await(await fetch('https://api.polyhaven.com/files/'+n,H)).json(); const b=j.blend['1k'].blend; await get(b.url,`ph/mod/${n}/${n}.blend`); for(const [p,i] of Object.entries(b.include))await get(i.url,`ph/mod/${n}/${p}`); return 'M '+n+' '+(b.size/1e6).toFixed(1)+'MB'})];
await Promise.all(Array.from({length:8},async()=>{while(jobs.length){const j=jobs.shift();try{console.log(await j())}catch(e){console.log('ERR',e.message)}}}));
