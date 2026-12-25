// What changed between two copies of data/dev.json, for the monthly update.  Run: node tools/changes.mjs <old dev.json> [new dev.json]
import fs from "fs";import assert from "assert";import {fileURLToPath} from "url";
const ST=["under review","approved or in progress","built"];
// a row is [address,x,y,stage,homes,storeys,type,other space,received,neighbourhood,district,file number]
export function changes(old,now){const O=new Map(old.map(r=>[r[11],r])),W=new Map(now.map(r=>[r[11],r])),by=(a,b)=>b[1][4]-a[1][4];
 return{added:now.filter(r=>!O.has(r[11])).map(r=>[null,r]).sort(by),moved:now.filter(r=>O.has(r[11])&&O.get(r[11])[3]!==r[3]).map(r=>[O.get(r[11]),r]).sort(by),resized:now.filter(r=>O.has(r[11])&&O.get(r[11])[4]!==r[4]).map(r=>[O.get(r[11]),r]).sort((a,b)=>Math.abs(b[1][4]-b[0][4])-Math.abs(a[1][4]-a[0][4])),gone:old.filter(r=>!W.has(r[11])).map(r=>[null,r]).sort(by)}}
const row=(f,s,h)=>[f+" St",0,0,s,h,1,1,0,"2026-01-01","Annex","Toronto",f],t=changes([row("a",0,5),row("b",0,9),row("c",1,2)],[row("a",1,5),row("b",0,20),row("d",0,7)]);
assert.deepEqual([t.added,t.moved,t.resized,t.gone].map(a=>a.map(x=>x[1][11]).join()),["d","a","b","c"]);
const [a,b=fileURLToPath(new URL("../data/dev.json",import.meta.url))]=process.argv.slice(2);
if(a){const rd=f=>JSON.parse(fs.readFileSync(f,"utf8")),o=rd(a),n=rd(b),c=changes(o.rows,n.rows);console.log(`City file of ${o.asof} against ${n.asof}. Newest application: ${n.latest}`);
 for(const [k,l,s] of [["added","New",x=>`${x[1][4]} homes, ${x[1][5]} storeys, received ${x[1][8]}`],["moved","New status",x=>`${ST[x[0][3]]} to ${ST[x[1][3]]}, ${x[1][4]} homes`],["resized","Homes changed",x=>`${x[0][4]} to ${x[1][4]}`],["gone","No longer listed",x=>`${x[1][4]} homes`]]){console.log(`\n${l}: ${c[k].length}`);c[k].slice(0,15).forEach(x=>console.log(`  ${x[1][0]}, ${x[1][9]} (${x[1][11]}): ${s(x)}`))}}
else console.log("self-check passed. Give the old dev.json to compare.");
