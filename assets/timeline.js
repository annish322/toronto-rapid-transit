// The network and the city's homes, year by year. Data: data/history.json from tools/research.mjs.
import {makeMap,css,esc,fmt,FC,FT,load,LINES,calm,dark} from "./map.js?v=20261231b";
const slug=s=>s.toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,""),$=s=>document.querySelector(s),r=$("#yr"),Y1=2026;
// census groups for when homes were built: [first year, last year, words]
const ERAS=[[1900,1960,"by 1960"],[1961,1980,"from 1961 to 1980"],[1981,1990,"from 1981 to 1990"],[1991,2000,"from 1991 to 2000"],[2001,2005,"from 2001 to 2005"],[2006,2010,"from 2006 to 2010"],[2011,2015,"from 2011 to 2015"],[2016,2026,"from 2016 to May 2021"]];
let H,M,timer=0,era=-1;
load("data/history.json").then(async h=>{H=h;const ys=[...new Set(H.ev.map(e=>e[0]))].sort((a,b)=>a-b);
 const step=d=>{const y=+r.value,n=d>0?ys.find(v=>v>y):[...ys].reverse().find(v=>v<y);if(n!==undefined){r.value=n;show()}return n!==undefined};
 const stop=()=>{clearInterval(timer);timer=0;$("#yplay").textContent="Play"};
 $("#yplay").onclick=()=>{if(timer){stop();return}if(+r.value>=Y1)r.value=ys[0];show();$("#yplay").textContent="Pause";timer=setInterval(()=>{if(!step(1))stop()},calm?3500:2200)};
 $("#yprev").onclick=()=>{stop();step(-1)};$("#ynext").onclick=()=>{stop();step(1)};r.oninput=()=>{stop();show()};
 const read=()=>{const y=+location.hash.slice(1);if(y>=1954&&y<=Y1)r.value=y;show()};addEventListener("hashchange",read);$("#yhomes").onchange=()=>map();read();
 M=await makeMap($("#ymap"),{bare:true,label:"Map of the transit network in the chosen year. The text beside it says what changed.",map:{zoom:10.1}});
 if(M){const m=M.map,first=m.getStyle().layers.find(l=>l.type==="symbol")?.id,w=["interpolate",["linear"],["zoom"],10,3.5,15,8];
  m.addSource("hb",{type:"geojson",data:FC(H.hb.map((h,i)=>({type:"Feature",id:i,properties:{n:h[0],s:h[1],b:h[3].map(v=>Math.round(v/h[4]))},geometry:{type:"Polygon",coordinates:[h[2]]}})))});
  m.addLayer({id:"hb",type:"fill",source:"hb",paint:{"fill-color":css("--b2"),"fill-opacity":0}},first);m.addLayer({id:"hbl",type:"line",source:"hb",paint:{"line-color":css("--panel"),"line-width":.8}},first);
  m.addSource("ln",{type:"geojson",data:FC(H.seg.map(([k,y,c,e])=>FT("LineString",c,{k,y,e:e||9999,c:k==="go"?css("--go"):k==="3"?"#4aa3df":LINES[k]})))});
  m.addLayer({id:"go",type:"line",source:"ln",filter:["==",["get","k"],"go"],layout:{"line-cap":"round"},paint:{"line-color":["get","c"],"line-width":["interpolate",["linear"],["zoom"],10,1.8,15,4]}});
  m.addLayer({id:"ln",type:"line",source:"ln",layout:{"line-cap":"round","line-join":"round"},paint:{"line-color":["get","c"],"line-width":w}});
  m.addSource("sn",{type:"geojson",data:FC(H.st.map(([n,k,y,x,z,e])=>FT("Point",[x,z],{n,k,y,e:e||9999})))});
  m.addLayer({id:"sn",type:"circle",source:"sn",paint:{"circle-color":css("--panel"),"circle-stroke-color":css("--text"),"circle-stroke-width":1.6,"circle-radius":["interpolate",["linear"],["zoom"],10,2.4,15,6]}});
  m.addLayer({id:"nw",type:"circle",source:"sn",paint:{"circle-color":css("--red"),"circle-stroke-color":"#fff","circle-stroke-width":2,"circle-radius":["interpolate",["linear"],["zoom"],10,6,15,11]}});
  m.addLayer({id:"nt",type:"symbol",source:"sn",minzoom:11.5,layout:{"text-field":["get","n"],"text-font":["Noto Sans Bold"],"text-size":12,"text-offset":[0,.9],"text-anchor":"top"},paint:{"text-color":css("--text"),"text-halo-color":css("--panel"),"text-halo-width":1.8}});
  m.on("click",e=>{const f=m.queryRenderedFeatures(e.point,{layers:["hb"]})[0];if(!f||!$("#yhomes").checked)return;const h=H.hb[f.id],b=h[3],t=b.reduce((x,y)=>x+y,0);$("#ytip").innerHTML=`<a href="../neighbourhoods/${h[1]}.html"><b>${esc(h[0])}</b></a>: ${fmt(b[era])} of its ${fmt(t)} homes standing in 2021 were built ${ERAS[era][2]}.`});map()}
 document.documentElement.dataset.ready="1"}).catch(e=>{console.error(e);$("#yev").innerHTML="<p>The timeline could not load. Reload to try again. The full list is below.</p>"});
