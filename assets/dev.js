// The development database: filters, skyline, list, map and project details. Data: data/dev.json, data/dev-detail.json (made by tools/developments.py and tools/build.mjs).
import {makeMap,css,FC,FT,esc,fmt,load,whenSeen,box,calm,dark} from "./map.js?v=20261225d";
const $=s=>document.querySelector(s),X0=-79.66,Y0=43.56,ll=r=>[X0+r[1]/1e5,Y0+r[2]/1e5];
const STAGE=["Under review","Approved, no permit found","Building permit applied for","Building permit issued","Built"];
const TYPE=["","Homes only","Homes with shops, offices or other space","No homes"];
const R={a:0,s:3,homes:4,st:5,ty:6,nr:7,rec:8,hood:9,town:10,file:11,near:12};
const slug=s=>s.toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
const day=d=>d?new Date(d+"T12:00:00").toLocaleDateString("en-CA",{year:"numeric",month:"short",day:"numeric"}):"";
const nz=s=>s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/[’'.]/g,"").replace(/[^a-z0-9]+/g," ").trim();
let D,ROW,F0,hit=[],sel=null,shown=40,M=null,skies=[];
const F={q:"",s:"",w:"10",t:"",h:"",k:"",n:"",y:"",st:[0,1,2,3],o:"homes"},DEF=JSON.stringify(F);
const el={list:$("#dlist"),det:$("#ddet"),sum:$("#dsum"),sky:$("#sky"),tip:$("#skytip")};

const walkTo=(r,i)=>{const n=r[R.near];for(let j=0;j<n.length;j+=2)if(n[j]===i)return n[j+1];return Infinity};
const mins=m=>Math.max(1,Math.ceil(m/80));
function run(){
 const si=F.s?D.stations.findIndex(s=>s[0]===F.s):-1,q=nz(F.q),cap=F.w*80;
 F0=ROW.map((r,i)=>i).filter(i=>{const r=ROW[i];return(!q||r.k.includes(q))&&(si<0||walkTo(r,si)<=cap)&&(!F.t||r[R.town]===F.t)&&(!F.h||r[R.hood]===F.h)&&(!F.k||r[R.ty]==F.k)&&(!F.n||r[R.homes]>=+F.n)&&(!F.y||r[R.rec]>=F.y)});
 hit=F0.filter(i=>F.st.includes(ROW[i][R.s]));
 const by={homes:(a,b)=>b[R.homes]-a[R.homes],st:(a,b)=>b[R.st]-a[R.st],rec:(a,b)=>a[R.rec]<b[R.rec]?1:-1,near:(a,b)=>walkTo(a,si)-walkTo(b,si)}[F.o]||(()=>0);
 hit.sort((a,b)=>by(ROW[a],ROW[b])||a-b);return si}
const stageDot=s=>`<i class="sd" style="background:var(--s${s})"></i>`;
const homes=r=>r[R.homes]?`${fmt(r[R.homes])} ${r[R.homes]===1?"home":"homes"}`:r[R.nr]?`${fmt(r[R.nr])} m² of non-residential space`:"No homes; floor area not stated";
const item=(i,si)=>{const r=ROW[i],m=si>=0?walkTo(r,si):0;return `<li><button type="button" data-i="${i}"${sel===i?' aria-current="true"':""}><b>${esc(r[0])}</b><span class="hh">${homes(r)}</span><span class="mm">${stageDot(r[R.s])}${STAGE[r[R.s]]}${r[R.st]?`, ${r[R.st]} storeys`:""}${m?`, ${mins(m)} min walk`:""}</span></button></li>`};
function draw(keep){
 const si=run();if(!keep)shown=40;
 const n=hit.reduce((a,i)=>a+ROW[i][R.homes],0),wh=F.s?` within a ${F.w}-minute walk of ${F.s}`:F.h?` in ${F.h}`:F.t?` in ${F.t}`:"";
 el.sum.innerHTML=`<b>${fmt(hit.length)}</b> ${hit.length===1?"project":"projects"}${esc(wh)}, <b>${fmt(n)}</b> homes`;
 const cnt=[0,0,0,0,0],hs=[0,0,0,0,0];F0.forEach(i=>{const r=ROW[i];cnt[r[3]]++;hs[r[3]]+=r[4]});
 document.querySelectorAll("#dst button").forEach(b=>{const s=+b.dataset.s;b.setAttribute("aria-pressed",F.st.includes(s));b.querySelector("small").textContent=`${fmt(cnt[s])} ${cnt[s]===1?"project":"projects"}, ${fmt(hs[s])} homes`});
 el.list.innerHTML=hit.length?hit.slice(0,shown).map(i=>item(i,si)).join(""):`<li class="none"><b>No projects match these filters.</b> Try a longer walk, another stage or a wider area.</li>`;
 $("#dmore").hidden=hit.length<=shown;$("#dclear").hidden=JSON.stringify(F)===DEF;
 sky();mapDraw();save()}
function save(){const p=new URLSearchParams();for(const k in F){const v=k==="st"?F.st.join(""):F[k],d=JSON.parse(DEF)[k],dv=k==="st"?d.join(""):d;if(v!==dv&&!(k==="w"&&!F.s))p.set(k,v)}if(sel!==null)p.set("p",ROW[sel][R.file]);const h=p.toString();history.replaceState(null,"",h?"#"+h:location.pathname+location.search)}
function read(){const p=new URLSearchParams(location.hash.slice(1));Object.assign(F,JSON.parse(DEF));for(const k in F)if(p.has(k))F[k]=k==="st"?[...p.get(k)].map(Number).filter(x=>x<5):p.get(k);
 if(F.s&&!D.stations.some(s=>s[0]===F.s))F.s="";if(!["5","10","15"].includes(F.w))F.w="10";const x=p.get("p"),i=x?ROW.findIndex(r=>r[R.file]===x):-1;sel=i<0?null:i;
 $("#dq").value=F.q;$("#ds").value=F.s;$("#dw").value=F.w;$("#dt").value=F.t;$("#dh").value=F.h;$("#dk").value=F.k;$("#dn").value=F.n;$("#dy").value=F.y;$("#do").value=F.o;near()}
const near=()=>{$("#dw").disabled=!F.s;$("#do option[value=near]").disabled=!F.s;if(!F.s&&F.o==="near"){F.o="homes";$("#do").value="homes"}};

// ---- skyline: every project from west to east, as tall as it is proposed ----
let view=[-79.645,-79.12],anim=0;const TOP=110;
const MARK=[["Etobicoke Centre",-79.533],["Downtown",-79.3815],["Scarborough Centre",-79.2578]];
function sky(){let a=-79.645,b=-79.12;
 if((F.s||F.h||F.q)&&hit.length){const x=hit.map(i=>ll(ROW[i])[0]);a=Math.min(...x);b=Math.max(...x);const c=(a+b)/2,w=Math.max(b-a,.02)*1.2;a=c-w/2;b=c+w/2}
 const from=[...view],t0=performance.now();cancelAnimationFrame(anim);const step=t=>{const k=calm?1:Math.min(1,(t-t0)/450),e=1-(1-k)**3;view=[from[0]+(a-from[0])*e,from[1]+(b-from[1])*e];paint();if(k<1)anim=requestAnimationFrame(step)};
 if(from[0]===a&&from[1]===b)paint();else anim=requestAnimationFrame(step)}
function paint(){const c=el.sky,W=c.clientWidth,H=c.clientHeight,k=Math.min(2,devicePixelRatio||1);if(!W)return;if(c.width!==Math.round(W*k)||c.height!==Math.round(H*k)){c.width=Math.round(W*k);c.height=Math.round(H*k)}
 const g=c.getContext("2d"),base=H-44,X=l=>(l-view[0])/(view[1]-view[0])*W,Y=s=>base-s/TOP*(base-14),col=[0,1,2,3,4].map(s=>css("--s"+s)),mut=css("--muted"),bor=css("--border"),txt=css("--text");
 g.setTransform(k,0,0,k,0,0);g.clearRect(0,0,W,H);g.font=`500 13px "Instrument Sans",system-ui,sans-serif`;
 g.strokeStyle=bor;g.fillStyle=mut;g.lineWidth=1;g.textAlign="left";[25,50,75,100].forEach(s=>{const y=Math.round(Y(s))+.5;g.beginPath();g.moveTo(0,y);g.lineTo(W,y);g.stroke()});
 const zoom=.525/(view[1]-view[0]),bw=Math.max(W<600?1.6:2.4,Math.min(26,2.4*Math.sqrt(zoom)*1.6)),on=new Set(hit);skies=[];
 const bar=(i,color)=>{const r=ROW[i],x=X(ll(r)[0]);if(x<-9||x>W+9)return;g.fillStyle=color;if(r[R.st]){const y=Y(r[R.st]);g.fillRect(x-bw/2,y,bw,base-y);if(on.has(i))skies.push([x,y,base,i])}else{g.fillRect(x-bw/2,base+5,bw,6);if(on.has(i))skies.push([x,base+4,base+12,i])}};
 g.globalAlpha=.7;ROW.forEach((r,i)=>{if(!on.has(i))bar(i,bor)});g.globalAlpha=1;
 [...hit].sort((a,b)=>ROW[b][R.st]-ROW[a][R.st]).forEach(i=>bar(i,col[ROW[i][3]]));
 g.lineWidth=4;g.strokeStyle=css("--panel");g.fillStyle=mut;[25,50,75,100].forEach(s=>{const t=s===100?"100 storeys":String(s),y=Y(s)-5;g.strokeText(t,0,y);g.fillText(t,0,y)});
 g.fillStyle=txt;g.fillRect(0,base,W,2);
 if(sel!==null){const r=ROW[sel],x=X(ll(r)[0]),y=r[R.st]?Y(r[R.st]):base-10;g.fillStyle=txt;g.beginPath();g.moveTo(x,y-4);g.lineTo(x-6,y-13);g.lineTo(x+6,y-13);g.fill()}
 g.textAlign="center";const mk=F.s?[[F.s,ll([0,...D.stations.find(s=>s[0]===F.s).slice(1,3)])[0]]]:MARK;
 mk.forEach(([n,l])=>{const x=X(l),t=W<520&&n!==F.s?n.replace(" Centre",""):n,w=g.measureText(t).width/2;if(x>0&&x<W){g.fillStyle=txt;g.fillRect(x-.5,base,1,18);g.fillText(t,Math.max(w,Math.min(W-w,x)),base+34)}});
 g.fillStyle=mut;if(W>700){g.textAlign="left";g.fillText("West",0,base+34);g.textAlign="right";g.fillText("East",W,base+34)}}
function pick(e){const b=el.sky.getBoundingClientRect(),x=e.clientX-b.left,y=e.clientY-b.top;let r=null,m=9;for(const s of skies){const d=Math.abs(s[0]-x);if(d<=m&&y>=s[1]-10&&y<=s[2]+8&&(d<m||(r&&s[1]>r[1]))){m=d;r=s}}return r}
el.sky.onpointermove=e=>{const h=pick(e);el.sky.style.cursor=h?"pointer":"";el.tip.hidden=!h;if(h){const r=ROW[h[3]];el.tip.innerHTML=`<b>${esc(r[0])}</b>${homes(r)}${r[R.st]?`, ${r[R.st]} storeys`:", height not stated"}<br>${stageDot(r[3])}${STAGE[r[3]]}`;const W=el.sky.clientWidth,w=Math.min(250,W);el.tip.style.left=Math.max(0,Math.min(W-w,h[0]-w/2))+"px";el.tip.style.top=Math.max(0,h[1]-96)+"px"}};
el.sky.onpointerleave=()=>el.tip.hidden=true;el.sky.onclick=e=>{const h=pick(e);if(h)open(h[3],true)};
new ResizeObserver(()=>D&&paint()).observe(el.sky);dark.addEventListener("change",()=>D&&paint());

// ---- one project ----
const KIND={demolition:"Demolition permit",shoring:"Shoring permit",foundation:"Foundation permit",structure:"Structural permit",building:"Building permit"};
async function open(i,jump){sel=i;const r=ROW[i];el.det.hidden=false;$("#dside").classList.add("one");
 el.det.innerHTML=`<button type="button" class="back">Back to the list</button><h2>${esc(r[0])}</h2><p class="nt">Loading the City’s records…</p>`;mark();save();paint();mapSel(jump);
 if(jump&&innerWidth<1000)$("#dside").scrollIntoView({behavior:calm?"auto":"smooth"});
 let x;try{x=(await load("data/dev-detail.json"))[i]}catch(_){x=null}if(sel!==i)return;
 const ev=[];const add=(d,t,n="")=>d&&ev.push([d,t,n]);
 add(r[R.rec],"Application received",x?.t||"");
 if(x){add(x.m,"Community meeting held");
  (x.s||[]).forEach(([k,ap,is,done,c])=>{const m=c>1?`${c} permits; first date shown`:"";add(ap,KIND[k]+" applied for",m);add(is,KIND[k]+" issued",m);add(done,KIND[k]+(c>1?" work: latest closed":" closed"),"The City closes a permit once work is finished")});
  (x.r||[]).forEach(q=>add(q.d,q.t+" application received",`File ${q.f}, ${q.s.toLowerCase()}`))}
 ev.sort((a,b)=>a[0]<b[0]?-1:1);
 const st=[];for(let j=0;j<r[R.near].length;j+=2)st.push([D.stations[r[R.near][j]],r[R.near][j+1]]);st.sort((a,b)=>a[1]-b[1]);
 const p=ll(r),kv=[["Homes proposed",r[R.homes]?fmt(r[R.homes]):"None"],["Height",r[R.st]?`${r[R.st]} storeys`:"Not stated in the City’s description"],["Type",TYPE[r[R.ty]]],["Non-residential space",r[R.nr]?fmt(r[R.nr])+" m²":"None listed"],["Developer",x?.b?.length?`Not published. Building permits name <b>${x.b.map(esc).join(", ")}</b> as builder`:"Not published in the City’s open data"],["Expected completion","Not published by the City"]];
 if(x?.i)kv.splice(1,0,["Homes on issued permits",fmt(x.i)]);
 el.det.innerHTML=`<button type="button" class="back">Back to the list</button><h2 tabindex="-1">${esc(r[0])}</h2><p class="stg">${stageDot(r[3])}<b>${STAGE[r[3]]}</b></p>
 <p class="nt">${["The City is still deciding on this application.","The City lists this project as active and past review, but we found no building permit at its address. A permit filed under another address would be missed.","A building permit application is on file. It has not been issued.","At least one building permit for new construction has been issued. Construction may or may not have started.","The City lists this project as built."][r[3]]}</p>
 ${x?.x?`<p>${esc(x.x.length>520?x.x.slice(0,520).replace(/\s\S*$/,"")+"…":x.x)}</p>`:""}
 <dl class="kvs">${kv.map(([a,b])=>`<div><dt>${a}</dt><dd>${b}</dd></div>`).join("")}</dl>
 <h3>Record so far</h3><ol class="tl">${ev.map(e=>`<li><time datetime="${e[0]}">${day(e[0])}</time><span>${esc(e[1])}${e[2]?`<small>${esc(e[2])}</small>`:""}</span></li>`).join("")}</ol>
 ${x?"":`<p>The permit record could not load. <button type="button" class="lk" data-again="${i}">Try again</button></p>`}
 ${x?.z?`<p class="nt">${x.z===1?"Another project shares":x.z+" other projects share"} this address, so permits here may belong to ${x.z===1?"either":"any"} of them. The stage above is the cautious reading.</p>`:""}
 <h3>Transit on foot</h3>${st.length?`<ul class="stl">${st.slice(0,8).map(([s,m])=>`<li>${s[4]?`<a href="../${s[4]}">${esc(s[0])}</a>`:esc(s[0])}${s[3]===2?" <small>planned, approximate</small>":""}<b>${mins(m)} min</b></li>`).join("")}</ul>`:"<p>No rapid transit or GO station within a 15-minute walk.</p>"}
 <p class="acts"><a class="btn" href="../#area/${p[1].toFixed(5)},${p[0].toFixed(5)}/${encodeURIComponent(r[0])}">Explore around this address</a></p>
 <p>Neighbourhood: <a href="../neighbourhoods/${slug(r[R.hood])}.html">${esc(r[R.hood])}</a>, in the former municipality of ${esc(r[R.town])}.</p>
 <p class="nt">City file ${esc(r[R.file])}${x?.fs?`, ${esc(x.fs.toLowerCase())}`:""}. ${x?.l?`<a href="${esc(x.l.replace(/^http:/,"https:"))}" target="_blank" rel="noopener">See the application on the City’s site</a>.`:""}${x?.pn?.length?` Permits matched: ${x.pn.slice(0,12).map(esc).join(", ")}${x.pn.length>12?` and ${x.pn.length-12} more`:""}.`:""}</p>`;
 if(jump)el.det.querySelector("h2").focus({preventScroll:true})}
function close(){sel=null;el.det.hidden=true;$("#dside").classList.remove("one");mark();save();paint();mapSel()}
const mark=()=>el.list.querySelectorAll("button").forEach(b=>+b.dataset.i===sel?b.setAttribute("aria-current","true"):b.removeAttribute("aria-current"));

// ---- map ----
const feats=()=>FC(hit.map(i=>FT("Point",ll(ROW[i]),{i,s:ROW[i][3],u:ROW[i][4]})).reverse());
async function mapInit(){M=await makeMap($("#dmap"),{infra:true,label:"Map of development projects. The list beside it has the same projects."});if(!M)return;const m=M.map,c=[0,1,2,3,4].map(s=>css("--s"+s));
 m.addSource("dev",{type:"geojson",data:feats()});m.addSource("one",{type:"geojson",data:FC([])});
 const rad=["interpolate",["linear"],["zoom"],10,["+",2,["/",["sqrt",["get","u"]],9]],15,["+",6,["/",["sqrt",["get","u"]],3]]];
 m.addLayer({id:"dev",type:"circle",source:"dev",paint:{"circle-color":["match",["get","s"],0,c[0],1,c[1],2,c[2],3,c[3],c[4]],"circle-opacity":.85,"circle-stroke-color":css("--panel"),"circle-stroke-width":1,"circle-radius":rad}},"stn");
 m.addLayer({id:"one",type:"circle",source:"one",paint:{"circle-color":"rgba(0,0,0,0)","circle-stroke-color":css("--text"),"circle-stroke-width":4,"circle-radius":["interpolate",["linear"],["zoom"],10,11,15,24]}});
 m.on("click",e=>{const f=m.queryRenderedFeatures([[e.point.x-5,e.point.y-5],[e.point.x+5,e.point.y+5]],{layers:["dev"]})[0];if(f)open(f.properties.i,true)});
 m.on("mousemove",e=>{m.getCanvas().style.cursor=m.queryRenderedFeatures(e.point,{layers:["dev"]}).length?"pointer":""});mapDraw();mapSel(sel!==null)}
function mapDraw(){if(!M)return;M.map.getSource("dev").setData(feats());if(sel===null&&hit.length&&JSON.stringify(F)!==DEF&&(F.s||F.h||F.t||F.q))M.map.fitBounds(box(hit.map(i=>ll(ROW[i]))),{padding:50,maxZoom:15,duration:calm?0:700})}
function mapSel(go){if(!M)return;M.map.getSource("one").setData(FC(sel===null?[]:[FT("Point",ll(ROW[sel]))]));if(go&&sel!==null)M.map.flyTo({center:ll(ROW[sel]),zoom:Math.max(14,M.map.getZoom()),duration:calm?0:900})}

// ---- controls ----
let ty=0;const bind=(id,k,e="change")=>$(id).addEventListener(e,()=>{F[k]=$(id).value;near();clearTimeout(ty);ty=setTimeout(()=>{if(sel!==null)close();draw()},e==="input"?180:0)});
$("#dform").onsubmit=e=>e.preventDefault();
$("#dst").onclick=e=>{const b=e.target.closest("button");if(!b)return;const s=+b.dataset.s;F.st=F.st.includes(s)?F.st.filter(x=>x!==s):[...F.st,s].sort();draw()};
const pickI=e=>{const b=e.target.closest("[data-i]");if(b)open(+b.dataset.i,true)};el.list.onclick=pickI;
el.det.onclick=e=>{if(e.target.closest(".back")){const i=sel;close();el.list.querySelector(`[data-i="${i}"]`)?.focus()}const a=e.target.closest("[data-again]");if(a)open(+a.dataset.again)};
$("#dmore").onclick=()=>{shown+=60;draw(true)};$("#dclear").onclick=()=>{history.replaceState(null,"",location.pathname);read();close();draw()};
$("#dcsv").onclick=()=>{const q=v=>`"${String(v).replace(/"/g,'""')}"`,t=[["Address","Neighbourhood","Former municipality","Stage","Homes","Storeys","Type","Non-residential m2","Application received","City file","Longitude","Latitude"],...hit.map(i=>{const r=ROW[i],p=ll(r);return[r[0],r[R.hood],r[R.town],STAGE[r[3]],r[4],r[5]||"",TYPE[r[6]],r[7]||"",r[8],r[11],p[0].toFixed(5),p[1].toFixed(5)]})].map(r=>r.map(q).join(",")).join("\r\n");
 const a=document.createElement("a");a.href=URL.createObjectURL(new Blob(["\ufeff"+t],{type:"text/csv"}));a.download="toronto-developments.csv";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)};
