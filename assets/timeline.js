// The network and the city's homes, year by year. Data: data/history.json from tools/research.mjs.
import {makeMap,css,esc,fmt,FC,FT,load,LINES,calm,dark} from "./map.js?v=20261231f";
const slug=s=>s.toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,""),$=s=>document.querySelector(s),r=$("#yr"),Y1=2026;
// census groups for when homes were built: [first year, last year, words]
const ERAS=[[1900,1960,"by 1960"],[1961,1980,"from 1961 to 1980"],[1981,1990,"from 1981 to 1990"],[1991,2000,"from 1991 to 2000"],[2001,2005,"from 2001 to 2005"],[2006,2010,"from 2006 to 2010"],[2011,2015,"from 2011 to 2015"],[2016,2026,"from 2016 to May 2021"]];
let H,M,timer=0,era=-1;
// pos is the year on screen, with a fraction while it moves. goal is where it is going, sel the whole year the text describes
let pos=1954,vel=0,goal=1954,sel=0,drag=false,raf=0,last=0,shadeNow=null;
const lim=(x,a,b)=>Math.max(a,Math.min(b,x)),Y0=+r.min;
function go(y,now){goal=lim(y,Y0,Y1);if(calm||now){pos=goal;vel=0;paint();settle();return}if(!raf){last=performance.now();raf=requestAnimationFrame(tick)}}
// a critically damped spring: it can be given a new goal at any moment without a jolt, and never overshoots
function tick(t){raf=0;const dt=Math.min(1,Math.max(0,(t-last)/1000)),w=drag?34:11;last=t;const x=pos-goal,k=(vel+w*x)*dt,e=Math.exp(-w*dt);pos=goal+(x+k)*e;vel=(vel-w*k)*e;
 const there=Math.abs(pos-goal)<.01&&Math.abs(vel)<.1;if(there){pos=goal;vel=0}const fading=paint(dt);
 if(there&&!drag&&goal%1===0)settle();if(!there||fading)raf=requestAnimationFrame(tick)}
let textT=0;
function paint(dt=1){const y=Math.round(pos);if(!drag)r.value=pos;if($("#yout").textContent!==String(y)){$("#yout").textContent=y;r.setAttribute("aria-valuetext",String(y))}
 // a long drag or a slow roll still brings the text along
 if(y!==sel&&!textT)textT=setTimeout(()=>{textT=0;if(Math.round(pos)!==sel&&Math.abs(vel)<7)show(Math.round(pos))},140);
 return drawn(dt)}
