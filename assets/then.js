// Two aligned City of Toronto aerial photos with a divider between them. Used by then-and-now, the field guides and the neighbourhood pages.
import {css,esc,fmt,FC,FT,load,whenSeen,calm} from "./map.js?v=20261225m";
import {YEARS,tiles} from "./aerial.js?v=20261225m";
const LIB="https://cdn.jsdelivr.net/npm/maplibre-gl@6.23.1/dist/maplibre-gl",STG=["Under review","Approved or in progress"];
let lib;const gl=()=>lib||(lib=(()=>{if(!document.querySelector(`link[href^="${LIB}"]`)){const l=document.createElement("link");l.rel="stylesheet";l.href=LIB+".css";document.head.append(l)}return import(LIB+".mjs")})());
const style=y=>({version:8,glyphs:"https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf",sources:{a:{type:"raster",tiles:[tiles(y)],tileSize:256,minzoom:10,maxzoom:19,attribution:"City of Toronto"}},layers:[{id:"bg",type:"background",paint:{"background-color":"#8b8b87"}},{id:"a",type:"raster",source:"a"}]});
// el: a .tn block. o: {ll,z,l,r (years),ring,n}
export async function slider(el,o){
 const q=s=>el.querySelector(s),opt=y=>YEARS.map(([v])=>`<option${v===y?" selected":""}>${v}</option>`).join("");let L=o.l||1954,Rr=o.r||2025,plan=false,A,B,m;
 el.innerHTML=`<div class="tnf"><label>Left<select class="tl0">${opt(L)}</select></label><label>Right<select class="tr0">${opt(Rr)}</select></label><label class="ck"><input type="checkbox" class="tp"> Show proposed and approved projects</label></div>
<div class="tnv"><div class="tnm b"></div><div class="tnm a"></div><b class="ty y1"></b><b class="ty y2"></b><span class="tnh" aria-hidden="true"></span><input type="range" min="0" max="100" value="50" step="1" aria-label="Move the divider between the two photos"><p class="tnw" role="status">Loading the photos…</p></div><p class="nt tnt" role="status"></p>`;
 const rg=q("input[type=range]"),va=q(".a"),lab=()=>{q(".y1").textContent=L;q(".y2").textContent=Rr+(plan?", with projects":"")},cut=()=>{va.style.clipPath=`inset(0 ${100-rg.value}% 0 0)`;q(".tnh").style.left=rg.value+"%";rg.setAttribute("aria-valuetext",`${rg.value}% ${L}, ${100-rg.value}% ${Rr}`)};
 const tip=t=>q(".tnt").innerHTML=t||"Drag the divider to compare. Drag either photo to move both, and use the buttons to zoom.";lab();cut();tip();rg.oninput=cut;
 try{m=await gl();const mk=(c,y,x)=>new m.Map({container:c,style:style(y),center:o.ll,zoom:o.z||14.6,minZoom:11,maxZoom:18.4,maxBounds:[[-79.66,43.55],[-79.09,43.88]],cooperativeGestures:true,dragRotate:false,pitchWithRotate:false,attributionControl:false,...x});
  A=mk(q(".b"),Rr,{});B=mk(q(".a"),L,{});A.addControl(new m.NavigationControl({showCompass:false}),"top-right");A.addControl(new m.AttributionControl({compact:false}));
  [A,B].forEach(x=>x.touchZoomRotate.disableRotation());A.getCanvas().setAttribute("aria-label",`Aerial photo of ${o.n}. Arrow keys move it.`);B.getCanvas().setAttribute("aria-label",`Older aerial photo of ${o.n}`);
  let busy=false;const tie=(a,b)=>a.on("move",()=>{if(busy)return;busy=true;b.jumpTo({center:a.getCenter(),zoom:a.getZoom()});busy=false});tie(A,B);tie(B,A);
  await Promise.all([A,B].map(x=>new Promise(r=>x.once("style.load",r))));q(".tnw").remove();
  [A,B].forEach(ring)}catch(e){console.error(e);q(".tnw").textContent="The aerial photos could not load. Reload to try again.";return null}
 function ring(x){if(!o.ring)return;x.addSource("ring",{type:"geojson",data:FC([FT("LineString",o.ring)])});x.addLayer({id:"ring",type:"line",source:"ring",paint:{"line-color":"#fff","line-width":2.5,"line-dasharray":[2,1.4]}})}
 const year=(x,y)=>{x.getSource("a").setTiles([tiles(y)])};
 q(".tl0").onchange=e=>{L=+e.target.value;year(B,L);lab();cut()};q(".tr0").onchange=e=>{Rr=+e.target.value;year(A,Rr);lab();cut()};
 async function projects(){let d;try{d=await load("data/dev.json")}catch(_){tip("The project list could not load. Try again.");return}
  if(!A.getSource("dv")){A.addSource("dv",{type:"geojson",data:FC(d.rows.filter(r=>r[3]<2).map(r=>FT("Point",[-79.66+r[1]/1e5,43.56+r[2]/1e5],{n:r[0],u:r[4],t:r[5],s:r[3],f:r[11]})))});
   A.addLayer({id:"dv",type:"circle",source:"dv",paint:{"circle-color":["case",["==",["get","s"],1],"#d8231b","rgba(255,255,255,.85)"],"circle-stroke-color":["case",["==",["get","s"],1],"#fff","#d8231b"],"circle-stroke-width":2.5,"circle-radius":["interpolate",["linear"],["zoom"],12,["+",3,["/",["sqrt",["get","u"]],9]],16,["+",7,["/",["sqrt",["get","u"]],4]]]}});
   A.on("click","dv",e=>{const p=e.features[0].properties;tip(`<b>${esc(p.n)}</b>: ${p.u?fmt(p.u)+" homes":"no homes"}${p.t?`, ${p.t} storeys`:""}. ${STG[p.s]}. <a href="${new URL("../development/#p="+encodeURIComponent(p.f),import.meta.url).href}">City record</a>`)});A.on("mousemove","dv",()=>A.getCanvas().style.cursor="pointer");A.on("mouseleave","dv",()=>A.getCanvas().style.cursor="")}
  A.setLayoutProperty("dv","visibility",plan?"visible":"none");tip(plan?"Filled dots are approved or in progress, hollow dots are still under review. Bigger dots have more homes. Choose one for its record. A dot marks the address, not the building’s shape.":"")}
 q(".tp").onchange=e=>{plan=e.target.checked;if(plan&&Rr!==2025){Rr=2025;q(".tr0").value=2025;year(A,Rr)}lab();projects()};
 return{go(p){o={...o,...p};[A,B].forEach(x=>{if(x.getLayer("ring")){x.removeLayer("ring");x.removeSource("ring")}ring(x)});if(p.l){L=p.l;q(".tl0").value=L;year(B,L)}if(p.r){Rr=p.r;q(".tr0").value=Rr;year(A,Rr)}lab();cut();tip();A[calm?"jumpTo":"flyTo"]({center:o.ll,zoom:o.z||14.6})},plan(v){if(plan!==v)q(".tp").click()}}}
