// Generates the station, neighbourhood and index pages from data/*.  Run: node tools/build.mjs
import fs from "fs";import path from "path";import zlib from "zlib";import {fileURLToPath} from "url";
import * as W from "../assets/walk.js";import vm from "vm";import {make} from "./sections.mjs";import {growth} from "./growth.mjs";import {research} from "./research.mjs";
const R=path.join(path.dirname(fileURLToPath(import.meta.url)),".."),rd=f=>fs.readFileSync(path.join(R,f),"utf8");
// a figure with its label, a row of them, and the block that place.js turns into a map
const cards=a=>`<dl class="cds">${a.filter(x=>x&&x[1]!==null&&x[1]!==undefined&&x[1]!=="").map(([t,v,s])=>`<div><dt>${t}</dt><dd>${v}${s?`<small>${s}</small>`:""}</dd></div>`).join("")}</dl>`,tab=(id,t,h)=>`<section id="${id}" data-tab="${t}">${h}</section>`;
const pmap=(o,note)=>`<div class="mapbox"><div id="pmap"></div></div><script type="application/json" id="pdata">${JSON.stringify(o).replace(/</g,"\\u003c")}</script><p class="nt" id="ptip" role="status">${note}</p>`;
const TTCP=JSON.parse(fs.readFileSync(new URL("ttc-pages.json",import.meta.url),"utf8")),RIDE="https://cdn.ttc.ca/-/media/Project/TTC/DevProto/Documents/Home/Transparency-and-accountability/Subway-Ridership-20232024.pdf?rev=4424b4bf53e443bd85031beab56649b7";
const SITE="https://annish322.github.io/toronto-rapid-transit/",ASOF="December 24, 2026",VER="20261225m";
const raw=zlib.gunzipSync(fs.readFileSync(path.join(R,"data/streets.bin"))),N=W.parse(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length));
const D=JSON.parse(rd("data/places.json")),F=JSON.parse(rd("tools/site-facts.json")),src=rd("index.html"),con=n=>src.match(new RegExp(n+"=`([^`]*)`"))[1];
const {slug,metres:dist,SPEED,ends}=W,esc=s=>String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/"/g,"&quot;"),fmt=n=>Math.round(n).toLocaleString("en-CA"),pl=(n,a,b=a+"s")=>`${fmt(n)} ${n===1?a:b}`;
const LC={1:["#f2bd00","#141414"],2:["#009a4c","#fff"],4:["#b0358f","#fff"],5:["#ee7a17","#141414"],6:["#7d8790","#fff"]},bul=k=>`<i class="bul" style="--c:${LC[k][0]};--ci:${LC[k][1]}" aria-hidden="true">${k}</i>`;
const linesOf=n=>Object.keys(F.L).filter(k=>F.L[k].s.includes(n));
// planned stops: which project, and whether it counts as committed
const COMMIT=["Ontario Line","Yonge North Subway Extension","Scarborough Subway Extension","Eglinton Crosstown West Extension"],projOf=n=>(F.UP.find(u=>COMMIT.includes(u.n)&&u.s.includes(n))||{}).n;
D.ST.forEach(s=>{s.length=5;s.push(s[3]===0?linesOf(s[0]):s[3]===2?projOf(s[0])||"":"")});
fs.writeFileSync(path.join(R,"data/places.json"),JSON.stringify(D));
const cn=n=>{const i=src.search(new RegExp("\\b"+n+"=\\{")),a=src.indexOf("{",i);return JSON.parse(src.slice(a,src.indexOf("}",a)+1).replace(/([{,])(\w+):/g,'$1"$2":'))};
fs.writeFileSync(path.join(R,"data/rail.json"),JSON.stringify({ttc:cn("RAIL"),go:cn("GORAIL")}));

const CAT={g:["Supermarkets","supermarket"],p:["Pharmacies","pharmacy","pharmacies"],s:["Public schools","public school"],k:["Licensed child care centres","licensed child care centre"],l:["Libraries","library","libraries"],r:["Parks","park"],c:["City recreation sites","City recreation site"],h:["Acute care hospitals","acute care hospital"],u:["College and university sites","college or university site"],m:["Shopping centres","shopping centre"]};
const inR=(p,g)=>{let r=false;for(let i=0,j=g.length-1;i<g.length;j=i++)if((g[i][1]>p[1])!==(g[j][1]>p[1])&&p[0]<(g[j][0]-g[i][0])*(p[1]-g[i][1])/(g[j][1]-g[i][1])+g[i][0])r=!r;return r};
const find=(d,o,max)=>{const out={};for(const k in CAT)out[k]=(k==="r"?D.PK.map(p=>[p[0],W.toPark(d,p[4]),p]):D.PL[k].map(p=>[p[0],W.to(N,d,p.slice(3,6),o),p])).filter(p=>p[1]<=max).sort((a,b)=>a[1]-b[1]);
 out.r=out.r.filter((p,i,a)=>a.findIndex(q=>q[0]===p[0])===i);
 out.d=D.PL.d.map(p=>[p[0],W.to(N,d,p.slice(3,6),o),p]).filter(p=>p[1]<=max).sort((a,b)=>b[2][6]-a[2][6]);
 out.t=D.ST.map(s=>[s[0],Math.min(...s[4].map(e=>W.to(N,d,e,o))),s]).filter(s=>s[1]<=max).sort((a,b)=>a[1]-b[1]);
 const rt=new Set();D.SB.forEach(b=>{if(W.to(N,d,b.slice(2,5),o)<=Math.min(max,400))b.slice(5).forEach(r=>rt.add(r))});out.rt=[...rt].map(i=>D.RT[i]).sort((a,b)=>parseInt(a[0])-parseInt(b[0]));return out};

// ---- page shell ----
const LOGO=`<svg viewBox="0 0 34 34" aria-hidden="true"><rect width="34" height="34" rx="8" fill="#da291c"/><path d="M7 24 L13 12 L19 20 L27 8" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><circle cx="7" cy="24" r="2.6" fill="#fff"/><circle cx="27" cy="8" r="2.6" fill="#fff"/></svg>`;
// Six sections. The second row lists the pages inside the open one. index.html gets the same two rows further down.
const NAV=[
 ["Explore","#area",[["Neighbourhood explorer","#area"],["3D city","#home"],["Network map","#explore"],["Trip explorer","#explore/trip"],["Compare places","compare/"]]],
 ["Stations","stations/",[["All stations","stations/"],["Compare stations","compare/#s="]]],
 ["Neighbourhoods","neighbourhoods/",[["All neighbourhoods","neighbourhoods/"],["Compare neighbourhoods","compare/#n="]]],
 ["Development","development/",[["Project database","development/"],["Homes by station","stations/#homes"],["Homes by neighbourhood","neighbourhoods/#homes"]]],
 ["Infrastructure","infrastructure/",[["All projects","infrastructure/"],["Subway","infrastructure/#subway"],["Light rail","infrastructure/#lrt"],["GO Transit","infrastructure/#go"],["Station renovations","infrastructure/#station"]]],
 ["Research","research/",[["Overview","research/"],["Travel-time map","research/travel-time.html"],["Then and now","research/then-and-now.html"],["Timeline","research/timeline.html"],["Field guides","guides/"],["Findings","research/findings.html"],["Monthly update","updates/"],["Rank station areas","#business"],["Stories","#discover"],["Sources and methods","#about"]]]];
const navH=(up,sec,url)=>`<nav id="nav" aria-label="Main">${NAV.map(([t,h])=>`<a href="${up}${h}" data-sec="${t}"${sec===t?' aria-current="page"':""}>${t}</a>`).join("")}</nav>`;
const subH=(up,sec,url)=>{const n=NAV.find(x=>x[0]===sec);return n?`<nav class="sub" aria-label="${sec}">${n[2].map(([t,h])=>`<a href="${up}${h}"${h===url?' aria-current="page"':""}>${t}</a>`).join("")}</nav>`:""};
const FOOT=src.match(/<footer class="foot">[\s\S]*?<\/footer>/)[0]; // the same footer as index.html
// search results show about 160 characters, so stop at the last full sentence that fits
export const clip=s=>{if(s.length<=165)return s;const i=s.slice(0,165).lastIndexOf(". ");return i>60?s.slice(0,i+1):s.slice(0,s.lastIndexOf(" ",158)).replace(/[,;:]$/,"")+"…"};
export const shell=(o)=>{o.desc=clip(o.desc);const up=o.url?"../".repeat(o.url.split("/").length-1):"./";
return `<!DOCTYPE html>
<html lang="en-CA">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(o.title)}</title>
<style>@media(prefers-reduced-motion:no-preference){@view-transition{navigation:auto}}</style>
<meta name="description" content="${esc(o.desc)}">
<link rel="canonical" href="${SITE}${o.url}">
<meta property="og:title" content="${esc(o.title)}"><meta property="og:description" content="${esc(o.desc)}"><meta property="og:type" content="website"><meta property="og:url" content="${SITE}${o.url}"><meta property="og:image" content="${SITE}assets/share.jpg"><meta name="twitter:card" content="summary_large_image">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Instrument+Sans:wght@400;500;600;700&family=Jost:wght@500;600&display=swap" rel="stylesheet">
<link rel="stylesheet" href="${up}assets/site.css?v=${VER}">${o.head||""}
<link rel="stylesheet" href="${up}assets/motion.css?v=${VER}">
${o.ld?`<script type="application/ld+json">${JSON.stringify(o.ld).replace(/</g,"\\u003c")}</script>`:""}
</head>
<body>
<header class="top"><a class="brand" href="${up}">${LOGO}<span>Toronto Rapid<br>Transit Explorer</span></a>${navH(up,o.nav,o.url)}<div class="hs"><input id="hq" type="text" role="combobox" aria-label="Search stations, places, addresses and projects" aria-expanded="false" aria-controls="hq-l" autocomplete="off" spellcheck="false" placeholder="Search the city"><ul class="srl" id="hq-l" role="listbox" hidden></ul></div></header>${subH(up,o.nav,o.url)}
${o.body}
<script type="module" src="${up}assets/search.js?v=${VER}"></script><script type="module" src="${up}assets/motion.js?v=${VER}"></script>${o.js?`<script type="module" src="${up}assets/${o.js}.js?v=${VER}"></script>`:""}
${o.bare?"":`<section class="ft" aria-label="Sources"><div><p>${o.src||""} Contains information licensed under the Open Government Licence – Toronto. Supermarkets, pharmacies, shopping centres, hospitals and some station entrances: © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>. Data retrieved ${ASOF}.</p></div></section>${FOOT.replace(/href="(?!https?:)/g,'href="'+up)}`}
</body>
</html>
`};
const pages=[];
const write=(url,html)=>{const f=path.join(R,url.endsWith("/")?url+"index.html":url);fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,html);pages.push(url)};
const crumbs=(a)=>({"@type":"BreadcrumbList",itemListElement:a.map(([n,u],i)=>({"@type":"ListItem",position:i+1,name:n,item:SITE+u}))});
const KEY=t=>`<ul class="key"><li><i style="background:var(--b1)"></i>5 minutes</li><li><i style="background:var(--b2)"></i>10</li><li><i style="background:var(--b3)"></i>15${t}</li></ul>`;
// svg helpers: metres from the top-left of a box
const pth=(ls,ox,oy)=>ls.map(l=>{let px,py;return l.map((p,i)=>{const x=Math.round((p[0]-ox)*W.KX),y=Math.round((oy-p[1])*W.KY),r=i?`${i===1?"l":" "}${x-px} ${y-py}`:`M${x} ${y}`;px=x;py=y;return r}).join("")}).join("");
const HOW=`Walking times follow the City’s pedestrian network at 4.8 km/h. They leave out hills, waits at signals and time inside stations.`;

// ---- neighbourhood facts ----
const keyH=n=>SAN.has(n)?n+" neighbourhood":n,SAN=new Set([...con("SA").split(";"),...con("GOXY").split(";")].map(r=>r.split("|")[0]));
const census={};con("HOODS").split(";").forEach(r=>{const a=r.split("|");census[a[0]]={pop:+a[1],inc:+a[2],rent:+a[3],tr:+a[4],km:+a[5]}});
const HB=D.HB.map(([n,code,ring])=>({n,ring,slug:slug(n),c:census[n]||Object.entries(census).find(([k])=>slug(k)===slug(n))?.[1]}));
if(HB.some(h=>!h.c))throw new Error("no census for "+HB.filter(h=>!h.c).map(h=>h.n));
const hoodAt=p=>HB.find(h=>inR(p,h.ring));
const seedPL=k=>D.PL[k].flatMap(p=>ends(N,p.slice(3,6))),stn=f=>D.ST.filter(f).flatMap(s=>s[4].flatMap(e=>ends(N,e)));
const FLD={t:W.reach(N,stn(s=>s[3]===0),1200),t2:W.reach(N,stn(s=>s[3]===0||(s[3]===2&&s[5])),1200)};
for(const k of "gpsklc")FLD[k]=W.reach(N,seedPL(k),1200);FLD.r=W.reach(N,D.PK.flatMap(p=>p[4].map(i=>[i,0])),1200);
HB.forEach(h=>{h.nodes=[]});for(let i=0;i<N.n;i++){const h=hoodAt([N.x[i],N.y[i]]);if(h)h.nodes.push(i)}
const SHARE=["t","t2","g","p","s","k","l","c","r"];
HB.forEach(h=>{h.sh={};for(const k of SHARE)h.sh[k]=h.nodes.length?100*h.nodes.filter(i=>FLD[k][i]<=800).length/h.nodes.length:0;
 h.in={};for(const k in CAT)if(k!=="r")h.in[k]=D.PL[k].filter(p=>inR([p[1],p[2]],h.ring)).map(p=>p[0]);
 h.in.r=[...new Set(D.PK.filter(p=>inR([p[1],p[2]],h.ring)&&!/^trca lands/i.test(p[0])).sort((a,b)=>b[3]-a[3]).map(p=>p[0]))];
 h.dev=D.PL.d.filter(p=>inR([p[1],p[2]],h.ring)).sort((a,b)=>b[6]-a[6]);h.homes=h.dev.reduce((s,p)=>s+p[6],0);
 h.st=D.ST.filter(s=>inR([s[1],s[2]],h.ring))});
const rank=(k)=>{const v=HB.map(k).sort((a,b)=>b-a);return h=>v.indexOf(k(h))+1};
const RK=Object.fromEntries(SHARE.map(k=>[k,rank(h=>h.sh[k])]));RK.homes=rank(h=>h.homes);
const pc=x=>x>0&&x<1?"under 1%":x<100&&x>99?"over 99%":Math.round(x)+"%";
const E1=[];for(let e=0;e<N.m;e++)E1.push(e);
const SLN={t:"A subway or LRT stop",g:"A supermarket",p:"A pharmacy",s:"A public school",k:"A licensed child care centre",l:"A public library",r:"A park",c:"A City recreation site"};
const ord=n=>n+(["th","st","nd","rd"][(n%100>>3^1&&n%10)]||"th");
const and=a=>a.length<2?a.join(""):a.slice(0,-1).join(", ")+" and "+a[a.length-1];
const DEVN=`Homes come from the City’s Development Pipeline, which counts each unit once. Many proposals change or are never built.`;
const near=(h)=>{const xs=h.ring.map(p=>p[0]),ys=h.ring.map(p=>p[1]);return[(Math.min(...xs)+Math.max(...xs))/2,(Math.min(...ys)+Math.max(...ys))/2]};HB.forEach(h=>h.mid=near(h));

const X=make({R,D,N,F,HB,LC,src,VER,shell,write,crumbs,esc,fmt,pl,and,pc,ord,bul,linesOf,hoodAt,HOW,ASOF});
const Z=research({R,D,N,F,HB,X,src,shell,write,crumbs,esc,fmt,pl,and,pc,ord,bul,linesOf,hoodAt,cards,CAT,RK});X.hook.effect=Z.effect;X.hook.extra=Z.extra;

for(const h of HB){
 const xs=h.ring.map(p=>p[0]),ys=h.ring.map(p=>p[1]),x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys),w=(x1-x0)*W.KX,H=(y1-y0)*W.KY,set=new Set(h.nodes),k=Math.max(w,H)/2400;
 const b=[[],[],[],[]];for(const e of E1){const A=N.a[e],B=N.b[e];if(!set.has(A)&&!set.has(B))continue;const m=(FLD.t[A]+FLD.t[B])/2;b[m<=400?1:m<=800?2:m<=1200?3:0].push(W.line(N,e))}
 const dots=D.ST.filter(s=>(s[3]===0||(s[3]===2&&s[5]))&&s[1]>x0-150&&s[1]<x1+150&&s[2]>y0-150&&s[2]<y1+150).map(s=>`<circle class="${s[3]?"pl":""}" cx="${Math.round((s[1]-x0)*W.KX)}" cy="${Math.round((y1-s[2])*W.KY)}" r="${(34*k).toFixed(0)}" style="stroke-width:${(12*k).toFixed(0)}"><title>${esc(s[0])}${s[3]?" (planned)":""}</title></circle>`).join("");
 const pad=80*k,sw=(c,v)=>`class="${c}" style="stroke-width:${Math.max(2,v*k).toFixed(1)}"`;
 const svg=`<svg viewBox="${-pad|0} ${-pad|0} ${w+2*pad|0} ${H+2*pad|0}" role="img" aria-label="Map of streets in ${esc(h.n)}, coloured by walking time to the nearest subway or LRT stop"><path ${sw("s0",5)} d="${pth(b[0],x0,y1)}"/><path ${sw("s3",8)} d="${pth(b[3],x0,y1)}"/><path ${sw("s2",10)} d="${pth(b[2],x0,y1)}"/><path ${sw("s1",12)} d="${pth(b[1],x0,y1)}"/><path ${sw("o",7)} d="${pth([h.ring],x0,y1)}"/>${dots}</svg>`;
 const lms=X.hoodLm(h),hx=X.hood(h),st=h.st.filter(s=>s[3]===0),pn=h.st.filter(s=>s[3]===2&&s[5]),go=h.st.filter(s=>s[3]===1),gain=h.sh.t2-h.sh.t,url=`neighbourhoods/${h.slug}.html`,c=h.c;
 const nb=[...HB].filter(q=>q!==h).sort((a,b)=>dist(a.mid,h.mid)-dist(b.mid,h.mid)).slice(0,6);
 const lead=`${h.sh.t>=99.95?"All of":pc(h.sh.t)[0].toUpperCase()+pc(h.sh.t).slice(1)+" of"} ${h.n} is within a 10-minute walk of a subway or LRT stop`.replace("0% of "+h.n+" is within","No part of "+h.n+" is within");
 const t2=gain>=1?` Lines now under construction would raise that to about ${pc(h.sh.t2)}.`:"";
 const list=(k)=>h.in[k].length?`<h3>${CAT[k][0]} (${h.in[k].length})</h3><ul class="cols">${[...h.in[k]].sort((a,b)=>k==="r"?0:a.localeCompare(b)).slice(0,k==="r"?12:40).map(n=>`<li>${esc(n)}</li>`).join("")}</ul>${h.in[k].length>(k==="r"?12:40)?`<p class="nt">Showing ${k==="r"?"the 12 largest":"the first 40"}.</p>`:""}`:"";
 write(url,shell({url,nav:"Neighbourhoods",title:`${h.n}, Toronto: transit, amenities, new homes`,desc:`${lead}. ${pl(h.in.g.length,"supermarket")}, ${pl(h.in.s.length,"public school")} and ${fmt(h.homes)} proposed homes, mapped from City of Toronto data.`,
 ld:{"@context":"https://schema.org","@graph":[crumbs([["Home",""],["Neighbourhoods","neighbourhoods/"],[h.n,url]]),{"@type":"Place",name:h.n+", Toronto",url:SITE+url,geo:{"@type":"GeoCoordinates",latitude:+W.lonlat(...h.mid)[1].toFixed(5),longitude:+W.lonlat(...h.mid)[0].toFixed(5)}}]},
 src:"Walking network, neighbourhood boundaries, 2021 census profiles, schools, child care, libraries, parks, recreation sites and development records: City of Toronto Open Data.",
js:"place",
  body:`<main class="pg pl"><p class="crumb"><a href="../">Home</a> / <a href="./">Neighbourhoods</a> / ${esc(h.n)}</p>
${Z.hero(h)}
<div class="pt1"><h1>${esc(h.n)}</h1><p class="dek">${esc(Z.about(h))}</p>
<div class="acts"><a class="btn" href="../#area/${encodeURIComponent(keyH(h.n))}">Explore on foot</a><a class="btn alt" href="../#report/${encodeURIComponent(keyH(h.n))}">Area report (PDF)</a><a class="btn alt" href="../#home/${encodeURIComponent(h.n)}">See it in 3D</a><a class="btn alt" href="../compare/#n=${h.slug}">Compare with others</a></div></div>
<div id="tabs" class="tabs" hidden></div>
${tab("overview","Overview",`${Z.score(h)}<h2>Photos</h2>${Z.gallery(h)}<div class="duo"><div><h2>The area</h2>${pmap({n:h.n,ll:W.lonlat(...h.mid).map(x=>+x.toFixed(5)),ring:h.ring.map(p=>W.lonlat(...p).map(x=>+x.toFixed(5))),lm:lms.map(x=>x[0]),dev:X.HK.get(h).dev.filter(([r])=>r[3]<2&&r[4]).sort((a,b)=>b[0][4]-a[0][4]).slice(0,60).map(([r])=>[r[0],r[4],r[5],r[3],0,r[11],...W.lonlat(r[1],r[2]).map(x=>+x.toFixed(5))])},"Red outline: the neighbourhood. Gold: landmarks. Purple: proposed homes, filled once approved. Choose a dot to see what it is.")}</div><div>${h.in.r.length?`<h2>Parks</h2><p>The largest: ${h.in.r.slice(0,6).map(esc).join(", ")}.${h.in.c.length?` The City also runs ${pl(h.in.c.length,"recreation site")} here.`:""}</p>`:""}${lms.length?`<h2>Landmarks</h2><ul class="lmt">${lms.map(([i])=>X.LM[i]).map(l=>`<li><a href="https://en.wikipedia.org/wiki/${encodeURIComponent(l[9])}">${esc(l[0])}</a>${l[3]?`<span>${esc(l[3])}</span>`:""}</li>`).join("")}</ul>`:""}</div></div>${Z.near(h,nb)}`)}
${tab("transit","Transit",`<p>${esc(lead)}.${t2}</p><h2>Stations</h2>${st.length?`<ul class="cols">${st.map(s=>`<li>${s[5].map(bul).join("")}<a href="../stations/${slug(s[0])}.html">${esc(s[0])}</a></li>`).join("")}</ul>`:(()=>{const n=D.ST.filter(s=>s[3]===0).map(s=>[s,dist([s[1],s[2]],h.mid)]).sort((a,b)=>a[1]-b[1])[0][0];return `<p>There is no subway or LRT stop inside the boundary. The closest to the middle of the neighbourhood is <a href="../stations/${slug(n[0])}.html">${esc(n[0])}</a>.</p>`})()}
${go.length?`<p>GO Transit: ${go.map(s=>esc(s[0].replace(/ GO$/,""))).join(", ")}.</p>`:""}${pn.length?`<p>Under construction here: ${pn.map(s=>`${esc(s[0])} (${esc(s[5])})`).join(", ")}. <a href="../infrastructure/">See project status</a></p>`:""}
${Z.access(h)}
${hx.infra}
<div class="duo"><figure class="wm">${svg}<figcaption>${KEY(" to a subway or LRT stop")}Grey streets are more than 15 minutes away.${pn.length||dots.includes('"pl"')?" Dashed circles are stops under construction, placed at the nearest intersection.":""}</figcaption></figure>
<div><h2 style="margin-top:0">Within a 10-minute walk</h2><table><thead><tr><th>Share of the area close to</th><th></th><th class="n">Share</th><th class="n">Rank of 158</th></tr></thead><tbody>${Object.entries(SLN).map(([k,t])=>`<tr><th scope="row">${t}</th><td><span class="meter"><i style="width:${h.sh[k].toFixed(0)}%"></i>${k==="t"&&gain>=1?`<b style="left:${h.sh.t.toFixed(0)}%;width:${gain.toFixed(0)}%"></b>`:""}</span></td><td class="n">${pc(h.sh[k])}</td><td class="n">${ord(RK[k](h))}</td></tr>`).join("")}</tbody></table>
<p class="nt">Share of street corners and street ends, not of residents. ${HOW} Places outside Toronto’s boundary are not counted.${gain>=1?" The striped part is what lines under construction would add.":""}</p></div></div>`)}
${tab("development","Homes and development",Z.housing(h)+hx.dev)}
${tab("people","People and places",`<h2>Who lives here</h2><dl class="facts"><div><dt>Residents</dt><dd>${fmt(c.pop)}</dd></div><div><dt>People per km²</dt><dd>${fmt(c.pop/c.km)}</dd></div><div><dt>Median household income, 2020</dt><dd>$${fmt(c.inc)}</dd></div><div><dt>Households that rent</dt><dd>${c.rent}%</dd></div><div><dt>Commuters who use transit</dt><dd>${c.tr}%</dd></div>${hx.who.map(([a,b])=>`<div><dt>${a}</dt><dd>${b}</dd></div>`).join("")}</dl><p class="nt">2021 census. Many people worked from home when it was taken, so transit use was lower than usual.</p>
${Z.people(h)}
${hx.shops}
<h2>What is here</h2>${["g","p","s","k","l","c","h","u","m","r"].map(list).join("")}`)}
${tab("history","Then and now",Z.history(h))}</main>`}))}

// ---- station pages ----
const all=[...new Set(Object.values(F.L).flatMap(l=>l.s))],SAR=Object.fromEntries(con("SA").split(";").map(r=>{const a=r.split("|");return[a[0],a]}));
const OPEN=(k,n)=>{const o=F.OP[k+"|"+n];return o?`Line ${k} opened here in ${o[0]} as part of ${o[1]}.`:k==="5"?"Line 5 opened here on February 8, 2026.":k==="6"?"Line 6 opened here on December 7, 2025.":""};
const strip=h=>String(h||"").replace(/<[^>]+>/g,"");
const SR=[],INFO=new Map(),PG=[];let XD={};
for(const n of all){const s=D.ST.find(q=>q[0]===n&&q[3]===0),a=SAR[n],ls=linesOf(n),url=`stations/${slug(n)}.html`,full=n==="Vaughan MC"?"Vaughan Metropolitan Centre":n,p=W.grid(+a[2],+a[1]);
 let walk="",trans="",desc,lead;const sx=X.station(n,s,ls,full);const h=s&&hoodAt(p);
 const facts=(F.NF[n]||[]).map(x=>`<li>${x}</li>`).join(""),form=[...new Set(ls.map(k=>F.FORM[k+"|"+n]).filter(Boolean))];
 if(s){const seeds=s[4].flatMap(e=>ends(N,e)),d=W.reach(N,seeds,1200),q=find(d,s[4],1200),B=W.streets(N,d,[400,800,1200],s[4]),ox=p[0]-1250/W.KX,oy=p[1]+1250/W.KY,bg=[];
  for(const e of E1){const A=N.a[e];if(Math.abs(N.x[A]-p[0])*W.KX<1230&&Math.abs(N.y[A]-p[1])*W.KY<1230)bg.push(W.line(N,e))}
  const n10=k=>q[k].filter(x=>x[1]<=800).length,h10=q.d.filter(x=>x[1]<=800),hs=h10.reduce((t,x)=>t+x[2][6],0);
  INFO.set(n,{rts:q.rt,tt:[],rt:q.rt.length,go:q.t.filter(x=>x[2][3]===1).map(x=>[x[0].replace(/ GO$/,""),W.mins(x[1])]),am:Object.fromEntries(Object.keys(CAT).map(k=>[k,n10(k)]))});
  SR.push([n,ls,n10("g"),n10("s"),n10("r"),hs,F.RD[n]||0]);
  lead=`Within a 10-minute walk of ${full} station there ${n10("g")===1?"is":"are"} ${and([pl(n10("g"),"supermarket"),pl(n10("s"),"public school"),pl(n10("r"),"park")])}`+(hs?`, and the City’s pipeline has ${pl(hs,"proposed home")}`:"");
  desc=lead+". Real walking routes, with nearest places and new developments.";
  walk=`<div class="duo"><figure class="wm"><svg viewBox="0 0 2500 2500" role="img" aria-label="Map of the streets you can reach on foot from ${esc(full)} station in 5, 10 and 15 minutes"><path class="s0" d="${pth(bg,ox,oy)}"/><path class="s3" d="${pth(B[2],ox,oy)}"/><path class="s2" d="${pth(B[1],ox,oy)}"/><path class="s1" d="${pth(B[0],ox,oy)}"/>${s[4].map(e=>{const l=W.line(N,e[0]);let T=0,r=l[0];const L=[];for(let i=1;i<l.length;i++)L.push(dist(l[i-1],l[i]));const g=L.reduce((x,y)=>x+y,0)*e[1]/255;for(let i=1;i<l.length;i++){if(T+L[i-1]>=g){const f=(g-T)/(L[i-1]||1);r=[l[i-1][0]+(l[i][0]-l[i-1][0])*f,l[i-1][1]+(l[i][1]-l[i-1][1])*f];break}T+=L[i-1]}return `<circle cx="${Math.round((r[0]-ox)*W.KX)}" cy="${Math.round((oy-r[1])*W.KY)}" r="22"/>`}).join("")}</svg><figcaption>${KEY(" minutes on foot")}${s[4].length>1?`Measured from ${s[4].length} mapped entrances, shown as circles.`:"Measured from the circle, the station’s mapped point."}</figcaption></figure>
<div><h2 style="margin-top:0">What you can walk to</h2><table><thead><tr><th></th><th class="n">10 min</th><th class="n">15 min</th><th>Closest</th></tr></thead><tbody>${Object.keys(CAT).map(k=>`<tr><th scope="row">${CAT[k][0]}</th><td class="n">${n10(k)}</td><td class="n">${q[k].length}</td><td>${q[k][0]?`${esc(q[k][0][0])}, ${W.mins(q[k][0][1])} min`:"None within 15 min"}</td></tr>`).join("")}</tbody></table><p class="nt">${HOW}</p></div></div>`;trans=`<h2>Transit connections</h2>${(()=>{const o=q.t.filter(x=>x[2]!==s&&x[2][3]===0),g=q.t.filter(x=>x[2][3]===1),f=q.t.filter(x=>x[2][3]===2&&x[2][5]);return (o.length?`<p>Other subway and LRT stops within 15 minutes on foot: ${o.map(x=>`<a href="${slug(x[0])}.html">${esc(x[0])}</a> (${W.mins(x[1])} min)`).join(", ")}.</p>`:"")+(g.length?`<p>GO Transit: ${g.map(x=>`${esc(x[0].replace(/ GO$/,""))} (${W.mins(x[1])} min)`).join(", ")}.</p>`:"")+(f.length?`<p>Under construction nearby: ${f.map(x=>`${esc(x[0])} on the ${esc(x[2][5])}, about ${W.mins(x[1])} min`).join("; ")}. <a href="../infrastructure/">Project status</a></p>`:"")})()}${q.rt.length?`<p>TTC routes that stop within 5 minutes on weekdays:</p><div class="rt">${q.rt.map(r=>`<span${r[2]===0?' class="car"':""} title="${esc(r[1])}">${r[0]}</span>`).join("")}</div><p class="nt">Red outlines are streetcars. From the TTC schedule for December 20, 2026 to January 2, 2027. Night routes are left out.</p>`:""}`}
 else{lead=`${full} station is in Vaughan, outside the area covered by Toronto’s walking and amenity data`;desc=`${full} station on Line 1: opening date, design and facts. The station is in Vaughan, north of Toronto.`;SR.push([n,ls,null,null,null,null,F.RD[n]||0])}
 const wt=F.WT[n]||n.replace(/^St /,"St. ").replace(/’/g,"'")+" station",lrt=ls.every(k=>k==="5"||k==="6");
 const prev=ls.map(k=>{const z=F.L[k].s,i=z.indexOf(n);return [k,z[i-1],z[i+1]]});
  const q0=INFO.get(n),hs0=s?SR[SR.length-1][5]:0;PG.push(()=>write(url,shell({url,nav:"Stations",title:`${full} ${lrt?"stop":"station"}: connections, history and what is nearby`,desc,
 ld:{"@context":"https://schema.org","@graph":[crumbs([["Home",""],["Stations","stations/"],[full,url]]),{"@type":"TrainStation",name:full+" station",url:SITE+url,geo:{"@type":"GeoCoordinates",latitude:+a[1],longitude:+a[2]}}]},
 src:"Walking network, schools, child care, libraries, parks, recreation sites, TTC schedules and development records: City of Toronto Open Data.",
 js:"place",
  body:`<main class="pg pl"><p class="crumb"><a href="../">Home</a> / <a href="./">Stations</a> / ${esc(full)}</p>
${X.shot(X.PHOTO[n],{eager:1,alt:full+" station"})}
<div class="pt1"><h1>${esc(full)}</h1><p>${ls.map(k=>bul(k)+`Line ${k}`).join(" &nbsp; ")}${h?` &nbsp; in <a href="../neighbourhoods/${h.slug}.html">${esc(h.n)}</a>`:" &nbsp; in Vaughan"}</p><p class="dek">${esc(lead)}.</p>
<div class="acts">${s?`<a class="btn" href="../#area/${encodeURIComponent(n)}">Explore the neighbourhood</a><a class="btn alt" href="../#report/${encodeURIComponent(n)}">Area report (PDF)</a>`:""}<a class="btn alt" href="../#explore/${encodeURIComponent(n)}">Live departures and map</a><a class="btn alt" href="../#home/${encodeURIComponent(n+" station")}">See it in 3D</a>${s?`<a class="btn alt" href="../compare/#s=${encodeURIComponent(n)}">Compare</a>`:""}</div></div>
${cards([["Weekday uses",F.RD[n]?fmt(F.RD[n]):null,`<a href="${RIDE}">TTC, 2023–2024</a>`],["Opened",[...new Set(ls.map(k=>(F.OP[k+"|"+n]||[k==="5"?2026:k==="6"?2025:""])[0]))].filter(Boolean).join(", ")],["Step-free access",sx.step],["Lines",ls.length>1?ls.join(" and "):ls[0]],["Bus and streetcar routes",q0?String(q0.rt):null,"within 5 minutes on foot"],["GO Transit",q0?.go.length?`${q0.go[0][1]} min walk`:null,q0?.go.length?esc(q0.go[0][0])+" GO":""],["UP Express",XD[n]?.up?"Yes":null,"to Pearson Airport"],["Homes proposed",hs0?fmt(hs0):null,"within 10 minutes on foot"]])}
<div id="tabs" class="tabs" hidden></div>
${tab("overview","Overview",`<div class="duo"><div><h2>Where it is</h2>${pmap({n:full,ll:XD[n].ll,lm:XD[n].lm.map(x=>x[0]),dev:s?XD[n].dev:[]},"Gold: landmarks. Purple: proposed homes, filled once approved. Choose a dot to see what it is.")}</div><div><h2>Facts about the ${lrt?"stop":"station"}</h2><p>${ls.map(k=>OPEN(k,n)).join(" ")}${form.length?` Layout: ${form.map(f=>f[0].toLowerCase()+f.slice(1)).join("; ")}.`:""}${F.RD[n]?` The TTC counted about ${fmt(F.RD[n])} uses on an average weekday in 2023–2024.`:""}</p>${facts?`<ul>${facts}</ul>`:""}${lrt?"":`<p class="nt">Facts checked against <a href="https://en.wikipedia.org/wiki/${encodeURIComponent(wt.replace(/ /g,"_"))}">Wikipedia: ${esc(wt)}</a> in December 2026.</p>`}
<h2>Official pages</h2><ul>${TTCP[n]?`<li><a href="https://www.ttc.ca/subway-stations/${TTCP[n]}">TTC: ${esc(full)}</a></li>`:""}${q0?.go.length?`<li><a href="https://www.gotransit.com/en/find-a-station-or-stop">GO Transit: find a station</a></li>`:""}<li><a href="https://www.ttc.ca/service-alerts">TTC: service alerts</a></li></ul></div></div>
${sx.inside}
${sx.facilities}
${sx.history}`)}
${tab("transit","Transit Connections",`${trans}${XD[n]?.up?`<p>UP Express trains to Pearson Airport stop here or a short walk away.</p>`:""}
<h2>Next stops</h2><ul>${prev.map(([k,x,y])=>`<li>${bul(k)}${[x,y].filter(Boolean).map(z=>`<a href="${slug(z)}.html">${esc(z)}</a>`).join(" and ")}</li>`).join("")}</ul>
${sx.infra}`)}
${s?tab("neighbourhood","Neighbourhood",`${XD[n].lm.length?`<h2>Nearby landmarks</h2>${X.lmCards(XD[n].lm)}`:""}<h2>On foot</h2>${walk}
${sx.shops}${h?`<p><a href="../neighbourhoods/${h.slug}.html">More about ${esc(h.n)}</a></p>`:""}`):""}
${s?tab("development","Developments",sx.dev):""}</main>`})))}
for(const s of D.ST.filter(s=>s[3]===1)){const q=find(W.reach(N,s[4].flatMap(e=>ends(N,e)),1200),s[4],1200);INFO.set(s[0],{rts:q.rt,go:[],tt:q.t.filter(x=>x[2][3]===0).map(x=>[x[0],W.mins(x[1])])})}
XD=X.exploreData(n=>INFO.get(n));PG.forEach(f=>f())

// ---- index pages ----
const SORT=`<script>document.querySelectorAll("table[data-s] th button").forEach(b=>b.onclick=()=>{const th=b.closest("th"),t=th.closest("table"),i=th.cellIndex,d=th.getAttribute("aria-sort")==="descending"?1:-1;t.querySelectorAll("th").forEach(x=>x.removeAttribute("aria-sort"));th.setAttribute("aria-sort",d<0?"descending":"ascending");const v=r=>{const c=r.cells[i];return c.dataset.v!==undefined?+c.dataset.v:c.textContent};[...t.tBodies[0].rows].sort((x,y)=>{const p=v(x),q=v(y);return typeof p==="string"?-d*p.localeCompare(q):d*(p-q)}).forEach(r=>t.tBodies[0].append(r))});const hs=()=>{if(location.hash==="#homes"){const b=[...document.querySelectorAll("table[data-s] th button")].pop();if(b.closest("th").getAttribute("aria-sort")!=="descending")b.click()}};hs();addEventListener("hashchange",hs)</script>`;
const thb=(t,c="",s="")=>`<th scope="col"${c?` class="${c}"`:""}${s}><button type="button" class="sort">${t}</button></th>`,num=(v,t)=>`<td class="n" data-v="${v===null?-1:(+v).toFixed(2)}">${v===null?"no data":t}</td>`;
write("neighbourhoods/",shell({url:"neighbourhoods/",nav:"Neighbourhoods",title:"Toronto neighbourhoods ranked by transit and walking access",desc:"All 158 Toronto neighbourhoods compared: how much of each is a 10-minute walk from the subway or LRT today, what planned lines would change, and how many homes are proposed.",
 ld:{"@context":"https://schema.org",...crumbs([["Home",""],["Neighbourhoods","neighbourhoods/"]])},src:"Walking network, neighbourhood boundaries and development records: City of Toronto Open Data.",
 body:`<main class="pg"><p class="crumb"><a href="../">Home</a> / Neighbourhoods</p><h1>Which neighbourhoods are close to rapid transit?</h1><p class="dek">All 158 Toronto neighbourhoods, by the share of each that is within a 10-minute walk of a subway or LRT stop. Choose a column to sort by it.</p>
<div class="wide"><table data-s><thead><tr>${thb("Neighbourhood")}${thb("Near rapid transit today","n",' aria-sort="descending"')}${thb("With lines being built","n")}${thb("Change, points","n")}${thb("Near a supermarket","n")}${thb("Homes proposed","n")}</tr></thead><tbody>${[...HB].sort((a,b)=>b.sh.t-a.sh.t||b.sh.t2-a.sh.t2||a.n.localeCompare(b.n)).map(h=>`<tr><th scope="row"><a href="${h.slug}.html">${esc(h.n)}</a></th>${num(h.sh.t,pc(h.sh.t))}${num(h.sh.t2,pc(h.sh.t2))}${num(h.sh.t2-h.sh.t,h.sh.t2-h.sh.t>=.5?"+"+Math.round(h.sh.t2-h.sh.t):"0")}${num(h.sh.g,pc(h.sh.g))}${num(h.homes,fmt(h.homes))}</tr>`).join("")}</tbody></table></div>
<h2>How this is measured</h2><p>Shares count street corners and street ends, not residents. ${HOW}</p><p>Lines being built are the Ontario Line, the Scarborough and Yonge North subway extensions and the Eglinton Crosstown West Extension, <a href="https://www.toronto.ca/city-government/accountability-operations-customer-service/city-administration/for-your-information-toronto/start-of-council-term-briefing/council-briefing-note-transit-network-expansion-projects/">all under construction as of November 2026</a>. Their stops are placed at the nearest intersection, so those figures are approximate. East Harbour and the planned stops north of Steeles are left out because their exact locations were not available. Waterfront and Sheppard proposals are not included.</p><p>${DEVN} A few City records had no usable location and are not in the neighbourhood totals.</p></main>${SORT}`}));
write("stations/",shell({url:"stations/",nav:"Stations",title:"Every TTC subway and LRT station, and what is around it",desc:"All 109 TTC subway and LRT stations and stops, with supermarkets, schools, parks and proposed homes within a 10-minute walk of each.",ld:{"@context":"https://schema.org",...crumbs([["Home",""],["Stations","stations/"]])},src:"Walking network, schools, parks and development records: City of Toronto Open Data.",
 body:`<main class="pg"><p class="crumb"><a href="../">Home</a> / Stations</p><h1>Every station, and what is around it</h1><p class="dek">Counts are for a 10-minute walk along real streets. Choose a column to sort by it.</p><div class="wide"><table data-s><thead><tr>${thb("Station",""," aria-sort=\"ascending\"")}<th scope="col">Lines</th>${thb("Weekday uses","n")}${thb("Supermarkets","n")}${thb("Public schools","n")}${thb("Parks","n")}${thb("Homes proposed","n")}</tr></thead><tbody>${SR.sort((a,b)=>a[0].localeCompare(b[0])).map(r=>`<tr><th scope="row"><a href="${slug(r[0])}.html">${esc(r[0])}</a></th><td>${r[1].map(bul).join("")}<span style="position:absolute;clip-path:inset(50%)">${r[1].map(k=>"Line "+k).join(", ")}</span></td>${num(r[6]||null,fmt(r[6]))}${r.slice(2,6).map(v=>num(v,fmt(v||0))).join("")}</tr>`).join("")}</tbody></table></div><p class="nt">Weekday uses are the TTC’s 2023–2024 averages. Lines 5 and 6 opened later, so they have none yet. ${HOW}</p></main>${SORT}`}));
X.infraPages();X.devPage(Z.PM);X.researchPage(X.comparePage(s=>INFO.get(s[0])));Z.pages();X.save();growth({src,R,F,X,shell,write,crumbs,esc,fmt,slug,SITE,VER,opened:(k,y)=>Object.keys(F.OP).filter(q=>q.startsWith(k+"|")&&F.OP[q][0]===y).map(q=>q.slice(2))});
fs.writeFileSync(path.join(R,"areas.html"),`<!DOCTYPE html><html lang="en-CA"><head><meta charset="utf-8"><title>Toronto neighbourhoods and stations</title><link rel="canonical" href="${SITE}neighbourhoods/"><meta http-equiv="refresh" content="0;url=neighbourhoods/"></head><body><p>This page moved. See <a href="neighbourhoods/">neighbourhoods</a> or <a href="stations/">stations</a>.</p></body></html>\n`);
fs.writeFileSync(path.join(R,"sitemap.xml"),`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${["",...pages].map(u=>`<url><loc>${SITE}${u}</loc></url>`).join("\n")}\n</urlset>\n`);

// ---- keep the business page in index.html on the same homes figures (800 m straight-line circle, as that page states) ----
const SA2=con("SA").split(";").map(r=>{const a=r.split("|");if(a[3]===""||a[3]===undefined)return r;const p=W.grid(+a[2],+a[1]),x=D.PL.d.filter(q=>dist(p,[q[1],q[2]])<=800);a[8]=x.length;a[9]=x.reduce((s,q)=>s+q[6],0);return a.join("|")}).join(";");
for(const f of ["dev","infra","compare","place","panel","network","search","access","then","timeline"]){const q=path.join(R,"assets",f+".js");fs.writeFileSync(q,fs.readFileSync(q,"utf8").replace(/(map|panel|then|aerial|reach|walk)\.js\?v=\w+/g,"$1.js?v="+VER))}
fs.writeFileSync(path.join(R,"index.html"),src.replace(/(search\.js|motion\.js|motion\.css)\?v=\w+/g,"$1?v="+VER).replace(/explore\.json\?v=\w+/,"explore.json?v="+VER).replace(/const AVER="\w+"/,`const AVER="${VER}"`).replace(/<nav id="nav"[\s\S]*?<\/nav>/,()=>navH("","","")).replace(/<!--sub-->[\s\S]*?<!--\/sub-->/,()=>`<!--sub-->${NAV.map(x=>subH("",x[0],"").replace("<nav ",`<nav hidden data-sec="${x[0]}" `)).join("")}<!--/sub-->`).replace(/const SA=`[^`]*`/,()=>"const SA=`"+SA2+"`").replace(/const DEVP=`[^`]*`/,()=>"const DEVP=`"+[...D.PL.d].sort((a,b)=>b[6]-a[6]).map(q=>{const l=W.lonlat(q[1],q[2]);return Math.round((l[0]+79.4)*1e4)+","+Math.round((l[1]-43.7)*1e4)+","+q[6]}).join(";")+"`"));
console.log(pages.length,"pages");if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify(HB.map(h=>({n:h.n,...h.sh,homes:h.homes,nodes:h.nodes.length}))));