function settle(){if(goal%1)return;clearTimeout(textT);textT=0;if(goal!==sel)show(goal);history.replaceState(null,"","#"+goal)}
load("data/history.json").then(async h=>{H=h;const ys=[...new Set(H.ev.map(e=>e[0]))].sort((a,b)=>a-b);
 const step=d=>{const y=Math.round(goal),n=d>0?ys.find(v=>v>y):[...ys].reverse().find(v=>v<y);if(n!==undefined)go(n);return n!==undefined};
 const stop=()=>{clearInterval(timer);timer=0;$("#yplay").textContent="Play"};
 $("#yplay").onclick=()=>{if(timer){stop();return}if(goal>=Y1)go(ys[0]);else step(1);$("#yplay").textContent="Pause";timer=setInterval(()=>{if(!step(1))stop()},calm?3500:2600)};
 $("#yprev").onclick=()=>{stop();step(-1)};$("#ynext").onclick=()=>{stop();step(1)};
 // the slider moves freely under the finger and comes to rest on a whole year. Keys still move one year at a time
 r.step="any";r.onpointerdown=()=>{drag=true};
 const drop=()=>{if(!drag)return;drag=false;pos=+r.value;vel=0;go(Math.round(pos))};addEventListener("pointerup",drop);addEventListener("pointercancel",drop);r.onchange=drop;
 r.oninput=()=>{stop();const v=+r.value;if(drag)go(v);else{const y=Math.round(goal);go(Math.abs(v-y)<1?y+Math.sign(v-y):Math.round(v))}};
 r.onkeydown=e=>{const y=Math.round(goal),n={ArrowRight:y+1,ArrowUp:y+1,ArrowLeft:y-1,ArrowDown:y-1,PageUp:y+10,PageDown:y-10,Home:Y0,End:Y1}[e.key];if(n===undefined||e.ctrlKey||e.altKey||e.metaKey)return;e.preventDefault();stop();go(n)};
 // the mouse wheel over the year bar rolls through the years: one notch is one year, a trackpad moves freely. It answers only
 // once the pointer has moved onto the bar, so scrolling down the page never gets caught, and at either end the page scrolls on
 const bar=$(".yb");let armed=false,at="",roll=0;addEventListener("scroll",()=>{armed=false},{passive:true});
 bar.addEventListener("pointermove",e=>{const k=e.screenX+","+e.screenY;if(at&&k!==at)armed=true;at=k});bar.addEventListener("pointerleave",()=>{armed=false;at=""});
 bar.addEventListener("wheel",e=>{if(!armed||e.ctrlKey||drag)return;const d=Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY,px=d*[1,33,400][e.deltaMode];if(!px)return;if(px>0?goal>=Y1:goal<=Y0){if(!roll)return;e.preventDefault();return}
  e.preventDefault();stop();const notch=Math.abs(px)>=50;go(notch?Math.round(goal)+Math.sign(px)*Math.max(1,Math.round(Math.abs(px)/120)):goal+px/45);clearTimeout(roll);roll=setTimeout(()=>{roll=0;go(Math.round(goal))},170)},{passive:false});
 const read=now=>{const y=+location.hash.slice(1);go(y>=Y0&&y<=Y1?Math.round(y):Math.round(goal),now)};addEventListener("hashchange",()=>read(false));$("#yhomes").onchange=()=>{key();go(goal)};
 $("#yout").setAttribute("aria-live","off");room();let wide=innerWidth;addEventListener("resize",()=>{if(innerWidth!==wide){wide=innerWidth;room()}});document.fonts?.ready.then(room);read(true);
 M=await makeMap($("#ymap"),{bare:true,label:"Map of the transit network in the chosen year. The text beside it says what changed.",map:{zoom:10.1}});
 if(M){const m=M.map,first=m.getStyle().layers.find(l=>l.type==="symbol")?.id,w=["interpolate",["linear"],["zoom"],10,3.5,15,8];
  m.addSource("hb",{type:"geojson",data:FC(H.hb.map((h,i)=>({type:"Feature",id:i,properties:{n:h[0],s:h[1],b:h[3].map(v=>Math.round(v/h[4]))},geometry:{type:"Polygon",coordinates:[h[2]]}})))});
  m.addLayer({id:"hb",type:"fill",source:"hb",paint:{"fill-color":css("--b2"),"fill-opacity":["number",["feature-state","o"],0]}},first);m.addLayer({id:"hbl",type:"line",source:"hb",paint:{"line-color":css("--panel"),"line-width":.8}},first);
  const O=["number",["feature-state","o"],0],N=["number",["feature-state","n"],0],id=(f,i)=>({...f,id:i});m.addSource("ln",{type:"geojson",data:FC(H.seg.map(([k,y,c,e],i)=>id(FT("LineString",c,{k,y,e:e||9999,c:k==="go"?css("--go"):k==="3"?"#4aa3df":LINES[k]}),i)))});
  m.addLayer({id:"go",type:"line",source:"ln",filter:["==",["get","k"],"go"],layout:{"line-cap":"round"},paint:{"line-color":["get","c"],"line-opacity":O,"line-width":["interpolate",["linear"],["zoom"],10,1.8,15,4]}});
  m.addLayer({id:"ln",type:"line",source:"ln",filter:["!=",["get","k"],"go"],layout:{"line-cap":"round","line-join":"round"},paint:{"line-color":["get","c"],"line-opacity":O,"line-width":w}});
  m.addSource("sn",{type:"geojson",data:FC(H.st.map(([n,k,y,x,z,e],i)=>id(FT("Point",[x,z],{n,k,y,e:e||9999}),i)))});
  m.addLayer({id:"sn",type:"circle",source:"sn",paint:{"circle-color":css("--panel"),"circle-stroke-color":css("--text"),"circle-stroke-width":1.6,"circle-opacity":O,"circle-stroke-opacity":O,"circle-radius":["interpolate",["linear"],["zoom"],10,2.4,15,6]}});
  m.addLayer({id:"nw",type:"circle",source:"sn",paint:{"circle-color":css("--red"),"circle-stroke-color":"#fff","circle-stroke-width":2,"circle-opacity":N,"circle-stroke-opacity":N,"circle-radius":["interpolate",["linear"],["zoom"],10,["+",2.4,["*",3.6,N]],15,["+",6,["*",5,N]]]}});
  m.addLayer({id:"nt",type:"symbol",source:"sn",minzoom:11.5,layout:{"text-field":["get","n"],"text-font":["Noto Sans Bold"],"text-size":12,"text-offset":[0,.9],"text-anchor":"top"},paint:{"text-color":css("--text"),"text-halo-color":css("--panel"),"text-halo-width":1.8}});
  m.on("click",e=>{const f=m.queryRenderedFeatures(e.point,{layers:["hb"]})[0];if(!f||!$("#yhomes").checked)return;const h=H.hb[f.id],b=h[3],t=b.reduce((x,y)=>x+y,0);$("#ytip").innerHTML=`<a href="../neighbourhoods/${h[1]}.html"><b>${esc(h[0])}</b></a>: ${fmt(b[era])} of its ${fmt(t)} homes standing in 2021 were built ${ERAS[era][2]}.`});names();drawn()}
 document.documentElement.dataset.ready="1"}).catch(e=>{console.error(e);$("#yev").innerHTML="<p>The timeline could not load. Reload to try again. The full list is below.</p>"});
