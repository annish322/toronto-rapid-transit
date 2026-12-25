// Landmarks and station photos from Wikipedia and Wikimedia Commons. Only openly licensed photos are kept, each with its author and licence.
// Writes tools/landmarks.json and tools/photos.json. Run by hand now and then: node tools/landmarks.mjs, then node tools/build.mjs.
// One request at a time, two seconds apart, and answers are cached in the temp folder, so a stopped run carries on where it left off.
import fs from "fs";import os from "os";import path from "path";import crypto from "crypto";import {fileURLToPath} from "url";
const R=path.dirname(path.dirname(fileURLToPath(import.meta.url))),TMP=path.join(os.tmpdir(),"trt-wiki");fs.mkdirSync(TMP,{recursive:true});
const UA={headers:{"User-Agent":"toronto-rapid-transit-static-build/1.1 (static site build script)"}},wait=ms=>new Promise(r=>setTimeout(r,ms));
async function q(h,p){const u=`https://${h}/w/api.php?`+new URLSearchParams({action:"query",format:"json",formatversion:"2",...p}),f=path.join(TMP,crypto.createHash("sha1").update(u).digest("hex")+".json");
 if(fs.existsSync(f))return JSON.parse(fs.readFileSync(f,"utf8"));
 for(let n=0;n<3;n++){await wait(2000);const r=await fetch(u,UA);if(r.ok){const t=await r.text();fs.writeFileSync(f,t);return JSON.parse(t)}if(r.status!==429&&r.status<500)throw new Error(h+" "+r.status);const s=+r.headers.get("retry-after")||60;console.log("asked to wait",s,"s");await wait((s+5)*1000)}
 throw new Error("Still limited. Try again later; finished requests are kept.")}
