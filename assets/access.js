// Travel-time map: how far you get from a station in 15, 30, 45 and 60 minutes, by published timetable. Page made by tools/research.mjs.
import {makeMap,css,esc,fmt,FC,FT,load,V,dark} from "./map.js?v=20261225k";
import {network,times,field,corners,people,ASSUME} from "./reach.js?v=20261225k";
const $=s=>document.querySelector(s),LIM=[15,30,45,60],UP=new URL("../",import.meta.url),say=t=>$("#as").textContent=t;
const F={a:"Finch",b:"",w:0,m:"SCBG",f:0,l:30,v:"t"};
let W,S,D,X,C,POP,PR,NETS=[],NETJ,M,FAR,tok=0,RES={};
const ll=n=>X.st[n].ll,label=n=>n.replace(/ GO$/,"")+(/ GO$/.test(n)?" GO":"")+(n==="Vaughan MC"?" (Vaughan Metropolitan Centre)":"");
async function streets(){const r=await fetch(new URL("data/streets.bin"+V,UP));if(!r.ok)throw Error("streets");const b=new Uint8Array(await r.arrayBuffer());
 return b[0]===31&&b[1]===139?new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer():b.buffer}
async function init(){
 const [w,buf,d,x,net,inf]=await Promise.all([import("./walk.js?v=20261225k"),streets(),load("data/places.json"),load("data/explore.json"),load("data/net.json"),load("data/infra.json")]);
 W=w;S=W.parse(buf);D=d;X=x;NETJ=net;PR=inf.projects.filter(p=>ASSUME[p.slug]);C=corners(W,S,D.HB);const P=JSON.parse($("#apop").textContent);POP=D.HB.map(h=>P[h[0]]);
 const names=Object.keys(X.st).sort((a,b)=>a.localeCompare(b)),grp=(t,f)=>`<optgroup label="${t}">${names.filter(f).map(n=>`<option value="${esc(n)}">${esc(label(n))}</option>`).join("")}</optgroup>`,o=grp("Subway and LRT",n=>X.st[n].l.length)+grp("GO Transit",n=>!X.st[n].l.length);
 $("#aa").innerHTML=o;$("#ab").innerHTML=`<option value="">None</option>`+o;read();
 M=await makeMap($("#amap"),{label:"Map of the streets you can reach by transit. The figures under the map say the same in numbers.",map:{zoom:10.1}});
 if(M){const m=M.map,wd=["interpolate",["linear"],["zoom"],10,1.1,13,2.6,16,6];m.addSource("rch",{type:"geojson",data:FC([]),tolerance:.6});m.addSource("out",{type:"geojson",data:FC([])});m.addSource("sel",{type:"geojson",data:FC([])});
  m.addLayer({id:"rch",type:"line",source:"rch",layout:{"line-cap":"round"},paint:{"line-color":["get","c"],"line-width":wd}},"rail-go");
  m.addLayer({id:"out",type:"circle",source:"out",paint:{"circle-color":["get","c"],"circle-radius":["interpolate",["linear"],["zoom"],9,2,14,6]}});
  m.addLayer({id:"sel",type:"circle",source:"sel",paint:{"circle-color":css("--panel"),"circle-stroke-color":["get","c"],"circle-stroke-width":5,"circle-radius":9}});
  m.on("click",e=>{const g=W.grid(e.lngLat.lng,e.lngLat.lat),s=W.snap(S,...g,250);if(!s||!RES.a||F.v==="far"){$("#atip").textContent=$("#atip").dataset.t;return}
   const t=d=>{const q=W.to(S,d,s);return q<Infinity&&q<=4800?`about ${Math.max(1,Math.round(q/80))} minutes`:"more than an hour"};$("#atip").innerHTML=`This spot is <b>${t(RES.a)}</b> from ${esc(label(F.a))}${RES.b?` and <b>${t(RES.b)}</b> from ${esc(label(F.b))}`:""}.`})}
 for(const[i,k]of[["#aa","a"],["#ab","b"],["#aw","w"],["#al","l"]])$(i).onchange=()=>{F[k]=k==="w"||k==="l"?+$(i).value:$(i).value;go()};
 $("#am").onchange=()=>{F.m=[...document.querySelectorAll("#am input:checked")].map(i=>i.value).join("");go()};$("#af").onchange=()=>{F.f=$("#af").checked?1:0;go()};
 document.querySelectorAll("[name=av]").forEach(r=>r.onchange=()=>{F.v=r.value;go()});
 document.querySelectorAll("[data-pair]").forEach(b=>b.onclick=()=>{const[a,z]=b.dataset.pair.split("|");F.a=a;F.b=z||"";F.v="t";sync();go()});
 $("#acsv").onclick=csv;addEventListener("hashchange",()=>{read();go()});await go();document.documentElement.dataset.ready="1"}
