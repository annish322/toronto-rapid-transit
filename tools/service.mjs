// How often every TTC route is scheduled to run: weekday, Saturday and Sunday, in six parts of the day. Writes data/service.json.
// Run: node tools/service.mjs <ttc gtfs.zip> <weekday> <Saturday> <Sunday>     dates as 20270112. Needs a `tar` that opens zip files (Windows and macOS have one).
// For each part of the day we take the stop and direction with the most trips, and average the gaps between them. Branches of a route count together there.
// A single trip in a part of the day is written as -1. Overnight, -2 means the day's last trips are finishing and nothing runs after about 3:30 am.
// Late in the evening, -3 means a night route is making its first trips, too few to average.
// The two times at the end of a row are when the day's first trip leaves and when its last trip finishes.
import fs from "fs";import path from "path";import {spawn} from "child_process";import readline from "readline";import {fileURLToPath} from "url";
const R=path.dirname(path.dirname(fileURLToPath(import.meta.url))),[Z,...DAYS]=process.argv.slice(2);if(DAYS.length!==3)throw new Error("usage: service.mjs ttc.zip weekday saturday sunday");
export const BANDS=[["Morning rush","7 to 9 am",7,9],["Midday","10 am to 3 pm",10,15],["Afternoon rush","4 to 6 pm",16,18],["Evening","7 to 10 pm",19,22],["Late","11 pm to 1 am",23,25],["Overnight","2 to 4 am",26,28]];
const TAR=process.platform==="win32"?process.env.SystemRoot+"\\System32\\tar.exe":"tar";
const csv=l=>{if(!l.includes('"'))return l.split(",");const o=[];let c="",q=false;for(const x of l){if(x==='"')q=!q;else if(x===","&&!q){o.push(c);c=""}else c+=x}o.push(c);return o};
async function each(f,fn){const r=readline.createInterface({input:spawn(TAR,["-xOf",Z,f]).stdout});let h=null;for await(const l of r){if(!l)continue;const a=csv(l.replace(/^\uFEFF/,""));if(!h){h=Object.fromEntries(a.map((k,i)=>[k.trim(),i]));continue}fn(a,h)}}
const wd=d=>["sunday","monday","tuesday","wednesday","thursday","friday","saturday"][new Date(Date.UTC(+d.slice(0,4),+d.slice(4,6)-1,+d.slice(6))).getUTCDay()];
if(wd(DAYS[1])!=="saturday"||wd(DAYS[2])!=="sunday"||/^s/.test(wd(DAYS[0])))throw new Error("the dates must be a weekday, a Saturday and a Sunday");
const on=DAYS.map(()=>new Set());let from="",to="";
await each("calendar.txt",(a,h)=>{from=a[h.start_date];to=a[h.end_date];DAYS.forEach((d,i)=>{if(a[h.start_date]<=d&&a[h.end_date]>=d&&a[h[wd(d)]]==="1")on[i].add(a[h.service_id])})});
await each("calendar_dates.txt",(a,h)=>DAYS.forEach((d,i)=>{if(a[h.date]===d)a[h.exception_type]==="1"?on[i].add(a[h.service_id]):on[i].delete(a[h.service_id])}));
const RT={},T=new Map();
await each("routes.txt",(a,h)=>{RT[a[h.route_id]]={n:a[h.route_short_name],l:a[h.route_long_name],t:+a[h.route_type]}});
await each("trips.txt",(a,h)=>{const d=on.map((s,i)=>s.has(a[h.service_id])?i:-1).filter(i=>i>=0);if(d.length)T.set(a[h.trip_id],{r:a[h.route_id],d,dir:a[h.direction_id],a:1e9,b:-1})});
const C=new Map(); // route|day|band -> stop|direction -> trips
await each("stop_times.txt",(a,h)=>{const t=T.get(a[h.trip_id]);if(!t)return;const p=a[h.departure_time].split(":"),m=+p[0]*60+ +p[1];if(m<t.a)t.a=m;if(m>t.b)t.b=m;
 for(let b=0;b<BANDS.length;b++)if(m>=BANDS[b][2]*60&&m<BANDS[b][3]*60)for(const d of t.d){const k=t.r+"|"+d+"|"+b,s=a[h.stop_id]+"|"+t.dir;let c=C.get(k);if(!c)C.set(k,c=new Map());const q=c.get(s);q?q.push(m):c.set(s,[m])}});
const span={};for(const t of T.values())for(const d of t.d){const s=(span[t.r]??=[])[d]??=[1e9,-1];s[0]=Math.min(s[0],t.a);s[1]=Math.max(s[1],t.b)}
const kind=r=>r.t===1||["5","6"].includes(r.n)?"S":/^3\d\d$/.test(r.n)?"N":r.t===0?"C":/^9\d\d$/.test(r.n)?"X":"B";
const rows=Object.entries(RT).filter(([id])=>span[id]).map(([id,r])=>[r.n,r.l,kind(r),DAYS.map((_,d)=>BANDS.map((b,i)=>{const c=C.get(id+"|"+d+"|"+i);if(!c)return 0;const t=[...c.values()].sort((p,q)=>q.length-p.length)[0],n=t.length;return n<2?-1:+((Math.max(...t)-Math.min(...t))/(n-1)).toFixed(1)})),DAYS.map((_,d)=>span[id][d]||0)]).sort((a,b)=>"SCXBN".indexOf(a[2])-"SCXBN".indexOf(b[2])||parseInt(a[0])-parseInt(b[0]));
for(const r of rows)r[3].forEach((b,d)=>{if(b[5]&&r[4][d][1]<27.5*60)b[5]=-2;if(b[4]&&r[2]==="N")b[4]=-3});
fs.writeFileSync(path.join(R,"data/service.json"),JSON.stringify({from,to,days:DAYS,bands:BANDS.map(b=>b.slice(0,2)),rows}));
console.log(rows.length,"routes",from,to);for(const r of rows.filter(r=>"SC".includes(r[2])))console.log(r[0],r[1],r[3].map(d=>d.join("/")).join("  "),r[4].map(s=>s&&s.map(m=>(m/60|0)+":"+String(m%60).padStart(2,0)).join("-")).join(" "));