load("data/dev.json").then(d=>{D=d;ROW=d.rows;ROW.forEach(r=>r.k=nz(r[0]+" "+r[R.hood]+" "+r[R.file]));
 $("#ds").insertAdjacentHTML("beforeend",[["Subway and LRT",0],["GO Transit",1],["Planned stops (approximate)",2]].map(([t,k])=>`<optgroup label="${t}">${d.stations.filter(s=>s[3]===k).map(s=>s[0]).sort((a,b)=>a.localeCompare(b)).map(n=>`<option>${esc(n)}</option>`).join("")}</optgroup>`).join(""));
 $("#dh").insertAdjacentHTML("beforeend",[...new Set(ROW.map(r=>r[R.hood]))].filter(Boolean).sort((a,b)=>a.localeCompare(b)).map(n=>`<option>${esc(n)}</option>`).join(""));
 $("#dt").insertAdjacentHTML("beforeend",[...new Set(ROW.map(r=>r[R.town]))].filter(Boolean).sort().map(n=>`<option>${esc(n)}</option>`).join(""));
 bind("#dq","q","input");for(const [i,k] of [["#ds","s"],["#dw","w"],["#dt","t"],["#dh","h"],["#dk","k"],["#dn","n"],["#dy","y"],["#do","o"]])bind(i,k);
 const go=()=>{read();draw();if(sel!==null)open(sel);else close()};go();addEventListener("hashchange",go);whenSeen($("#dmap"),mapInit);document.documentElement.dataset.ready="1"
}).catch(()=>{el.sum.textContent="The project data could not load. Reload the page to try again. The 40 largest projects are listed below."});
