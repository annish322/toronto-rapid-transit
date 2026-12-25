// How far transit takes you from the middle of each neighbourhood, today and with each line being built.
// Writes tools/access.json. Run after tools/timetable.mjs: node tools/access.mjs
// {neighbourhood: {ll, to: [minutes to each of the 5 centres], p: [residents within 30 and 45 min], f: the same with all four lines, by: {project: residents within 45 min with only that line}}}
import fs from "fs";import path from "path";import zlib from "zlib";import {fileURLToPath} from "url";import {Worker,isMainThread,parentPort,workerData} from "worker_threads";
import * as W from "../assets/walk.js";import {network,times,field,corners,people,ASSUME} from "../assets/reach.js";
const R=path.dirname(path.dirname(fileURLToPath(import.meta.url))),rd=f=>JSON.parse(fs.readFileSync(path.join(R,f),"utf8"));
const CENTRES=[["Downtown",[-79.3815,43.6487]],["North York Centre",[-79.4125,43.7665]],["Yonge-Eglinton",[-79.3985,43.7066]],["Scarborough Centre",[-79.2578,43.7745]],["Etobicoke Centre",[-79.533,43.6435]]];
if(isMainThread){const H=rd("data/places.json").HB,out={},K=4,t0=Date.now();
 await Promise.all(Array.from({length:K},(_,k)=>new Promise((ok,no)=>{const w=new Worker(new URL(import.meta.url),{workerData:[k,K]});w.on("message",m=>Object.assign(out,m));w.on("error",no);w.on("exit",ok)})));
 const o={_centres:CENTRES.map(c=>c[0])};for(const h of H)o[h[0]]=out[h[0]];if(Object.values(o).some(x=>!x))throw Error("missing neighbourhood");
 fs.writeFileSync(path.join(R,"tools/access.json"),JSON.stringify(o).replace(/\},"/g,'},\n"'));console.log(H.length,"neighbourhoods in",Math.round((Date.now()-t0)/1000),"s");
}else{const[k,K]=workerData,raw=zlib.gunzipSync(fs.readFileSync(path.join(R,"data/streets.bin"))),S=W.parse(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length)),H=rd("data/places.json").HB,C=corners(W,S,H),net=rd("data/net.json"),PR=rd("data/infra.json").projects.filter(p=>ASSUME[p.slug]);
 const src=fs.readFileSync(path.join(R,"index.html"),"utf8"),pops=Object.fromEntries(src.match(/HOODS=`([^`]*)`/)[1].split(";").map(r=>{const a=r.split("|");return[W.slug(a[0]),+a[1]]})),pop=H.map(h=>{const p=pops[W.slug(h[0])];if(!p)throw Error("no residents for "+h[0]);return p});
 const base=network(net),all=network(net,PR),one=PR.map(p=>network(net,[p])),CS=CENTRES.map(c=>W.snap(S,...W.grid(...c[1]),400));
 const run=(N,ll)=>{const d=field(W,S,N,times(N,{ll,w:0,modes:"SCBG"}),ll);return[people(d,C,pop,[30,45]).map(x=>Math.round(x/1000)*1000),d]},out={};
 // start from the corner closest to the average corner, so parks and rail yards don't skew it
 H.forEach((h,i)=>{if(i%K!==k)return;let x=0,y=0,n=0;for(let v=0;v<S.n;v++)if(C.at[v]===i){x+=S.x[v];y+=S.y[v];n++}x/=n;y/=n;let b=0,bd=1e9;for(let v=0;v<S.n;v++)if(C.at[v]===i){const q=(S.x[v]-x)**2+(S.y[v]-y)**2;if(q<bd){bd=q;b=v}}
  const ll=W.lonlat(S.x[b],S.y[b]),[p,d]=run(base,ll),[f]=run(all,ll),by={};
  if(f[1]-p[1]>=5000)PR.forEach((q,j)=>{const[z]=run(one[j],ll);if(z[1]-p[1]>=5000)by[q.slug]=z[1]});
  out[h[0]]={ll:ll.map(v=>+v.toFixed(5)),to:CS.map(s=>{const m=W.to(S,d,s);return m<Infinity?Math.round(m/80):null}),p,f,by}});
 parentPort.postMessage(out)}