const pic=e=>"https://upload.wikimedia.org/wikipedia/commons/"+esc(e[4][0].replace(/\/\d+px-/,"/500px-"));
function text(y){const ev=H.ev.filter(e=>e[0]===y),last=ev.length?ev:H.ev.filter(e=>e[0]<y).slice(-1),names=new Set(H.st.filter(s=>s[2]<=y&&(!s[5]||s[5]>=y)&&s[1]!=="go").map(s=>s[0])),nw=H.st.filter(s=>s[2]===y&&!H.st.some(q=>q[0]===s[0]&&q[2]<y));
 return`<p class="nt">${ev.length?`${y}`:`No entry for ${y}. The latest before it, from ${last[0][0]}:`}</p>${last.map(e=>`<article>${e[4]?`<figure><img src="${pic(e)}" alt="${esc(e[4][4])}" referrerpolicy="no-referrer"><figcaption>${esc(e[4][4])} today. Photo: ${esc(e[4][1])}, <a href="https://commons.wikimedia.org/wiki/File:${encodeURIComponent(e[4][3])}">${esc(e[4][2])}</a></figcaption></figure>`:""}<h2>${esc(e[1])}</h2><p>${esc(e[2])} <a href="${esc(e[3])}">Source</a></p></article>`).join("")}<p class="nt">${names.size} subway and LRT stations open${nw.length?`, ${new Set(nw.map(s=>s[0])).size} of them new this year`:""}.</p><ul class="ylk">${[...new Set(nw.filter(s=>s[1]!=="go").map(s=>s[0]))].slice(0,6).map(n=>`<li><a href="../stations/${slug(n)}.html">${esc(n)} station</a></li>`).join("")}<li><a href="then-and-now.html#downtown">${y>=2025?"Compare old and new aerial photos":"See the city from the air, then and now"}</a></li>${y>=2025?'<li><a href="../#home/future/2030">Carry on to 2030, 2035 and 2040 in 3D</a></li>':""}</ul>`}