function read(){const p=new URLSearchParams(location.hash.slice(1));Object.assign(F,{a:"Finch",b:"",w:0,m:"SCBG",f:0,l:30,v:"t"});for(const k in F)if(p.has(k))F[k]=typeof F[k]==="number"?+p.get(k)||0:p.get(k);if(!X.st[F.a])F.a="Finch";if(!X.st[F.b]||F.b===F.a)F.b="";if(![0,1,2].includes(F.w))F.w=0;if(!LIM.includes(F.l))F.l=30;F.m=[..."SCBG"].filter(c=>F.m.includes(c)).join("");if(F.v!=="far")F.v="t";sync()}
function sync(){$("#aa").value=F.a;$("#ab").value=F.b;$("#aw").value=F.w;$("#al").value=F.l;$("#af").checked=!!F.f;document.querySelectorAll("#am input").forEach(i=>i.checked=F.m.includes(i.value));document.querySelectorAll("[name=av]").forEach(r=>r.checked=r.value===F.v)}
const save=()=>{const p=new URLSearchParams({a:F.a});if(F.b)p.set("b",F.b);if(F.w)p.set("w",F.w);if(F.m!=="SCBG")p.set("m",F.m);if(F.f)p.set("f",1);if(F.l!==30)p.set("l",F.l);if(F.v!=="t")p.set("v",F.v);history.replaceState(null,"","#"+p)};
const lls=l=>l.map(p=>W.lonlat(...p).map(x=>+x.toFixed(5))),multi=(ls,c)=>FT("MultiLineString",ls.map(lls),{c}),paint=()=>new Promise(r=>setTimeout(r,30));
// streets by a class for each corner; -1 is not drawn
function classes(f,k){const o=Array.from({length:k},()=>[]);for(let e=0;e<S.m;e++){const a=f(S.a[e]),b=f(S.b[e]),c=a<0||b<0?-1:Math.max(a,b);if(c>=0)o[c].push(W.line(S,e))}return o}
const one=(d,ls)=>LIM.map(m=>ls.map(s=>s[1]).filter(q=>W.to(S,d,q.slice(3,6))<=m*80).length);
async function go(){const t=++tok;save();say("Working out the routes…");await paint();if(t!==tok)return;
 const future=F.f?1:0;NETS[future]??=network(NETJ,future?PR:[]);const N=NETS[future],calc=n=>{const T=times(N,{ll:ll(n),w:F.w,modes:F.m});return[T,field(W,S,N,T,ll(n))]};
 const far=F.v==="far";$("#acmp").hidden=!F.b||far;$("#ares").hidden=far;$("#afar").hidden=!far;document.querySelectorAll("[data-t-only]").forEach(e=>e.disabled=far);
 if(far){FAR??=limited();draw([[css("--b2"),FAR.lines]],[]);say("");$("#akey").innerHTML=`<li><i style="background:var(--b2)"></i>More than a 15-minute walk from a subway or LRT stop</li>`;$("#afar").innerHTML=`<p><b>About ${fmt(Math.round(FAR.n/1e4)*1e4)} residents</b>, ${Math.round(100*FAR.n/FAR.all)}% of the city, live more than a 15-minute walk from a subway or LRT stop that is open today. This is an estimate: it spreads each neighbourhood’s 2021 residents evenly over its street corners. Many of these areas have frequent buses, which the travel-time view counts.</p><h3>Largest neighbourhoods with no stop within a 15-minute walk</h3><ul class="cols">${FAR.top.map(([n,p])=>`<li><a href="../neighbourhoods/${W.slug(n)}.html">${esc(n)}</a>, ${fmt(p)} residents</li>`).join("")}</ul>`;return}
 const[ta,da]=calc(F.a);RES={a:da};let tb,db;if(F.b){await paint();if(t!==tok)return;[tb,db]=calc(F.b);RES.b=db}
 const bands=["--b1","--b2","--b3","--b4"].map(css),AB=["--ca","--cc","--cb"].map(css),out=(T,f)=>N.P.flatMap((p,i)=>N.snap.get(i)!==null?[]:f(i)===null?[]:[FT("Point",p.map(x=>+x.toFixed(5)),{c:f(i)})]);
 if(!F.b){const cl=classes(v=>{const m=da[v];return m===Infinity?-1:Math.min(3,Math.ceil(m/1200)-1<0?0:Math.ceil(m/1200)-1)},4);
  draw([3,2,1,0].map(i=>[bands[i],cl[i]]),out(ta,i=>ta[i]<60?bands[Math.min(3,Math.floor(ta[i]/15))]:null),[[F.a,css("--text")]]);
  $("#akey").innerHTML=LIM.map((m,i)=>`<li><i style="background:var(--b${i+1})"></i>${i?LIM[i-1]+" to ":"Up to "}${m} minutes</li>`).join("")}
 else{const L=F.l*80,k=(a,b)=>a&&b?1:a?0:b?2:-1,cl=classes(v=>k(da[v]<=L,db[v]<=L),3);
  draw([[AB[0],cl[0]],[AB[2],cl[2]],[AB[1],cl[1]]],out(ta,i=>{const q=k(ta[i]<=F.l,tb[i]<=F.l);return q<0?null:AB[q]}),[[F.a,AB[0]],[F.b,AB[2]]]);
  $("#akey").innerHTML=`<li><i style="background:var(--ca)"></i>${F.l} minutes from ${esc(label(F.a))} only</li><li><i style="background:var(--cb)"></i>${F.l} minutes from ${esc(label(F.b))} only</li><li><i style="background:var(--cc)"></i>Both</li>`}
 const col=[F.a,F.b].filter(Boolean),ds=[da,db].filter(Boolean),pop=ds.map(d=>people(d,C,POP,LIM)),row=(t,f)=>`<tr><th scope="row">${t}</th>${ds.map((d,i)=>f(d,i)).join("")}</tr>`,big=n=>n<1e4?fmt(Math.round(n/1e3)*1e3):fmt(Math.round(n/1e4)*1e4);
 const mx=Math.max(...pop.flat(),1),HOS=D.PL.h,UNI=D.PL.u,near=(d,a)=>a.map(p=>[p[0],W.to(S,d,p.slice(3,6))]).filter(x=>x[1]<=2400).sort((x,y)=>x[1]-y[1]);
 const cs=JSON.parse($("#acen").textContent);
 $("#ares").innerHTML=`<div class="wide"><table class="cmp" style="--n:${col.length}"><thead><tr><td></td>${col.map(n=>`<th scope="col">${esc(label(n))}</th>`).join("")}</tr></thead><tbody><tr class="gh"><th scope="rowgroup" colspan="${col.length+1}">Residents you could reach, estimated</th></tr>${LIM.map((m,i)=>row(`Within ${m} minutes`,(d,j)=>`<td>${big(pop[j][i])}<span class="meter"><i style="width:${(100*pop[j][i]/mx).toFixed(1)}%"></i></span></td>`)).join("")}</tbody>
<tbody><tr class="gh"><th scope="rowgroup" colspan="${col.length+1}">Minutes to main centres</th></tr>${cs.map(([n,l])=>row(n,d=>{const s=W.snap(S,...W.grid(...l),400),q=W.to(S,d,s);return`<td>${q<=4800?Math.max(1,Math.round(q/80))+" min":"Over an hour"}</td>`})).join("")}</tbody>
<tbody><tr class="gh"><th scope="rowgroup" colspan="${col.length+1}">Within 30 minutes</th></tr>${row("Acute care hospitals",d=>`<td>${near(d,HOS).map(x=>esc(x[0])).join("<br>")||"None"}</td>`)}${row("College and university sites",d=>{const a=near(d,UNI);return`<td>${a.length}${a.length?`<small>${a.slice(0,3).map(x=>esc(x[0])).join(", ")}</small>`:""}</td>`})}</tbody></table></div>`;
 say(`${F.f?"With the four lines being built. ":""}${big(pop[0][1])} residents are within about 30 minutes of ${label(F.a)}${F.b?`, against ${big(pop[1][1])} for ${label(F.b)}`:""}.`)}