const chunk=(a,n)=>Array.from({length:Math.ceil(a.length/n)},(_,i)=>a.slice(i*n,i*n+n)),rd=f=>JSON.parse(fs.readFileSync(path.join(R,f),"utf8"));
const txt=h=>String(h||"").replace(/<[^>]+>/g,"").replace(/&amp;/g,"&").replace(/&#0?39;/g,"'").replace(/&quot;/g,'"').replace(/&[a-z#0-9]+;/g," ").replace(/\s+/g," ").trim();
const OK=/^(cc|public domain|pd|ogl|open government)/i,BADF=/map|logo|diagram|\.svg$|\.gif$|\.pdf$|flag|crest|coat|locator|plan|poster|symbol|icon/i;
// file name -> [author, licence] for files that may be reused
async function credits(files){const F=new Map();for(const c of chunk([...new Set(files)],50)){const j=await q("commons.wikimedia.org",{titles:c.map(f=>"File:"+f).join("|"),prop:"imageinfo",iiprop:"extmetadata|mime",iiextmetadatafilter:"Artist|LicenseShortName|NonFree"});
 for(const p of j.query.pages){const i=p.imageinfo?.[0],e=i?.extmetadata||{},l=txt(e.LicenseShortName?.value);if(i&&/image\/(jpeg|png|webp)/.test(i.mime)&&OK.test(l)&&!e.NonFree)F.set(p.title.replace(/^File:/,"").replace(/ /g,"_"),[txt(e.Artist?.value).slice(0,60)||"Wikimedia Commons contributor",l])}}return F}
const thumb=s=>String(s||"").split("/wikipedia/commons/").pop().split("?")[0];

// ---- station photos ----
const F0=rd("tools/site-facts.json"),D=rd("data/places.json"),want={};
for(const n of new Set(Object.values(F0.L).flatMap(l=>l.s)))want[n]=n==="Union"?"Union Station (Toronto)":F0.WT[n]||n.replace(/^St /,"St. ").replace(/’/g,"'")+" station";
for(const s of D.ST)if(s[3]===1)want[s[0]]=s[0]==="Union GO"?"Union Station (Toronto)":s[0]+" Station";
const got={};for(const c of chunk([...new Set(Object.values(want))],50)){let more={};do{const j=await q("en.wikipedia.org",{titles:c.join("|"),redirects:"1",prop:"pageimages|description",piprop:"thumbnail|name",pithumbsize:"1280",pilimit:"50",...more});const back={};for(const r of[...(j.query.normalized||[]),...(j.query.redirects||[])])back[r.to]=[...(back[r.to]||[]),r.from,...(back[r.from]||[])];
 for(const p of j.query.pages)if(p.pageimage&&p.thumbnail&&!BADF.test(p.pageimage)&&!/^Line /.test(p.title)&&/Toronto|TTC|GO Transit|Ontario/.test(p.description||""))for(const t of[p.title,...(back[p.title]||[])])got[t]={f:p.pageimage,th:p.thumbnail.source,t:p.title};more=j.continue}while(more)}
const CF=await credits(Object.values(got).map(o=>o.f)),PH={};
for(const n in want){const o=got[want[n]],c=o&&CF.get(o.f.replace(/ /g,"_"));if(c&&o.th.includes("/commons/"))PH[n]=[thumb(o.th),...c,o.f]}
fs.writeFileSync(path.join(R,"tools/photos.json"),JSON.stringify(PH).replace(/\],"/g,'],\n"'));console.log(Object.keys(PH).length,"station photos of",Object.keys(want).length);

// ---- landmarks. Row: [name, lon, lat, short description, page views in 60 days, photo path, author, licence, Commons file, Wikipedia title] ----
const P=new Map(),scan=async([x,y,w,h])=>{const j=await q("en.wikipedia.org",{list:"geosearch",gsbbox:[(y+h).toFixed(4),x.toFixed(4),y.toFixed(4),(x+w).toFixed(4)].join("|"),gslimit:"500",gsprop:"type"});
 if(j.query.geosearch.length===500){for(const[a,b]of[[0,0],[1,0],[0,1],[1,1]])await scan([x+a*w/2,y+b*h/2,w/2,h/2]);return}for(const g of j.query.geosearch)P.set(g.pageid,{t:g.title,ll:[g.lon,g.lat],k:g.type})};
for(let y=43.57;y<43.87;y+=.08)for(let x=-79.65;x<-79.1;x+=.1)await scan([x,y,.1,.08]);
console.log(P.size,"articles with a location");
const BADT=/\b(station|stop|loop|line \d|electoral district|riding|ward \d|shooting|attack|murder|riot|collision|crash|fire of|disaster|election|festival|marathon|tournament|games|summit|massacre|derailment|flood|awards?|championships?)\b/i,BADD=/station|street|avenue|\broad\b|highway|neighbou?rhood|electoral|company|corporation|newspaper|magazine|radio|television|website|organi[sz]ation|agency|event|route|former municipality|human settlement|suburb|city in|district in|river|creek|consulate|embassy|school board|law firm|\bteam\b|person|murder|crime|proposed|unbuilt|demolished|defunct|former school/i;
// a landmark is a place a visitor would look for: these words must appear in its short description, and none of the ones after
const GOODD=/museum|galler|\bpark\b|square|tower|skyscraper|theatre|theater|concert|music|venue|stadium|arena|market|mall|shopping|church|cathedral|basilica|temple|synagogue|mosque|mansion|castle|historic|heritage|house|bridge|library|universit|hospital|hotel|zoo|aquarium|airport|city hall|civic|sculpture|island|harbour|escarpment|garden|cemetery|lighthouse|racetrack|horse rac|observatory|trail|ferry|building|office|complex|centre|center|walk of fame|arch|beach|farm|\bsign\b|attraction|cinema|dance hall|path|headland|refinery|silo/i;
const NOTD=/^former|diocese|eparchy|academic department|rail line|former (multi|stadium|baseball|cinema|shopping|airport|amusement|music)|city centre in ontario|rail link|school|collegiate|prison|jail|reformator|correction|roller coaster|theme park|\bride\b|adult|gentlem|\bsex\b|killing|death|dead|accident|heist|collapse|disaster|telephone|militar|armour|archdiocese|board of|governing|division of|branch of the univ|restaurant|pub\b|headquarters|head office|studio|county|dissolved|region in|settlement|stop|terminal|laborator|system|rail yard|locomotive|condominium|residences?\b|under[ -]construction|decommissioned|abandoned|store|camp|company|thoroughfare|constituent|federated|graduate|public university campus/i,NOTT=/\b(school|collegiate|academy|faculty|council|hooker|sex|killing|murder|accident|heist|collapse|explosion|raccoon|area codes|archdiocese|condominiums?|headquarters|college)\b/i;
// by hand: well-known places the words above miss, and places that no longer stand although their article reads as if they did
const KEEP=["Toronto Eaton Centre","Exhibition Place","Christie Pits","Don Valley Brick Works","St. Michael's Cathedral Basilica","University of Toronto St. George"],GONE=["Mutual Street Arena","Market Village","Kingswood Music Theatre","Hanlan's Point Amusement Park","Hanlan's Point Stadium","The Silver Dollar Room","The Matador Club","Temple Building (Toronto)","Grand Opera House (Toronto)","Sutton Place Hotel Toronto","Galleria Shopping Centre (Toronto)","Inn on the Park","Lakeshore Psychiatric Hospital","Exhibition Stadium","Rogers Stadium","Birchmount Hospital","Queen's Hotel, Toronto","Queen's Hotel (Toronto)","Dufferin Park Racetrack","Arcade Building","Arcade Building (Toronto)","Toronto Mechanics' Institute"];
const KIND=["railwaystation","adm1st","adm2nd","adm3rd","city","event","river"];
// descriptions and pictures first; reader numbers, the slow query, only for what is left after the filters
const ask=async(ids,p,put)=>{for(const c of chunk(ids,50)){let more={};do{const j=await q("en.wikipedia.org",{pageids:c.join("|"),...p,...more});for(const x of j.query.pages)put(P.get(x.pageid),x);more=j.continue}while(more)}};
const seen=o=>o.d!==undefined||o.f;
await ask([...P].filter(([,o])=>!seen(o)&&!BADT.test(o.t)&&!KIND.includes(o.k)).map(x=>x[0]),{prop:"pageimages|description",piprop:"thumbnail|name",pithumbsize:"960",pilimit:"50"},(o,p)=>{if(p.description)o.d=p.description;if(p.pageimage){o.f=p.pageimage;o.th=p.thumbnail?.source}});
let L=[...P.entries()].filter(([,o])=>o.f&&o.th?.includes("/commons/")&&!BADT.test(o.t)&&!BADD.test(o.d||"")&&!BADF.test(o.f)&&!KIND.includes(o.k)&&(KEEP.includes(o.t)||GOODD.test(o.d||"")&&!NOTD.test(o.d||"")&&!NOTT.test(o.t)&&!GONE.includes(o.t)));
console.log(L.length,"with a usable picture");
await ask(L.filter(([,o])=>o.v===undefined).map(x=>x[0]),{prop:"pageviews",pvipdays:"60"},(o,p)=>{if(p.pageviews)o.v=Object.values(p.pageviews).reduce((a,b)=>a+(b||0),0)});
L=L.map(x=>x[1]);
const LF=await credits(L.map(o=>o.f));
L=L.map(o=>{const c=LF.get(o.f.replace(/ /g,"_"));return c&&[o.t.replace(/,? \(?Toronto\)?$/,""),+o.ll[0].toFixed(5),+o.ll[1].toFixed(5),(o.d||"").slice(0,110),o.v||0,thumb(o.th),...c,o.f,o.t]}).filter(Boolean).sort((a,b)=>b[4]-a[4]);
// famous places whose article has no usable picture or location of its own: picked by hand from Commons
const EXTRA=[
 ["CN Tower",-79.3871,43.64257,"Communications and observation tower, 553 m tall","CN_Tower_from_Puente_de_Luz,_Toronto,_Ontario,_2025-08-25_01.jpg","CN Tower"],
 ["Rogers Centre",-79.38917,43.64139,"Sports stadium in Toronto, Canada","ON_-_Rogers_Centre_Toronto.jpg","Rogers Centre"],
 ["Distillery District",-79.35955,43.65031,"Historic district of former whisky distillery buildings","Distillery_District,_Trinity_Street_looking_north,_2026.jpg","Distillery District"]];
const EF=await credits(EXTRA.map(e=>e[4]));
for(const[n,x,y,d,file,wt]of EXTRA){const c=EF.get(file);if(!c){console.log("no open licence found for",file);continue}const h=crypto.createHash("md5").update(file).digest("hex"),e=encodeURIComponent(file);L=[[n,x,y,d,99999,`thumb/${h[0]}/${h.slice(0,2)}/${e}/960px-${e}`,...c,file,wt],...L.filter(o=>o[9]!==wt)]}
L=L.slice(0,450);
fs.writeFileSync(path.join(R,"tools/landmarks.json"),JSON.stringify(L).replace(/\],\[/g,"],\n["));
console.log(L.length,"landmarks kept");console.log(L.map(o=>o[0]+" ("+o[3].slice(0,38)+")").slice(0,170).join(" | "));
