// What a selected place shows, shared by the 3D view, the network map and the search. Data: data/explore.json from tools/build.mjs.
import {load,esc,fmt,LINES} from "./map.js?v=20261231f";
const UP=new URL("../",import.meta.url),to=u=>new URL(u,UP).href;
export const data=()=>load("data/explore.json");
export const slug=n=>n.toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
export const STG=["Under review","Approved or in progress"],IST={open:"Open",build:"Under construction",design:"Approved, in design",study:"Proposed",pause:"On hold"};
export const bul=k=>`<i class="bul sm" style="--c:${LINES[k]};--ci:${k==="1"||k==="5"?"#141414":"#fff"}">${k}</i>`;
const img=p=>"https://upload.wikimedia.org/wikipedia/commons/"+p,small=p=>img(p.replace(/\/\d+px-/,"/330px-")),file=f=>"https://commons.wikimedia.org/wiki/File:"+encodeURIComponent(f);
export const pic=(a,alt,cap)=>a?`<figure class="xph"><img src="${esc(img(a[0]))}" alt="${esc(alt)}" referrerpolicy="no-referrer"><figcaption>${cap?esc(cap)+". ":""}Photo: ${esc(a[1])}, <a href="${file(a[3])}" target="_blank" rel="noopener">${esc(a[2])}</a></figcaption></figure>`:"";
const fold=(t,n,h,open)=>h?`<details class="xf"${open?" open":""}><summary>${t}${n===""?"":`<b>${n}</b>`}</summary>${h}</details>`:"";
const stat=(a)=>`<dl class="xs">${a.filter(x=>x[1]).map(([t,v])=>`<div><dt>${t}</dt><dd>${v}</dd></div>`).join("")}</dl>`;
export const lift=v=>v===1?"Yes":v==="part"?"Partly":`Not yet, due ${v}`;
const m50=m=>Math.max(50,Math.round(m/50)*50);
export const lmList=(D,a)=>a.length?`<ul class="xl">${a.map(([i,m])=>{const l=D.lm[i];return`<li><button type="button" data-lm="${i}"><img src="${esc(small(l[4]))}" alt="" loading="lazy" referrerpolicy="no-referrer"><span><b>${esc(l[0])}</b><small>${esc(l[3])}${m!==undefined?`${l[3]?", ":""}about ${m50(m)} m`:""}</small></span></button></li>`}).join("")}</ul>`:"";
export const infList=a=>a.length?`<ul class="xi">${a.map(([n,s,k])=>`<li><a href="${to("infrastructure/"+s+".html")}">${esc(n)}</a><small class="stt ${k}">${IST[k]}</small></li>`).join("")}</ul>`:"";
const devList=s=>s.dev.length?`<ul class="xi">${s.dev.map(d=>`<li><a href="${to("#home/project/"+encodeURIComponent(d[5]))}" data-dev="${esc(d[5])}">${esc(d[0])}</a><small>${d[1]?fmt(d[1])+" homes":"No homes"}${d[2]?`, ${d[2]} storeys`:""}. ${STG[d[3]]}. ${d[4]} min walk</small></li>`).join("")}</ul>`:"";
// everything about a station except its name and photo
export function body(D,n,o={}){const s=D.st[n];if(!s)return"";const ttc=s.l.length>0,nm=n.replace(/ GO$/,""),car=s.rt.filter(r=>r[2]===0),bus=s.rt.filter(r=>r[2]!==0),rts=a=>a.map(r=>`<span title="${esc(r[1])}"${r[2]===0?' class="car"':""}>${r[0]}</span>`).join("");
 const oth=(s.o||"").replace(/(GO Transit|UP Express|GO trains on the Stouffville line)(, | and |$)/g,"");
 const near=s.go.filter(g=>g[0]!==nm||ttc);
 const con=[s.l.length>1?`<p>${s.l.map(bul).join("")} You can change between Lines ${s.l.join(" and ")} here.</p>`:"",ttc?near.length?`<p><b>GO Transit</b> ${near.map(g=>`${esc(g[0])}, ${g[1]} min walk`).join("; ")}</p>`:"":(s.tt.length?`<p><b>Subway and LRT</b> ${s.tt.map(g=>`${esc(g[0])}, ${g[1]} min walk`).join("; ")}</p>`:"")+(s.gl.length?`<p><b>GO Transit</b> ${s.gl.join(", ")} ${s.gl.length>1?"lines":"line"}</p>`:""),s.up?`<p><b>UP Express</b> to Pearson Airport</p>`:"",oth?`<p><b>Also here</b> ${esc(oth)}</p>`:"",car.length?`<p><b>Streetcars</b></p><p class="rt">${rts(car)}</p>`:"",bus.length?`<p><b>TTC buses</b></p><p class="rt">${rts(bus)}</p>`:""].join("");
 const cnt=(s.l.length>1?1:0)+(ttc?near.length:s.gl.length+s.tt.length)+s.up+(oth?1:0)+s.rt.length;
 return stat([["Weekday uses",s.use&&fmt(s.use)],["Opened",ttc&&s.yr],["Step-free",ttc&&lift(s.lift)],["Residents nearby",s.rs&&fmt(s.rs)],["Homes proposed nearby",s.dh&&fmt(s.dh)]])
 +fold("Transit connections",cnt||"",con,o.open!==false)
 +fold("Nearby landmarks",s.lm.length,lmList(D,s.lm))
 +fold("New developments",s.dn,devList(s)+(s.dn>s.dev.length&&ttc?`<p><a href="${to("development/#s="+encodeURIComponent(n))}">See all ${s.dn}</a></p>`:""))
 +fold("Transit projects here",s.inf.length,infList(s.inf))}
