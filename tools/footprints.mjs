// Station footprints for the 3D map: real station buildings, platforms and entrances from OpenStreetMap, one record per
// station, keyed by the station's page address (its stable id on this site). Nothing is drawn by hand: a station with no mapped shape gets an empty record,
// and the gaps are listed at the end. Run: node tools/footprints.mjs [saved Overpass reply]. Writes data/footprints.json.
import fs from "fs";
import {slug} from "../assets/walk.js";
const QUERY=`[out:json][timeout:80][bbox:43.57,-79.66,43.87,-79.1];(nwr["building"="train_station"];nwr["railway"="station"];nwr["public_transport"="station"];nwr["building"="subway_entrance"];node["railway"="subway_entrance"];way["railway"="subway_entrance"];nwr["railway"="platform"];);out body geom;`;
const J=f=>JSON.parse(fs.readFileSync(f,"utf8")),src=process.argv[2]?J(process.argv[2]):await(await fetch("https://overpass-api.de/api/interpreter",{method:"POST",headers:{"User-Agent":"toronto-map-build/1.0"},body:new URLSearchParams({data:QUERY})})).json();
const ST=J("data/explore.json").st,FORM=J("tools/site-facts.json").FORM,K=Math.cos(43.7*Math.PI/180)*111320,R=111132,far=(a,b)=>Math.hypot((a[0]-b[0])*K,(a[1]-b[1])*R);
const list=Object.entries(ST).filter(([,s])=>!s.out||s.l.length).map(([n,s])=>({n,ttc:s.l.length>0,ll:s.ll,lines:s.l,s:[],p:[],u:[],e:[]}));
const P=g=>g.map(p=>[p.lon,p.lat]),same=(a,b)=>a[0]===b[0]&&a[1]===b[1];
// a mapped area can be one closed way or several ways that join end to end
function rings(e){if(e.type==="way")return[P(e.geometry)];const w=(e.members||[]).filter(m=>m.type==="way"&&m.role!=="inner"&&m.geometry).map(m=>P(m.geometry)),out=[];
 while(w.length){let r=w.shift(),go=true;while(!same(r[0],r.at(-1))&&go){go=false;for(let i=0;i<w.length;i++){const q=w[i],t=same(r.at(-1),q[0])?q:same(r.at(-1),q.at(-1))?[...q].reverse():null;if(t){r=[...r,...t.slice(1)];w.splice(i,1);go=true;break}}}out.push(r)}return out}
