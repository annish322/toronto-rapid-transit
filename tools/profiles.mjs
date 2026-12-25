// Census scorecard figures for each neighbourhood, from the City's Neighbourhood Profiles (censuses of 2001 to 2021).
// Writes tools/profiles.json. Run: node tools/profiles.mjs [folder for downloads]      Needs `tar` to open the .xlsx.
import fs from "fs";import path from "path";import os from "os";import {execFileSync} from "child_process";import {fileURLToPath} from "url";
const R=path.dirname(path.dirname(fileURLToPath(import.meta.url))),T=process.argv[2]||path.join(os.tmpdir(),"trt-census");fs.mkdirSync(T,{recursive:true});
const j=await(await fetch("https://ckan0.cf.opendata.inter.prod-toronto.ca/api/3/action/package_show?id=neighbourhood-profiles")).json();
const get=async(f,name,fmt)=>{const p=path.join(T,f);if(!fs.existsSync(p)||fs.statSync(p).size<5000){const u=j.result.resources.find(r=>r.name===name&&r.format===fmt).url,r=await fetch(u);if(!r.ok)throw new Error(name+" "+r.status);fs.writeFileSync(p,Buffer.from(await r.arrayBuffer()))}return p};
const x21=await get("c2021.xlsx","neighbourhood-profiles-2021-158-model","XLSX"),zip=f=>execFileSync("tar",["-xOf",x21,f],{maxBuffer:1e8,encoding:"utf8"});
const un=s=>s.replace(/<[^>]+>/g,"").replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&#39;|&apos;/g,"'").replace(/&quot;/g,'"').replace(/&amp;/g,"&");
const ss=[...zip("xl/sharedStrings.xml").matchAll(/<si>([\s\S]*?)<\/si>/g)].map(m=>un(m[1])),col=r=>{let n=0;for(const c of r.replace(/\d+/,""))n=n*26+c.charCodeAt(0)-64;return n-1};
const A=[...zip("xl/worksheets/sheet1.xml").matchAll(/<row [^>]*>([\s\S]*?)<\/row>/g)].map(m=>{const a=[];for(const c of m[1].matchAll(/<c r="([A-Z]+\d+)"([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)){const v=/<v>([\s\S]*?)<\/v>/.exec(c[3]||"");if(v)a[col(c[1])]=/t="s"/.test(c[2])?ss[+v[1]]:isNaN(+v[1])?v[1]:+v[1]}return a});
const at=(t,from=0)=>{const i=A.findIndex((r,i)=>i>=from&&String(r[0]).trim().startsWith(t));if(i<0)throw new Error("no row "+t);return i};
const names=A[0].slice(1).map(s=>String(s).trim()),key=s=>s.toLowerCase().normalize("NFD").replace(/[^a-z]/g,"");
// ---- population since 2001. In 2021 the City split 16 of its 140 areas, so for those the series covers the old, larger area ----
const SPLIT={"Bay Street Corridor":"Bay-Cloverhill|Yonge-Bay Corridor","Bendale":"Bendale-Glen Andrew|Bendale South","Church-Yonge Corridor":"Church-Wellesley|Downtown Yonge East","Dovercourt-Wallace Emerson-Junction":"Dovercourt Village|Junction-Wallace Emerson","Downsview-Roding-CFB":"Oakdale-Beverley Heights|Downsview","Islington-City Centre West":"Islington|Etobicoke City Centre","L'Amoreaux":"L'Amoreaux West|East L'Amoreaux","Malvern":"Malvern West|Malvern East","Mimico (includes Humber Bay Shores)":"Mimico-Queensway|Humber Bay Shores","Mount Pleasant West":"North Toronto|South Eglinton-Davisville","Niagara":"West Queen West|Fort York-Liberty Village","Parkwoods-Donalda":"Parkwoods-O'Connor Hills|Fenside-Parkwoods","Rouge":"West Rouge|Morningside Heights","Waterfront Communities-The Island":"Wellington Place|Harbourfront-CityPlace|St Lawrence-East Bayfront-The Islands","Willowdale East":"Yonge-Doris|East Willowdale|Avondale","Woburn":"Golfdale-Cedarbrae-Woburn|Woburn North"};
const row=l=>{const o=[];let c="",q=false;for(const x of l.replace(/\r$/,"")){if(x==='"')q=!q;else if(x===","&&!q){o.push(c);c=""}else c+=x}o.push(c);return o},num=s=>+String(s).replace(/,/g,"");
const old={},area={};for(const[y,re]of[[2001,/^Population, 2001 - 100% data$/i],[2006,/^Population, 2006 - 100% data$/i],[2011,/^Population, 2011$/],[2016,/^Population, 2016$/]]){
 const L=fs.readFileSync(await get(`c${y}.csv`,`neighbourhood-profiles-${y}-140-model.csv`,"CSV"),"utf8").replace(/^\uFEFF/,"").split("\n").map(row),k=L[0].indexOf("City of Toronto"),r=L.find(q=>q.slice(1,k).some(c=>re.test(c.trim())));if(!r)throw new Error("no population "+y);
 L[0].slice(k+1).forEach((n,i)=>{(old[n.trim()]??={})[y]=num(r[k+1+i])});if(y===2016){const a=L.find(q=>/^Land area in square/.test(q[k-1]));L[0].slice(k+1).forEach((n,i)=>area[n.trim()]=num(a[k+1+i]))}}
const parent={};for(const o in old){if(SPLIT[o])for(const c of SPLIT[o].split("|"))parent[c]=o;else{const n=names.find(n=>key(n)===key(o));if(!n)throw new Error("unmatched "+o);parent[n]=o}}
const src=fs.readFileSync(path.join(R,"index.html"),"utf8"),km={};src.match(/HOODS=`([^`]*)`/)[1].split(";").forEach(r=>{const a=r.split("|");km[key(a[0])]=+a[5]});
for(const o in SPLIT){if(o.startsWith("Waterfront"))continue; // its new boundary also takes in the harbour, so the areas cannot match
 const s=SPLIT[o].split("|").reduce((t,c)=>t+km[key(c)],0);if(Math.abs(s-area[o])>.25+area[o]*.03)throw new Error(`split ${o}: ${area[o]} km2 before, ${s.toFixed(2)} after`)}
// ---- one row per neighbourhood ----
const pct=(i,t,c)=>Math.round(100*A[i][c]/A[t][c]),H=at("Total - Occupied private dwellings by structural type"),P=at("Total - Occupied private dwellings by period of construction"),I=at("Total - Immigrant status"),M=at("Total - Mother tongue for the population in private"),K=at("Total - Occupied private dwellings by condominium status"),TT=at("Total - Age groups of the population");
const ind=i=>String(A[i][0]).match(/^\s*/)[0].length,leaf=[];for(let i=M+3;ind(i)>0;i++)if(ind(i+1)<=ind(i)&&!/n\.o\.s|n\.i\.e|multiple|^\s*(English|French)/i.test(A[i][0]))leaf.push(i);
const CITY=names.map((_,i)=>i+1),sum=(i)=>CITY.reduce((s,c)=>s+(A[i][c]||0),0);
const LANG={"Yue (Cantonese)":"Cantonese","Tagalog (Pilipino, Filipino)":"Tagalog","Persian languages":"Persian","Iranian Persian":"Persian (Farsi)","Punjabi (Panjabi)":"Punjabi"};
const out={};names.forEach((n,i)=>{const c=i+1,p=parent[n];if(!p)throw new Error("no 2016 area for "+n);const kids=SPLIT[p]?SPLIT[p].split("|"):[n];
 out[n]={pop:[old[p][2001],old[p][2006],old[p][2011],old[p][2016],kids.reduce((s,k)=>s+A[TT][names.findIndex(q=>key(q)===key(k))+1],0)],...(SPLIT[p]?{was:p.replace(/ \(.*/,"")}:{}),
  // houses, rows and duplexes, low apartments, towers
  type:[pct(H+1,H,c),Math.round(100*(A[H+2][c]+A[H+3][c]+A[H+4][c]+A[H+7][c]+A[H+8][c])/A[H][c]),pct(H+5,H,c),pct(H+6,H,c)],homes:A[H][c],
  built:Array.from({length:8},(_,k)=>A[P+1+k][c]),condo:pct(K+1,K,c),imm:pct(I+2,I,c),
  lang:leaf.map(k=>[A[k][0].trim(),A[k][c]]).filter(x=>x[0]!=="English"&&x[0]!=="French").sort((a,b)=>b[1]-a[1]).slice(0,3).filter(x=>x[1]).map(([t,v])=>[LANG[t]||t.replace(/ \(.*/,""),Math.round(100*v/A[M][c])])}});
out._city={pop:[2001,2006,2011,2016].map(y=>Object.values(old).reduce((s,o)=>s+o[y],0)).concat(sum(TT)),type:[sum(H+1),sum(H+2)+sum(H+3)+sum(H+4)+sum(H+7)+sum(H+8),sum(H+5),sum(H+6)].map(v=>Math.round(100*v/sum(H))),built:Array.from({length:8},(_,k)=>sum(P+1+k)),imm:Math.round(100*sum(I+2)/sum(I))};
fs.writeFileSync(path.join(R,"tools/profiles.json"),JSON.stringify(out).replace(/\},"/g,'},\n"'));
console.log(names.length,"neighbourhoods",JSON.stringify(out._city));for(const n of["Regent Park","Harbourfront-CityPlace","Islington","Thorncliffe Park"])console.log(n,JSON.stringify(out[n]));
