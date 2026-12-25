// Bike parking near each station, from City of Toronto open data. Writes tools/bikes.json, which build.mjs reads.
// node tools/bikes.mjs            Distances are straight lines from the station's mapped entrances.
import fs from "fs";import path from "path";import zlib from "zlib";import {fileURLToPath} from "url";
import * as W from "../assets/walk.js";
const R=path.join(path.dirname(fileURLToPath(import.meta.url)),".."),raw=zlib.gunzipSync(fs.readFileSync(path.join(R,"data/streets.bin"))),N=W.parse(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length));
const CKAN="https://ckan0.cf.opendata.inter.prod-toronto.ca/api/3/action/package_show?id=";
async function get(id){const p=(await(await fetch(CKAN+id)).json()).result,u=p.resources.find(r=>/4326\.geojson$/i.test(r.url));if(!u)throw new Error("The City no longer lists a 4326 GeoJSON in "+id);
 return(await(await fetch(u.url)).json()).features.filter(f=>f.geometry?.coordinates).map(f=>({...f.properties,at:W.grid(...f.geometry.coordinates.flat(9).slice(0,2))}))}
const [ring,high,indoor]=await Promise.all(["street-furniture-bicycle-parking","bicycle-parking-high-capacity-outdoor","bicycle-parking-bike-stations-indoor"].map(get));
const rings=ring.filter(f=>f.ASSETTYPE==="Ring"&&f.STATUS==="Existing");
if(rings.length<10000||high.length<100||indoor.length<3)throw new Error(`too few records: ${rings.length} rings, ${high.length} racks, ${indoor.length} bike stations`);
// where a snapped entrance sits on its street
const pos=([e,t])=>{const l=W.line(N,e),L=l.slice(1).map((p,i)=>W.metres(l[i],p));let g=L.reduce((a,b)=>a+b,0)*t/255;for(let i=0;i<L.length;i++){if(g<=L[i]){const f=g/(L[i]||1);return[0,1].map(k=>l[i][k]+(l[i+1][k]-l[i][k])*f)}g-=L[i]}return l.at(-1)};
const out={};
for(const s of JSON.parse(fs.readFileSync(path.join(R,"data/places.json"),"utf8")).ST.filter(s=>s[3]===0)){
 const from=s[4].map(pos),near=(f,m)=>from.some(p=>W.metres(p,f.at)<=m);
 out[s[0]]=[rings.filter(f=>near(f,100)).length,high.filter(f=>near(f,100)).reduce((t,f)=>t+(+f.BICYCLE_CAPACITY||0),0),indoor.filter(f=>near(f,250)).map(f=>[f.ADDRESS_FULL,+f.BIKE_CAPACITY])]}
fs.writeFileSync(path.join(R,"tools/bikes.json"),JSON.stringify(out));
const v=Object.values(out);console.log(v.length,"stations;",v.filter(x=>!x[0]&&!x[1]&&!x[2].length).length,"with none;",Object.entries(out).filter(([,x])=>x[2].length).map(([n,x])=>n+" "+JSON.stringify(x)).join("; "));