const closed=r=>r.length>3&&same(r[0],r.at(-1)),mid=r=>{const x=r.map(p=>p[0]),y=r.map(p=>p[1]);return[(Math.min(...x)+Math.max(...x))/2,(Math.min(...y)+Math.max(...y))/2]};
const area=r=>Math.abs(r.reduce((s,p,i)=>{const q=r[(i+1)%r.length];return s+((p[0]-r[0][0])*(q[1]-r[0][1])-(q[0]-r[0][0])*(p[1]-r[0][1]))*K*R},0)/2);
const edge=(r,c)=>Math.min(...r.map(p=>far(p,c)),far(mid(r),c)); // metres from a station's centre to the nearest part of a shape
const nearest=(c,f,max)=>{let b=null,d=max;for(const s of list)if(f(s)){const m=typeof c[0]==="number"?far(c,s.ll):edge(c,s.ll);if(m<d){d=m;b=s}}return b};
const key=s=>s.toLowerCase().normalize("NFD").replace(/[^a-z]/g,""),named=t=>t.name&&list.filter(s=>s.ttc&&key(s.n)&&key(t.name).startsWith(key(s.n))).sort((a,b)=>b.n.length-a.n.length)[0];
const form=s=>Object.entries(FORM).filter(([k])=>k.split("|")[1]===s.n).map(([,v])=>v).join("; ");
const seen=new Set();
for(const e of src.elements){const t=e.tags||{},go=/GO Transit|Metrolinx/.test([t.operator,t.network].join())&&!/TTC|Toronto Transit/.test([t.operator,t.network].join())||/\bGO\b/.test(t.name||""),id=e.type[0]+e.id;if(seen.has(id))continue;seen.add(id);
 if(e.type==="node"){if(t.railway!=="subway_entrance")continue;const s=nearest([e.lon,e.lat],s=>s.ttc,320);if(s)s.e.push([e.lon,e.lat,(t.name||t.description||"").slice(0,60),t.wheelchair==="yes"?1:0]);continue}
 if(!(e.geometry||e.members))continue;const rs=rings(e);
 if(t.railway==="platform"){if(t.tram==="yes"||t.bus==="yes"&&t.subway!=="yes")continue;const train=t.train==="yes"||go,under=t.location==="underground"||t.tunnel==="yes"||+t.layer<0||+t.level<0;
  for(const r of rs){let s=train?nearest(r,s=>!s.ttc,420):nearest(r,s=>s.ttc,200);if(!s)continue;if(!train&&!(t.subway==="yes"||t.light_rail==="yes"||named(t)===s||s.lines.some(l=>+l>4)))continue;if(closed(r)&&area(r)<30)continue;s[under&&!/open air|trench/i.test(form(s))?"u":"p"].push({r,id})}continue}
 if(t.building==="no"||!/^(train_station|subway_entrance|transportation|yes|roof)$/.test(t.building||""))continue;
 for(const r of rs)if(closed(r)&&area(r)>25){const both=/^Union Station$/.test(t.name||""),T=nearest(r,s=>s.ttc,go&&!both?0:230),near=nearest(r,s=>!s.ttc,300),by=!go&&named(t),s=by&&edge(r,by.ll)<420?by:T;if(s)s.s.push({r,id,n:t.name||""});if(near&&(go||!s||/^Union/.test(t.name||"")))near.s.push({r,id,n:t.name||""})}}
// 0.1 m steps from the station's own point keep the file small
const pack=(r,c)=>r.flatMap(p=>[Math.round((p[0]-c[0])*1e6),Math.round((p[1]-c[1])*1e6)]);
const out={},gaps=[],count={s:0,p:0,e:0,u:0};
for(const s of list){const seenE=[],e=s.e.filter(p=>!seenE.some(q=>far(p,q)<6)&&seenE.push(p)),forms=Object.entries(FORM).filter(([k])=>k.split("|")[1]===s.n).map(([,v])=>v);
 out[slug(s.n)]={n:s.n,c:s.ll,f:[...new Set(forms)],s:s.s.sort((a,b)=>area(b.r)-area(a.r)).map(x=>({r:pack(x.r,s.ll),o:x.id})),p:s.p.map(x=>({r:pack(x.r,s.ll),o:x.id})),u:s.u.map(x=>({r:pack(x.r,s.ll),o:x.id})),e:e.map(p=>[...pack([p],s.ll),p[2],p[3]])};
 for(const k in count)if(s[k].length)count[k]++;const have=[s.s.length&&"building",s.p.length&&"platform",e.length&&"entrance"].filter(Boolean);if(!have.length)gaps.push(s.n);if(process.env.LIST)console.log(s.n.padEnd(26),forms.join("; ").padEnd(46),"buildings",s.s.length,"platforms",s.p.length,"below",s.u.length,"entrances",e.length)}
fs.writeFileSync("data/footprints.json",JSON.stringify({asof:(src.osm3s?.timestamp_osm_base||"").slice(0,10),source:"OpenStreetMap contributors, ODbL 1.0",gaps,st:out}));
console.log(`${list.length} stations, ${list.filter(s=>s.ttc).length} TTC. With a station building ${count.s}, surface platforms ${count.p}, entrances ${count.e}, platforms below ground ${count.u}. Nothing above ground mapped: ${gaps.join(", ")||"none"}. ${(fs.statSync("data/footprints.json").size/1024).toFixed(0)} KB`);