function draw(ls,out,sel=[]){if(!M)return;const m=M.map;m.getSource("rch").setData(FC(ls.map(([c,l])=>multi(l,c))));m.getSource("out").setData(FC(out));m.getSource("sel").setData(FC(sel.map(([n,c])=>FT("Point",ll(n),{c}))))}
function limited(){const d=W.reach(S,D.ST.filter(s=>s[3]===0).flatMap(s=>s[4].flatMap(e=>W.ends(S,e))),1200),f=v=>d[v]===Infinity&&C.at[v]>=0,cnt=D.HB.map(()=>0);for(let v=0;v<S.n;v++)if(f(v))cnt[C.at[v]]++;
 const all=POP.reduce((a,b)=>a+b,0),n=cnt.reduce((s,k,h)=>s+(C.n[h]?POP[h]*k/C.n[h]:0),0);return{lines:classes(v=>f(v)?0:-1,1)[0],n,all,top:D.HB.map((h,i)=>[h[0],POP[i],cnt[i]/C.n[i]]).filter(x=>x[2]>.995).sort((a,b)=>b[1]-a[1]).slice(0,12)}}
function csv(){if(!RES.a)return;const med=d=>D.HB.map((_,h)=>{const v=[];for(let i=0;i<S.n;i++)if(C.at[i]===h)v.push(d[i]);v.sort((a,b)=>a-b);const m=v[v.length>>1];return m<=4800?Math.round(m/80):"over 60"}),a=med(RES.a),b=RES.b&&med(RES.b),q=v=>`"${String(v).replace(/"/g,'""')}"`;
 const t=[["Neighbourhood","Residents 2021",`Typical minutes from ${F.a}`,...(b?[`Typical minutes from ${F.b}`]:[])],...D.HB.map((h,i)=>[h[0],POP[i],a[i],...(b?[b[i]]:[])])].map(r=>r.map(q).join(",")).join("\r\n"),e=document.createElement("a");e.href=URL.createObjectURL(new Blob(["\ufeff"+t],{type:"text/csv"}));e.download=`travel-times-${W.slug(F.a)}.csv`;e.click();setTimeout(()=>URL.revokeObjectURL(e.href),5000)}
dark.addEventListener("change",()=>RES.a&&go());
init().catch(e=>{console.error(e);say("The travel-time data could not load. Reload the page to try again.")});
