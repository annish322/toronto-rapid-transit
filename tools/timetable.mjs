// Packs the TTC and GO train timetables for one weekday into data/net.json, for the travel-time map (assets/reach.js).
// Run: node tools/timetable.mjs <ttc gtfs.zip> <TTC date> <go gtfs.zip> <GO date>     dates as 20261222. Needs `tar` (in Windows, macOS and Linux).
// Three two-hour windows are kept: 8 am, noon and 9 pm. Times are in units of 10 seconds.
import fs from "fs";import path from "path";import {spawn} from "child_process";import readline from "readline";import {fileURLToPath} from "url";
const R=path.dirname(path.dirname(fileURLToPath(import.meta.url))),[TZ,TD,GZ,GD]=process.argv.slice(2),WIN=[8,12,21];
if(!GD)throw new Error("usage: timetable.mjs ttc.zip date go.zip date");
const csv=l=>{if(!l.includes('"'))return l.split(",");const o=[];let c="",q=false;for(const x of l){if(x==='"')q=!q;else if(x===","&&!q){o.push(c);c=""}else c+=x}o.push(c);return o};
async function each(zip,f,fn){const p=spawn("tar",["-xOf",zip,f]),r=readline.createInterface({input:p.stdout});let h=null;for await(const l of r){if(!l)continue;const a=csv(l.replace(/^\uFEFF/,"").replace(/\r$/,""));if(!h){h=Object.fromEntries(a.map((k,i)=>[k,i]));continue}fn(a,h)}}
const sec=t=>{const[a,b,c]=t.split(":");return +a*3600+ +b*60+ +c};
const stops=[],sid=new Map(),pat=new Map(),routes=[];
async function feed(zip,date,go){
 const on=new Set(),wd=new Date(Date.UTC(+date.slice(0,4),+date.slice(4,6)-1,+date.slice(6))).getUTCDay();
 if(!go)await each(zip,"calendar.txt",(a,h)=>{if(a[h.start_date]<=date&&a[h.end_date]>=date&&a[h[["sunday","monday","tuesday","wednesday","thursday","friday","saturday"][wd]]]==="1")on.add(a[h.service_id])});
 await each(zip,"calendar_dates.txt",(a,h)=>{if(a[h.date]===date)a[h.exception_type]==="1"?on.add(a[h.service_id]):on.delete(a[h.service_id])});
 if(!on.size)throw new Error("no service on "+date);
 const RT={},T=new Map(),ll={};
 await each(zip,"routes.txt",(a,h)=>{const t=+a[h.route_type],n=a[h.route_short_name];const m=go?(t===2?"G":""):t===1||n==="5"||n==="6"?"S":t===0?"C":t===3&&!/^3\d\d$/.test(n)?"B":"";if(m){RT[a[h.route_id]]=routes.length;routes.push([n,a[h.route_long_name],m])}});
 await each(zip,"trips.txt",(a,h)=>{if(on.has(a[h.service_id])&&RT[a[h.route_id]]!==undefined)T.set(a[h.trip_id],[RT[a[h.route_id]],[]])});
 await each(zip,"stops.txt",(a,h)=>{ll[a[h.stop_id]]=[a[h.stop_name],+a[h.stop_lon],+a[h.stop_lat]]});
 await each(zip,"stop_times.txt",(a,h)=>{const t=T.get(a[h.trip_id]);if(t)t[1].push([+a[h.stop_sequence],a[h.stop_id],sec(a[h.arrival_time]||a[h.departure_time]),sec(a[h.departure_time]||a[h.arrival_time])])});
 for(const[r,s]of T.values()){if(s.length<2)continue;s.sort((a,b)=>a[0]-b[0]);const t0=s[0][3],t1=s[s.length-1][2];
  WIN.forEach((w,wi)=>{const a=w*3600,b=a+2*3600;if(t1<a||t0>=b)return;
   const ix=s.map(x=>{const k=(go?"g":"t")+x[1];if(!sid.has(k)){sid.set(k,stops.length);stops.push(ll[x[1]])}return sid.get(k)});
   const key=r+"|"+ix.join(",");let p=pat.get(key);if(!p)pat.set(key,p={r,s:ix,f:new Map()});
   const prof=s.slice(1).map((x,i)=>Math.max(0,Math.round((x[2]-t0)/10)-Math.round((s[i][2]-t0)/10))).join(",");
   let f=p.f.get(prof);if(!f)p.f.set(prof,f=[[],[],[]]);f[wi].push(Math.round((t0-a)/10))})}
}
await feed(TZ,TD,false);const ttcStops=stops.length;await feed(GZ,GD,true);
const D=a=>{a.sort((x,y)=>x-y);return a.map((v,i)=>i?v-a[i-1]:v)};
const out={ttc:TD,go:GD,win:WIN,routes,stops:stops.map((s,i)=>[Math.round((s[1]+80)*1e5),Math.round((s[2]-43)*1e5),...(i>=ttcStops?[s[0]]:[])]),
 pat:[...pat.values()].map(p=>[p.r,p.s.map((v,i)=>i?v-p.s[i-1]:v),[...p.f].map(([k,w])=>[k.split(",").map(Number),...w.map(D)])])};
fs.writeFileSync(path.join(R,"data/net.json"),JSON.stringify(out));
console.log(stops.length,"stops",out.pat.length,"patterns",out.pat.reduce((s,p)=>s+p[2].length,0),"profiles",out.pat.reduce((s,p)=>s+p[2].reduce((q,f)=>q+f[1].length+f[2].length+f[3].length,0),0),"trips",(fs.statSync(path.join(R,"data/net.json")).size/1e3|0)+" kB");