// the panel keeps the height of its longest entry, so the map and the page below stay where they are
function room(){const box=$("#yev"),t=document.createElement("div");t.className="yl";t.style.visibility="hidden";t.setAttribute("aria-hidden","true");box.append(t);let h=0;for(const y of new Set(H.ev.flatMap(e=>[e[0],e[0]+1])))if(y<=Y1){t.innerHTML=text(y).replace(/<img src="[^"]*"/g,"<img");h=Math.max(h,t.offsetHeight)}t.remove();box.style.setProperty("--yh",h+"px")}
// new text fades in over the old, which stays put underneath until it is covered: what both share does not flicker
let turn=0;async function show(y){sel=y;era=ERAS.findIndex(e=>y<=e[1]);key();names();const me=++turn,box=$("#yev"),old=[...box.children],n=document.createElement("div");n.className="yl";n.innerHTML=text(y);
 const i=n.querySelector("img");if(i&&old.length&&!calm)await Promise.race([i.decode().catch(()=>{}),new Promise(k=>setTimeout(k,350))]);if(me!==turn)return;
 const had=[...box.children];had.forEach(o=>{o.inert=true;o.setAttribute("aria-hidden","true")});box.append(n);const end=()=>had.forEach(o=>o.remove());if(calm||!had.length)end();else n.animate({opacity:[0,1]},{duration:280,easing:"ease-out"}).finished.then(end,end);
 if(!navigator.connection?.saveData){const k=H.ev.findIndex(e=>e[0]>y);for(const e of[H.ev[k],H.ev.findLast(e=>e[0]<y)])if(e?.[4]){const p=new Image();p.referrerPolicy="no-referrer";p.src=pic(e)}}}
function key(){const on=$("#yhomes").checked;$("#ykey").innerHTML=on?`Stronger red: more homes per km² built ${ERAS[era][2]} and still standing in 2021.`:"";$("#ytip").textContent=on?"Choose a neighbourhood for its figure.":""}
function names(){if(M?.map.getLayer("nt"))M.map.setFilter("nt",["all",["<=",["get","y"],sel],[">=",["get","e"],sel]])}
// a line fades in over the year before it opens and out over the year after it closes, so any whole year shows exactly what was open
const was=new Map(),put=(src,id,k,v)=>{const q=src+id+k;v=Math.round(v*100)/100;if(was.get(q)===v)return;was.set(q,v);M.map.setFeatureState({source:src,id},{[k]:v})};
const RAMP=[[0,.03],[300,.2],[1000,.45],[3000,.75]],ramp=v=>{for(let i=1;i<4;i++)if(v<=RAMP[i][0]){const[a,b]=RAMP[i-1],[c,d]=RAMP[i];return b+(d-b)*(v-a)/(c-a)}return .75};
function drawn(dt=1){if(!M?.map.getLayer("nt"))return false;const o=(y,e)=>lim(pos-y+1,0,1)*lim((e||9999)+1-pos,0,1);H.seg.forEach((s,i)=>put("ln",i,"o",o(s[1],s[3])));H.st.forEach((s,i)=>{put("sn",i,"o",o(s[2],s[5]));put("sn",i,"n",lim(1-Math.abs(pos-s[2]),0,1))});
 const on=$("#yhomes").checked,g=Math.max(0,ERAS.findIndex(e=>Math.round(pos)<=e[1])),k=calm?1:1-Math.exp(-dt*8);let more=false;shadeNow??=H.hb.map(()=>0);
 H.hb.forEach((h,i)=>{const to=on?ramp(h[3][g]/h[4]):0,d=to-shadeNow[i];if(Math.abs(d)<.006)shadeNow[i]=to;else{shadeNow[i]+=d*k;more=true}put("hb",i,"o",shadeNow[i])});return more}
dark.addEventListener("change",()=>location.reload());