function show(){const y=+r.value,ev=H.ev.filter(e=>e[0]===y),last=ev.length?ev:H.ev.filter(e=>e[0]<y).slice(-1),n=H.st.filter(s=>s[2]<=y&&(!s[5]||s[5]>=y)&&s[1]!=="go"),names=new Set(n.map(s=>s[0]));$("#yout").textContent=y;r.setAttribute("aria-valuetext",String(y));
 const nw=H.st.filter(s=>s[2]===y&&!H.st.some(q=>q[0]===s[0]&&q[2]<y));era=ERAS.findIndex(e=>y<=e[1]);
 $("#yev").innerHTML=`${ev.length?"":`<p class="nt">No entry for ${y}. The latest before it:</p>`}${last.map(e=>`<article>${e[4]?`<figure><img src="https://upload.wikimedia.org/wikipedia/commons/${esc(e[4][0].replace(/\/\d+px-/,"/500px-"))}" alt="${esc(e[4][4])}" referrerpolicy="no-referrer"><figcaption>${esc(e[4][4])} today. Photo: ${esc(e[4][1])}, <a href="https://commons.wikimedia.org/wiki/File:${encodeURIComponent(e[4][3])}">${esc(e[4][2])}</a></figcaption></figure>`:""}<h2>${esc(e[1])}</h2><p>${esc(e[2])} <a href="${esc(e[3])}">Source</a></p></article>`).join("")}<p class="nt">${names.size} subway and LRT stations open${nw.length?`, ${new Set(nw.map(s=>s[0])).size} of them new this year`:""}.</p><ul class="ylk">${[...new Set(nw.filter(s=>s[1]!=="go").map(s=>s[0]))].slice(0,6).map(n=>`<li><a href="../stations/${slug(n)}.html">${esc(n)} station</a></li>`).join("")}<li><a href="then-and-now.html#downtown">${y>=2025?"Compare old and new aerial photos":"See the city from the air, then and now"}</a></li>${y>=2025?'<li><a href="../#home/future/2030">Carry on to 2030, 2035 and 2040 in 3D</a></li>':""}</ul>`;
 history.replaceState(null,"","#"+y);map()}
function map(){const y=+r.value,on=$("#yhomes").checked;$("#ykey").innerHTML=on?`Stronger red: more homes per km² built ${ERAS[era][2]} and still standing in 2021.`:"";$("#ytip").textContent=on?"Choose a neighbourhood for its figure.":"";if(!M||!M.map.getLayer("nt"))return;const m=M.map,live=["all",["<=",["get","y"],y],[">=",["get","e"],y]];
 m.setFilter("go",["all",["==",["get","k"],"go"],live]);m.setFilter("ln",["all",["!=",["get","k"],"go"],live]);m.setFilter("sn",live);m.setFilter("nt",live);m.setFilter("nw",["==",["get","y"],y]);
 m.setPaintProperty("hb","fill-opacity",on?["interpolate",["linear"],["at",era,["get","b"]],0,.03,300,.2,1000,.45,3000,.75]:0)}
dark.addEventListener("change",()=>location.reload());
