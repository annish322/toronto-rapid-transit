// Recorded delays on the subway, Line 5 and Line 6, from the TTC's own incident logs on City of Toronto Open Data. Writes tools/delays.json.
// Run: node tools/delays.mjs <subway delays since 2025.csv> <lrt delays.csv> <last month, as 2026-11>. Uses the 12 months that end then.
// Only incidents that held up a train by a minute or more are counted. Train numbers are left out.
import fs from "fs";import path from "path";import {fileURLToPath} from "url";
const R=path.dirname(path.dirname(fileURLToPath(import.meta.url))),[A,B,END]=process.argv.slice(2);if(!/^\d{4}-\d\d$/.test(END||""))throw new Error("usage: delays.mjs subway.csv lrt.csv 2026-11");
const csv=l=>{const o=[];let c="",q=false;for(const x of l){if(x==='"')q=!q;else if(x===","&&!q){o.push(c);c=""}else c+=x}o.push(c);return o};
const read=f=>{const[h,...r]=fs.readFileSync(f,"utf8").replace(/^\uFEFF/,"").split(/\r?\n/).filter(Boolean).map(csv);return r.map(a=>Object.fromEntries(h.map((k,i)=>[k,a[i]])))};
const months=[];{let[y,m]=END.split("-").map(Number);for(let i=0;i<12;i++){months.unshift(`${y}-${String(m).padStart(2,0)}`);if(!--m){m=12;y--}}}
// causes, in plain groups. The first match counts.
export const GROUPS=[["Someone at track level",/^(SUUT|MUPR1|SXUEG|MXPR1)/],["Illness, injury or cleaning on a train",/^M[UX](I|IR|IRS|IS|SAN)$/],["Disorder, assault or police",/^(SU|SX)/],["Fire or smoke",/^M[UX](PL|FS)/],["Weather, ice and snow",/^(MUWEA|MUFM|MXWEA|MXFM|PUTIS|PXTIS|PUSIS)/],["Passenger alarm or doors blocked",/^M[UX](PAA|D|DD|ODC)$/],["Trains and equipment",/^(EU|EX)/],["Signals, track and power",/^(PU|PX|MUPF|MXPF)/],["Staff and operations",/^(TU|TX|MUTO|MXTO|MUIE|MUN|MXN|MUTD|MUSC|MXSC|MUESA|MUWR)/],["Other",/./]];
const LN={YU:"1",BD:"2",SHP:"4",EC:"5",FW:"6"},LS=JSON.parse(fs.readFileSync(path.join(R,"tools/site-facts.json"))).L,ST=JSON.parse(fs.readFileSync(path.join(R,"data/places.json"))).ST.filter(s=>s[3]===0).map(s=>s[0]);
const nz=s=>s.toUpperCase().replace(/[’'.]/g,"").replace(/&/g,"AND").replace(/[-–]/g," ").replace(/\s+/g," ").trim(),IX=new Map([["Vaughan MC","1"],["Highway 407","1"],...ST.map(n=>[n])].map(([n])=>[nz(n),n]));
const ALT={"BLOOR":"Bloor-Yonge","YONGE":"Bloor-Yonge","YONGE BD":"Bloor-Yonge","SHEPPARD":"Sheppard-Yonge","DUNDAS":"TMU","VMC":"Vaughan MC","EGLINTON WEST":"Cedarvale","NORTH YORK CTR":"North York Centre","DOWNSVIEW":"Sheppard West","CEDARVALE YU":"Cedarvale","CEDARVALE EC":"Cedarvale","PIONEER VILLAGE STATIO":"Pioneer Village","YORK UNIVERSITY STATIO":"York University","AGA KHAN PARK MUSEUM":"Aga Khan Park & Museum","MT DENNIS":"Mount Dennis","JANE FWLRT STOP":"Jane and Finch"};
const stn=s=>{let t=nz(s).replace(/\(.*$/,"").trim();if(ALT[t])return ALT[t];t=t.replace(/ (FWLRT|ECLRT|LRT|EC|FW)? ?(STATION?|STATI?|STAT?|STOP)( .*)?$/,"").replace(/ (BD|YUS?|SHP|EC|FW|FWLRT|ECLRT|LRT)$/,"").trim();return ALT[t]||IX.get(t)||null};
const out={from:months[0],to:END,months,groups:GROUPS.map(g=>g[0]),lines:{}},miss={},rows=[...read(A),...read(B)];let used=0,noLine=0;
for(const r of rows){const m=r.Date.slice(0,7),mi=months.indexOf(m),d=+r["Min Delay"];if(mi<0||!(d>0))continue;const l=LN[r.Line];if(!l){noLine++;continue}used++;
 const o=out.lines[l]??={n:0,min:0,long:0,first:r.Date,m:months.map(()=>[0,0]),c:GROUPS.map(()=>[0,0]),h:Array(24).fill(0),s:{}};if(r.Date<o.first)o.first=r.Date;
 o.n++;o.min+=d;if(d>=15)o.long++;o.m[mi][0]++;o.m[mi][1]+=d;const g=GROUPS.findIndex(g=>g[1].test(r.Code));o.c[g][0]++;o.c[g][1]+=d;o.h[+r.Time.slice(0,2)]++;
 const s=stn(r.Station);if(s&&LS[l].s.includes(s)){const q=o.s[s]??=[0,0];q[0]++;q[1]+=d}else miss[r.Station]=(miss[r.Station]||0)+1}
out.skipped=noLine;fs.writeFileSync(path.join(R,"tools/delays.json"),JSON.stringify(out));
for(const[l,o]of Object.entries(out.lines))console.log(l,o.n,o.min,o.long,o.first,o.m.map(x=>x[0]).join(","),"\n  ",o.c.map((c,i)=>GROUPS[i][0].slice(0,16)+":"+c).join(" | "),"\n  ",Object.entries(o.s).sort((a,b)=>b[1][0]-a[1][0]).slice(0,6).join(" "));
console.log("used",used,"no line",noLine,"no station",Object.values(miss).reduce((a,b)=>a+b,0),Object.entries(miss).sort((a,b)=>b[1]-a[1]).slice(0,30).map(e=>e.join(":")).join(" | "));
