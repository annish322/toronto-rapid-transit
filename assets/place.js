// Tabs and the small map on station and neighbourhood pages. Without JavaScript every section simply shows, one after another.
import {makeMap,whenSeen,box,css,esc,fmt,FC,FT} from "./map.js?v=20261231g";
import {data,STG} from "./panel.js?v=20261231g";
const bar=document.querySelector("#tabs"),secs=[...document.querySelectorAll("[data-tab]")];
if(bar&&secs.length){
 bar.innerHTML=secs.map(s=>`<button type="button" role="tab" id="t-${s.id}" aria-controls="${s.id}">${esc(s.dataset.tab)}</button>`).join("");bar.setAttribute("role","tablist");bar.hidden=false;
 const btn=[...bar.children],pick=(i,o={})=>{secs.forEach((s,j)=>{s.hidden=j!==i;btn[j].setAttribute("aria-selected",j===i);btn[j].tabIndex=j===i?0:-1});if(o.url)history.replaceState(null,"","#"+secs[i].id);if(o.focus)btn[i].focus();if(o.top&&bar.getBoundingClientRect().top<=1)scrollTo({top:scrollY+bar.previousElementSibling.getBoundingClientRect().bottom+34})};
 secs.forEach(s=>{s.setAttribute("role","tabpanel");s.setAttribute("aria-labelledby","t-"+s.id)});
 btn.forEach((b,i)=>{b.onclick=()=>pick(i,{url:1,top:1});b.onkeydown=e=>{const d={ArrowRight:1,ArrowLeft:-1,Home:-i,End:-1-i}[e.key];if(d!==undefined){e.preventDefault();pick((i+d+btn.length)%btn.length,{url:1,focus:1})}}});
 const read=()=>{const i=secs.findIndex(s=>"#"+s.id===location.hash);pick(Math.max(0,i))};read();addEventListener("hashchange",read);
 addEventListener("beforeprint",()=>secs.forEach(s=>s.hidden=false));addEventListener("afterprint",read)}
if(document.querySelector(".tn[data-o]"))import("./then.js?v=20261231g");
document.querySelectorAll("[data-gal]").forEach(g=>{const b=g.querySelector(".galb");if(!b)return;b.hidden=false;b.onclick=e=>{const t=e.target.closest("button");if(!t)return;b.querySelectorAll("button").forEach(x=>x.setAttribute("aria-pressed",x===t));g.querySelectorAll("li").forEach(l=>l.hidden=t.dataset.c!==""&&l.dataset.c!==t.dataset.c)}});
// every project near a station, by distance and status
const dvf=document.querySelector("#dvf");
if(dvf){const A=JSON.parse(document.querySelector("#dvd").textContent),L=document.querySelector("#dvl"),B=document.querySelector("#dvm"),S=["Under review","Approved or in progress","Built"];let n=10;
 const draw=()=>{const m=+dvf.m.value,s=dvf.s.value,v=A.filter(x=>x[4]<=m&&(s===""||x[3]===+s)),h=v.filter(x=>x[3]<2).reduce((t,x)=>t+x[1],0);document.querySelector("#dvn").textContent=v.length?`${fmt(v.length)} ${v.length===1?"project":"projects"}${h?`, with ${fmt(h)} homes not yet built`:""}`:"None at this distance and status.";
  L.innerHTML=v.slice(0,n).map(x=>`<li><a href="../development/#p=${encodeURIComponent(x[5])}">${esc(x[0])}</a><span>${x[1]?fmt(x[1])+" homes":"No homes"}${x[2]?`, ${x[2]} storeys`:""}</span><small>${S[x[3]]}, ${Math.max(1,Math.round(x[4]/80))} min walk${x[3]<2?`. <a href="../#home/project/${encodeURIComponent(x[5])}">See it in 3D</a>`:""}</small></li>`).join("");B.hidden=v.length<=n};
 dvf.onchange=()=>{n=10;draw()};B.onclick=()=>{const k=n;n+=20;draw();L.children[k]?.querySelector("a").focus()};draw()}
const el=document.querySelector("#pmap");
if(el)whenSeen(el,async()=>{const q=JSON.parse(document.querySelector("#pdata").textContent),M=await makeMap(el,{infra:true,label:"Map of "+q.n,map:{center:q.ll,zoom:14.3}});if(!M)return;const m=M.map,tip=document.querySelector("#ptip"),say=tip.innerHTML,txt=css("--text"),pan=css("--panel");
 let D;try{D=await data()}catch(_){return}
 if(q.ring){m.addSource("ring",{type:"geojson",data:FC([FT("Polygon",[q.ring])])});m.addLayer({id:"ring-f",type:"fill",source:"ring",paint:{"fill-color":"#d8231b","fill-opacity":.07}},"rail-go");m.addLayer({id:"ring-l",type:"line",source:"ring",paint:{"line-color":"#d8231b","line-width":3}},"rail-go");m.fitBounds(box(q.ring),{padding:24,duration:0})}
 m.addSource("dv",{type:"geojson",data:FC(q.dev.map(d=>FT("Point",[d[6],d[7]],{n:d[0],u:d[1],s:d[3],id:d[5]})))});m.addSource("lm",{type:"geojson",data:FC(q.lm.filter(i=>D.lm[i]).map(i=>FT("Point",[D.lm[i][1],D.lm[i][2]],{n:D.lm[i][0],d:D.lm[i][3],w:D.lm[i][8]})))});
 m.addLayer({id:"dv",type:"circle",source:"dv",paint:{"circle-color":["case",[">",["get","s"],0],["case",["==",["get","s"],3],css("--s3"),css("--s1")],pan],"circle-stroke-color":["case",[">",["get","s"],0],"#fff",css("--s0")],"circle-stroke-width":2,"circle-radius":["min",18,["+",6,["/",["sqrt",["max",0,["get","u"]]],4]]]}});
 m.addLayer({id:"lm",type:"circle",source:"lm",paint:{"circle-color":"#a86f00","circle-stroke-color":"#fff","circle-stroke-width":2,"circle-radius":7}});
 m.addLayer({id:"lm-t",type:"symbol",source:"lm",minzoom:13,layout:{"text-field":["get","n"],"text-font":["Noto Sans Bold"],"text-size":12.5,"text-offset":[0,.9],"text-anchor":"top","text-max-width":9},paint:{"text-color":txt,"text-halo-color":pan,"text-halo-width":2}});
 const at=e=>m.queryRenderedFeatures([[e.point.x-7,e.point.y-7],[e.point.x+7,e.point.y+7]],{layers:["lm","dv","infs","stn"]})[0];
 m.on("mousemove",e=>{m.getCanvas().style.cursor=at(e)?"pointer":""});
 m.on("click",e=>{const f=at(e),p=f&&f.properties;tip.innerHTML=!f?say:f.layer.id==="dv"?`<b>${esc(p.n)}</b>, ${p.u?fmt(p.u)+" homes":"no homes"}. ${STG[p.s]}. <a href="../development/#p=${encodeURIComponent(p.id)}">Details</a>`:f.layer.id==="lm"?`<b>${esc(p.n)}</b>. ${esc(p.d)} <a href="https://en.wikipedia.org/wiki/${encodeURIComponent(p.w)}">Wikipedia</a>`:f.layer.id==="infs"?`<b>${esc(p.n)}</b>, <a href="../infrastructure/${p.slug}.html">${esc(p.p)}</a>`:`<b>${esc(p.n)}</b>. <a href="../#explore/${encodeURIComponent(p.n)}">Open on the network map</a>`})});
