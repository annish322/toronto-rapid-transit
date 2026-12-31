// Residents and households by small census area, tied to the walking network, so any walk can be counted.
// Statistics Canada, Census of Population 2021: counts from its census profile web service, outlines of dissemination areas
// (400 to 700 people each) from its digital boundary files. Statistics Canada Open Licence.
// Writes data/blocks.bin (gzipped). Run: node tools/blocks.mjs [folder that keeps the downloads]
// Format: u32 areas, u32 corners, then u16 per area for each of KEYS, then u16 per street corner: its area + 1, or 0.
import fs from "fs";import os from "os";import path from "path";import zlib from "zlib";import {fileURLToPath} from "url";
import * as W from "../assets/walk.js";import {KEYS} from "../assets/blocks.js";
const R=path.dirname(path.dirname(fileURLToPath(import.meta.url))),T=process.argv[2]||path.join(os.tmpdir(),"trt-blocks");fs.mkdirSync(T,{recursive:true});
const CODE={pop:1,hh:5,kids:9,old:24,one:51,ten:1400,rent:1402,dw:41,tall:47}; // census profile characteristic numbers
const keep=async(f,go)=>{const p=path.join(T,f);if(fs.existsSync(p))return JSON.parse(fs.readFileSync(p,"utf8"));const v=await go();fs.writeFileSync(p,JSON.stringify(v));return v};
const get=async(u,o,k=4)=>{for(;;){try{const r=await fetch(u,{...o,signal:AbortSignal.timeout(60000)});if(r.ok)return r;throw Error(r.status+" "+(await r.text()).slice(0,120))}catch(e){if(!--k)throw e;await new Promise(r=>setTimeout(r,2500))}}};
const pool=async(l,n,f)=>{const out=Array(l.length);let i=0;await Promise.all(Array.from({length:n},async()=>{while(i<l.length){const k=i++;out[k]=await f(l[k],k)}}));return out};
const G="https://geo.statcan.gc.ca/geo_wa/rest/services/2021/Digital_boundary_files/MapServer/12/query?";
const shapes=await keep("shapes.json",async()=>{const q=o=>G+new URLSearchParams({where:"DAUID LIKE '3520%'",f:"json",...o}),ids=(await(await get(q({returnIdsOnly:"true"}))).json()).objectIds,ch=[];for(let i=0;i<ids.length;i+=200)ch.push(ids.slice(i,i+200));
 return(await pool(ch,4,async c=>(await(await get(G,{method:"POST",headers:{"content-type":"application/x-www-form-urlencoded"},body:new URLSearchParams({f:"json",objectIds:c.join(),outFields:"DAUID,DGUID",outSR:"4326",geometryPrecision:"6",maxAllowableOffset:"0.00003"})})).json()).features.map(x=>[x.attributes.DAUID,x.attributes.DGUID,x.geometry.rings]))).flat()});
const counts=await keep("counts.json",async()=>{const ch=[];for(let i=0;i<shapes.length;i+=60)ch.push(shapes.slice(i,i+60).map(s=>s[1]));const o={};
 await pool(ch,4,async c=>{const t=await(await get(`https://api.statcan.gc.ca/census-recensement/profile/sdmx/rest/data/STC_CP,DF_DA/A5.${c.join("+")}.1.${Object.values(CODE).join("+")}.1`,{headers:{Accept:"application/vnd.sdmx.data+csv;version=1.0.0","Accept-Language":"en"}})).text();
  const L=t.trim().split(/\r?\n/),h=L[0].split(","),a=h.indexOf("REF_AREA"),b=h.indexOf("CHARACTERISTIC"),v=h.indexOf("OBS_VALUE");if(a<0||b<0||v<0)throw Error("unexpected columns "+L[0]);
  for(const l of L.slice(1)){const r=l.split(",");if(r[v]!=="")(o[r[a]]||(o[r[a]]={}))[r[b]]=+r[v]}});return o});
const raw=zlib.gunzipSync(fs.readFileSync(path.join(R,"data/streets.bin"))),N=W.parse(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length));
const A=shapes.map(([id,g,rings])=>({id,v:counts[g]||{},rings:rings.map(r=>r.map(p=>W.grid(p[0],p[1])))})),cell=new Map(),S=500;
A.forEach((a,i)=>{const p=a.rings.flat(),xs=p.map(q=>q[0]),ys=p.map(q=>q[1]);a.b=[Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)];a.m=[(a.b[0]+a.b[2])/2,(a.b[1]+a.b[3])/2];for(let x=a.b[0]/S|0;x<=(a.b[2]/S|0);x++)for(let y=a.b[1]/S|0;y<=(a.b[3]/S|0);y++){const k=x*1000+y;cell.has(k)?cell.get(k).push(i):cell.set(k,[i])}});
const inA=(x,y,a)=>{let r=false;for(const g of a.rings)for(let i=0,j=g.length-1;i<g.length;j=i++)if((g[i][1]>y)!==(g[j][1]>y)&&x<(g[j][0]-g[i][0])*(y-g[i][1])/(g[j][1]-g[i][1])+g[i][0])r=!r;return r};
const at=new Uint16Array(N.n),n=new Uint32Array(A.length);
// corners lie on the lines between areas, so each is given to the area with the fewest corners so far of those it touches
for(let v=0;v<N.n;v++){const x=N.x[v],y=N.y[v],t=new Set();for(const[dx,dy]of[[0,0],[9,0],[-9,0],[0,9],[0,-9]])for(const i of cell.get(((x+dx)/S|0)*1000+((y+dy)/S|0))||[])if(inA(x+dx,y+dy,A[i]))t.add(i);if(!t.size)continue;const b=[...t].sort((p,q)=>n[p]-n[q])[0];at[v]=b+1;n[b]++}
// an area with no corner of its own takes the nearest one
const none=A.map((a,i)=>i).filter(i=>!n[i]&&A[i].v[1]);let far=0;for(const i of none){let b=-1,d=1e18;for(let v=0;v<N.n;v++){if(at[v]&&n[at[v]-1]<2)continue;const q=(N.x[v]-A[i].m[0])**2+(N.y[v]-A[i].m[1])**2;if(q<d){d=q;b=v}}if(at[b])n[at[b]-1]--;at[b]=i+1;n[i]++;far=Math.max(far,Math.sqrt(d))}
const buf=Buffer.alloc(8+A.length*KEYS.length*2+N.n*2);buf.writeUInt32LE(A.length,0);buf.writeUInt32LE(N.n,4);let o=8;for(const k of KEYS)for(const a of A){buf.writeUInt16LE(Math.min(65535,Math.round(a.v[CODE[k]]||0)),o);o+=2}for(const v of at){buf.writeUInt16LE(v,o);o+=2}
fs.writeFileSync(path.join(R,"data/blocks.bin"),zlib.gzipSync(buf,{level:9}));
const sum=k=>A.reduce((s,a)=>s+(a.v[CODE[k]]||0),0);console.log(A.length,"areas,",none.length,"without a corner (furthest moved",Math.round(far),"units),",A.filter(a=>!a.v[1]).length,"with no count, corners outside:",at.filter(v=>!v).length,"of",N.n);console.log(Object.fromEntries(KEYS.map(k=>[k,sum(k)])),(fs.statSync(path.join(R,"data/blocks.bin")).size/1024).toFixed(0)+" KB");