export function links(D,n){const s=D.st[n];return`<p class="xa">${s.l.length?`<a class="b2 pri" href="${to("stations/"+slug(n)+".html")}">Full station profile</a>`:""}${s.out||n==="Vaughan MC"||n==="Highway 407"?"":`<a class="b2${s.l.length?"":" pri"}" href="${to("#area/"+encodeURIComponent(n))}">Explore on foot</a>`}</p>`}
export function station(D,n){const s=D.st[n];if(!s)return"";const nm=n.replace(/ GO$/,"");
 return pic(s.ph,nm+" station")+`<p class="kd">${s.l.map(bul).join("")||'<i class="gob"></i>'} ${s.l.length?"TTC station":"GO station"}${s.hood?` in <a href="${to("neighbourhoods/"+s.hood[1]+".html")}">${esc(s.hood[0])}</a>`:s.out?", outside Toronto":""}</p><h2>${esc(nm==="Vaughan MC"?"Vaughan Metropolitan Centre":nm)}</h2>`+body(D,n)+links(D,n)}
export function landmark(D,i){const l=D.lm[i],k=Math.cos(43.7*Math.PI/180)*111320,near=Object.entries(D.st).filter(([,s])=>s.l.length).map(([n,s])=>[n,Math.hypot((s.ll[0]-l[1])*k,(s.ll[1]-l[2])*111132)]).sort((a,b)=>a[1]-b[1]).slice(0,3);
 return pic(l.slice(4),l[0])+`<p class="kd">Landmark</p><h2>${esc(l[0])}</h2>${l[3]?`<p>${esc(l[3])}.</p>`:""}${fold("Closest stations","",`<ul class="xi">${near.map(([n,m])=>`<li><button type="button" class="tx" data-stn="${esc(n)}">${D.st[n].l.map(bul).join("")}${esc(n)}</button><small>about ${m50(m)} m in a straight line</small></li>`).join("")}</ul>`,true)}<p class="xa"><a class="b2" href="https://en.wikipedia.org/wiki/${encodeURIComponent(l[8])}" target="_blank" rel="noopener">Read about it on Wikipedia</a></p>`}
export function project(D,sl){const p=D.pj.find(x=>x[1]===sl);if(!p)return"";const[n,s,k,,d,op,cost,ph,e={}]=p,home=x=>x?fmt(x)+" homes":"none";return pic(ph&&ph.length?ph:null,n)+`<p class="kd">Transit project</p><h2>${esc(n)}</h2><p><span class="stt ${k}">${IST[k]}</span></p><p>${esc(d)}</p><dl class="kvs"><div><dt>Opening</dt><dd>${esc(op)}</dd></div>${cost?`<div><dt>Cost</dt><dd>${esc(cost)}</dd></div>`:""}${e.homes?`<div><dt>Homes proposed near its stops</dt><dd>${fmt(e.homes)}, within a 10-minute walk</dd></div>`:""}</dl>`
 +fold(e.stops?.length===1?"Station":"Stops, with homes proposed nearby",e.stops?.length||"",e.stops?.length?`<ul class="xi">${e.stops.map(([t,h])=>`<li><span>${esc(t)}</span><small>${home(h)}</small></li>`).join("")}</ul>`:"")
 +fold("Latest milestones","",e.ms?.length?`<ul class="xi">${e.ms.map(([w,t])=>`<li><span>${esc(t)}</span><small>${esc(w)}</small></li>`).join("")}</ul>`:"")
 +fold("Connects to",e.con?.length||"",e.con?.length?`<ul class="xi">${e.con.map(([t,l])=>`<li><button type="button" class="tx" data-stn="${esc(t)}">${l.map(bul).join("")} ${esc(t)}</button></li>`).join("")}</ul>`:"")
 +fold("Neighbourhoods served",e.hoods?.length||"",e.hoods?.length?`<ul class="xi">${e.hoods.map(([t,u])=>`<li><a href="${to("neighbourhoods/"+u+".html")}">${esc(t)}</a></li>`).join("")}</ul>`:"")
 +fold("Largest projects nearby",e.dev?.length||"",e.dev?.length?`<ul class="xi">${e.dev.map(x=>`<li><a href="${to("#home/project/"+encodeURIComponent(x[4]))}" data-dev="${esc(x[4])}">${esc(x[0])}</a><small>${home(x[1])}${x[2]?`, ${x[2]} storeys`:""}. ${STG[x[3]]}</small></li>`).join("")}</ul>`:"")
 +`<p class="xa"><a class="b2 pri" href="${to("infrastructure/"+s+".html")}">Project, timeline and sources</a></p>`}