document.querySelectorAll(".tn[data-o]").forEach(e=>whenSeen(e,()=>slider(e,JSON.parse(e.dataset.o))));

// the full page: presets, any neighbourhood, and what is known about the place
const pg=document.querySelector("#tnpage");
if(pg){const P=JSON.parse(document.querySelector("#tnp").textContent),sel=document.querySelector("#tnh"),info=document.querySelector("#tni"),W=await import("./walk.js?v=20261225m"),D=await load("data/places.json");let S=null;
 const show=async(k,first)=>{const p=P.places.find(x=>x.k===k),h=p?null:D.HB.find(h=>W.slug(h[0])===k);if(!p&&!h)return;
  document.querySelectorAll("#tnb button").forEach(b=>b.setAttribute("aria-pressed",b.dataset.k===k));sel.value=h?k:"";
  const c=h&&[0,1].map(i=>{const v=h[2].map(q=>q[i]);return(Math.min(...v)+Math.max(...v))/2}),o=p?{ll:p.ll,z:p.z,l:p.l,r:p.r,ring:null,n:p.n}:{ll:W.lonlat(...c),z:13.6,l:1954,r:2025,ring:h[2].concat([h[2][0]]).map(q=>W.lonlat(...q)),n:h[0]};
  document.querySelectorAll("#tni>section").forEach(s=>s.hidden=s.dataset.k!==(p?k:"_"));if(h){const b=P.hoods[h[0]];document.querySelector("#tnhd").innerHTML=`<h2>${esc(h[0])}</h2>${b?`<p>${b}</p>`:""}<p><a href="../neighbourhoods/${k}.html">Full profile of ${esc(h[0])}</a></p>`}
  if(S)S.go(o);else S=await slider(pg,o);if(!first)history.replaceState(null,"","#"+k)};
 sel.insertAdjacentHTML("beforeend",D.HB.map(h=>h[0]).sort((a,b)=>a.localeCompare(b)).map(n=>`<option value="${W.slug(n)}">${esc(n)}</option>`).join(""));
 document.querySelector("#tnb").onclick=e=>{const b=e.target.closest("button");if(b)show(b.dataset.k)};sel.onchange=()=>sel.value&&show(sel.value);
 const read=f=>show(location.hash.slice(1)||P.places[0].k,f);addEventListener("hashchange",()=>read());await read(true);if(!S)await show(P.places[0].k,true);document.documentElement.dataset.ready="1"}
