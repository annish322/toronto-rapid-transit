// Places the City does not list, and land zoned for work, snapped to the walking network.
// f places to eat and drink, o shops other than supermarkets, x gyms and sports centres: OpenStreetMap contributors, ODbL.
// e employment land: Zoning By-law 569-2013, City of Toronto Open Data, categories Employment and Commercial Residential Employment.
// Writes data/venues.json: {asof, f/o/x: [[name, kind, x, y, street, position, metres to it]], e: [[area in hectares, [corners]]]}. Run after tools/blocks.mjs: node tools/venues.mjs [folder that keeps the downloads]
import fs from "fs";import os from "os";import path from "path";import zlib from "zlib";import {fileURLToPath} from "url";import * as W from "../assets/walk.js";import * as B from "../assets/blocks.js";
const R=path.dirname(path.dirname(fileURLToPath(import.meta.url))),T=process.argv[2]||path.join(os.tmpdir(),"trt-venues");fs.mkdirSync(T,{recursive:true});
const keep=async(f,go)=>{const p=path.join(T,f);if(fs.existsSync(p))return JSON.parse(fs.readFileSync(p,"utf8"));const v=await go();fs.writeFileSync(p,JSON.stringify(v));return v};
const json=async(u,o,k=3)=>{for(;;){try{const r=await fetch(u,{...o,signal:AbortSignal.timeout(120000)});if(!r.ok)throw Error(r.status);return await r.json()}catch(e){if(!--k)throw e;await new Promise(r=>setTimeout(r,8000))}}};
const Q=`[out:json][timeout:100];area(3600324211)->.t;(nwr["amenity"~"^(restaurant|cafe|fast_food|bar|pub|food_court|ice_cream)$"](area.t);nwr["shop"](area.t);nwr["leisure"~"^(fitness_centre|sports_centre)$"](area.t););out tags center qt;`;
const Z="https://ckan0.cf.opendata.inter.prod-toronto.ca/api/3/action/datastore_search?",F="GEN_ZONE";
const [osm,zone]=await Promise.all([keep("venues.json",()=>json("https://overpass-api.de/api/interpreter",{method:"POST",headers:{"user-agent":"map-data-builder/1.0"},body:new URLSearchParams({data:Q})})),
 keep("zone.json",async()=>{const out=[];for(const k of [4,6])for(let o=0;;o+=300){const r=(await json(Z+new URLSearchParams({resource_id:"76a2620f-a6b4-495d-8e41-c0ede1f8a928",filters:JSON.stringify({[F]:k}),limit:300,offset:o}))).result.records;out.push(...r.map(x=>{const g=JSON.parse(x.geometry);return g.type==="Polygon"?g.coordinates:g.coordinates.flat()}));if(r.length<300)break}return out})]);
const raw=zlib.gunzipSync(fs.readFileSync(path.join(R,"data/streets.bin"))),N=W.parse(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length));
const out={asof:osm.osm3s.timestamp_osm_base.slice(0,10),f:[],o:[],x:[]},seen=new Set();let far=0,anon=0;
const nice=s=>s.replace(/_/g," ").replace(/;.*/,""),NO=/^(supermarket|vacant|no|disused|yes|storage_rental)$/;
for(const e of osm.elements){const t=e.tags||{},p=e.center||e;if(p.lat===undefined)continue;const k=/^(fitness_centre|sports_centre)$/.test(t.leisure)?"x":t.amenity&&/^(restaurant|cafe|fast_food|bar|pub|food_court|ice_cream)$/.test(t.amenity)?"f":t.shop&&!NO.test(t.shop)?"o":null;if(!k||/private|no/.test(t.access||""))continue;
 if(!t.name){anon++;continue}const g=W.grid(p.lon,p.lat),id=k+t.name+Math.round(g[0]/30)+","+Math.round(g[1]/30);if(seen.has(id))continue;seen.add(id);const s=W.snap(N,...g,250);if(!s){far++;continue}
 out[k].push([t.name.slice(0,50),nice(k==="x"?t.leisure:k==="f"?t.amenity:t.shop),Math.round(g[0]),Math.round(g[1]),s[0],s[1],Math.round(s[2])])}
for(const k of "fox")out[k].sort((a,b)=>a[2]-b[2]||a[3]-b[3]);
// an employment area counts as reached at any corner inside it or within 30 m of its edge
const cell=new Map(),C=100;for(let v=0;v<N.n;v++){const k=(N.x[v]/C|0)*10000+(N.y[v]/C|0);cell.has(k)?cell.get(k).push(v):cell.set(k,[v])}
const ins=(x,y,G)=>{let r=false;for(const g of G)for(let i=0,j=g.length-1;i<g.length;j=i++)if((g[i][1]>y)!==(g[j][1]>y)&&x<(g[j][0]-g[i][0])*(y-g[i][1])/(g[j][1]-g[i][1])+g[i][0])r=!r;return r};
out.e=zone.map(rs=>{const G=rs.map(r=>r.map(p=>W.grid(...p))),f=G.flat(),b=[0,1].map(i=>[Math.min(...f.map(p=>p[i])),Math.max(...f.map(p=>p[i]))]);const ha=Math.abs(G.reduce((s,g)=>{let a=0;for(let i=1;i<g.length;i++)a+=g[i-1][0]*g[i][1]-g[i][0]*g[i-1][1];return s+a/2},0))*W.KX*W.KY/1e4,v=[];
 for(let x=(b[0][0]-40)/C|0;x<=((b[0][1]+40)/C|0);x++)for(let y=(b[1][0]-40)/C|0;y<=((b[1][1]+40)/C|0);y++)for(const c of cell.get(x*10000+y)||[]){const X=N.x[c],Y=N.y[c];if(ins(X,Y,G)||[[37,0],[-37,0],[0,27],[0,-27]].some(([p,q])=>ins(X+p,Y+q,G)))v.push(c)}return[+ha.toFixed(1),v.sort((p,q)=>p-q)]}).filter(a=>a[0]>=.5&&a[1].length);
// how directly streets connect across the city, for comparison: the middle half of 600 corners where people live
const P=B.parse((r=>r.buffer.slice(r.byteOffset,r.byteOffset+r.length))(zlib.gunzipSync(fs.readFileSync(path.join(R,"data/blocks.bin"))))),L=[];for(let i=0,v=7;i<600;i++){v=(v+N.n/601|0)%N.n;if(!P.at[v]||P.v.pop[P.at[v]-1]<100)continue;const d=W.reach(N,[[v,0]],800);let a=0,g=0;for(let j=0;j<N.n;j++)if(Math.hypot((N.x[j]-N.x[v])*W.KX,(N.y[j]-N.y[v])*W.KY)<=800){a++;if(d[j]<=800)g++}L.push(100*g/a)}
L.sort((a,b)=>a-b);out.typ=[.25,.5,.75].map(q=>Math.round(L[L.length*q|0]));
fs.writeFileSync(path.join(R,"data/venues.json"),JSON.stringify(out));console.log(out.asof,out.f.length,"to eat,",out.o.length,"shops,",out.x.length,"gyms,",out.e.length,"employment areas,",Math.round(out.e.reduce((s,a)=>s+a[0],0)),"ha. No name:",anon,"too far from a street:",far,(fs.statSync(path.join(R,"data/venues.json")).size/1024|0)+" KB",(zlib.gzipSync(fs.readFileSync(path.join(R,"data/venues.json"))).length/1024|0)+" KB zipped");
