// One map setup for the Development, Infrastructure and profile pages. The Area explorer in index.html has its own 3D map.
const LIB="https://cdn.jsdelivr.net/npm/maplibre-gl@6.23.1/dist/maplibre-gl",UP=new URL("../",import.meta.url);
export const dark=matchMedia("(prefers-color-scheme: dark)"),calm=matchMedia("(prefers-reduced-motion: reduce)").matches;
export const css=n=>getComputedStyle(document.documentElement).getPropertyValue(n).trim();
export const FC=f=>({type:"FeatureCollection",features:f}),FT=(t,c,p={})=>({type:"Feature",properties:p,geometry:{type:t,coordinates:c}});
export const LINES={1:"#f2bd00",2:"#009a4c",4:"#b0358f",5:"#ee7a17",6:"#7d8790"};
export const esc=s=>String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/"/g,"&quot;"),fmt=n=>Math.round(n).toLocaleString("en-CA");
export const V=new URL(import.meta.url).search;
const memo={};export const load=f=>memo[f]||(memo[f]=fetch(new URL(f+V,UP)).then(r=>{if(!r.ok)throw new Error(f+" "+r.status);return r.json()}).catch(e=>{delete memo[f];throw e}));
export const whenSeen=(el,fn)=>{if(!("IntersectionObserver" in window))return fn();const o=new IntersectionObserver(a=>{if(a.some(e=>e.isIntersecting)){o.disconnect();fn()}},{rootMargin:"300px"});o.observe(el)};
const LOC={"CooperativeGesturesHandler.WindowsHelpText":"Hold Ctrl and scroll to zoom","CooperativeGesturesHandler.MacHelpText":"Hold ⌘ and scroll to zoom","CooperativeGesturesHandler.MobileHelpText":"Use two fingers to move the map"};
export const box=pts=>pts.reduce((b,p)=>[[Math.min(b[0][0],p[0]),Math.min(b[0][1],p[1])],[Math.max(b[1][0],p[0]),Math.max(b[1][1],p[1])]],[[180,90],[-180,-90]]);

// Existing lines and stations are always drawn. infra: also draw the projects in data/infra.json; only: just one of them.
export async function makeMap(el,o={}){
 const say=t=>{let p=el.parentElement.querySelector(".mapmsg");if(!t){p&&p.remove();return}if(!p){p=document.createElement("p");p.className="mapmsg";p.setAttribute("role","status");el.after(p)}p.textContent=t};
 say("Loading the map…");
 try{
  if(!document.createElement("canvas").getContext("webgl2"))throw new Error("webgl");
  const l=document.createElement("link");l.rel="stylesheet";l.href=LIB+".css";document.head.append(l);
  const [m,rail,infra]=await Promise.all([import(LIB+".mjs"),load("data/rail.json"),load("data/infra.json")]);
  const map=new m.Map({container:el,style:`https://tiles.openfreemap.org/styles/${dark.matches?"dark":"positron"}`,center:[-79.385,43.705],zoom:10.2,minZoom:8.5,maxBounds:[[-80.4,43.2],[-78.5,44.4]],cooperativeGestures:true,locale:LOC,attributionControl:{compact:true},dragRotate:false,pitchWithRotate:false,...o.map});
  map.addControl(new m.NavigationControl({showCompass:false}),"top-right");map.touchZoomRotate.disableRotation();
  map.getCanvas().setAttribute("aria-label",o.label||"Map. Use the arrow keys to move, and plus and minus to zoom.");
  await new Promise((ok,no)=>{const t=setTimeout(()=>no(new Error("timeout")),20000);map.once("style.load",()=>{clearTimeout(t);ok()})});
  if(o.bare){say("");return{map,infra,rail,m}} // the network map draws its own layers
  const w=(a,b)=>["interpolate",["linear"],["zoom"],10,a,15,b],txt=css("--text"),pan=css("--panel");
  map.addSource("rail",{type:"geojson",data:FC([...Object.values(rail.go).map(c=>FT("LineString",c,{t:"go",c:dark.matches?"#5c9c7c":"#7fa893"})),...Object.entries(rail.ttc).map(([k,c])=>FT("LineString",c,{t:"ttc",c:LINES[k]}))])});
  map.addSource("stn",{type:"geojson",data:FC(infra.stations.map(s=>FT("Point",[s[1],s[2]],{n:s[0],k:s[3]})))});
  const pr=infra.projects.filter(p=>o.only?p.slug===o.only:o.infra&&!p.wide);
  map.addSource("inf",{type:"geojson",data:FC(pr.flatMap(p=>(p.lines||[]).map(c=>FT("LineString",c,{c:p.c,s:p.s,slug:p.slug,k:p.kind}))))});
  map.addSource("infs",{type:"geojson",data:FC(pr.flatMap(p=>(p.stops||[]).map(s=>FT("Point",[s[1],s[2]],{n:s[0],c:p.c,slug:p.slug,p:p.n,s:p.s,k:p.kind}))))});
  const ln=(id,src,f,wd,x={})=>map.addLayer({id,type:"line",source:src,filter:f,layout:{"line-join":"round",...(x["line-dasharray"]?{}:{"line-cap":"round"})},paint:{"line-color":["get","c"],"line-width":wd,...x}});
  ln("rail-go","rail",["==",["get","t"],"go"],w(1,2.5));ln("rail-ttc","rail",["==",["get","t"],"ttc"],w(2,6),{"line-opacity":pr.length?.55:1});
  ln("inf-bed","inf",["!=",["get","s"],"x"],w(6,12),{"line-color":pan});
  ln("inf-build","inf",["==",["get","s"],"build"],w(3.5,8),{"line-dasharray":[2,.6]});ln("inf-open","inf",["==",["get","s"],"open"],w(3.5,8));
  ln("inf-plan","inf",["in",["get","s"],["literal",["design","study","pause"]]],w(3,6),{"line-dasharray":[.9,1.1]});
  map.addLayer({id:"stn",type:"circle",source:"stn",minzoom:10.5,filter:["<",["get","k"],2],paint:{"circle-color":pan,"circle-stroke-color":txt,"circle-stroke-width":w(1,2.4),"circle-radius":w(1.8,6)}});
  map.addLayer({id:"infs",type:"circle",source:"infs",paint:{"circle-color":pan,"circle-stroke-color":["get","c"],"circle-stroke-width":w(2.4,4),"circle-radius":w(3.4,8)}});
  const lab=(id,src,z,x={})=>map.addLayer({id,type:"symbol",source:src,minzoom:z,layout:{"text-field":["get","n"],"text-font":["Noto Sans Bold"],"text-size":w(11,14),"text-offset":[0,.9],"text-anchor":"top","text-optional":true,...x},paint:{"text-color":txt,"text-halo-color":pan,"text-halo-width":1.8}});
  lab("stn-t","stn",12.4);map.setFilter("stn-t",["<",["get","k"],2]);lab("infs-t","infs",o.only?9:11.4);
  say("");return{map,infra,rail,m}
 }catch(e){el.hidden=true;say(e.message==="webgl"?"This browser has graphics turned off, so the map can’t be shown. Everything else on the page still works.":"The map could not load. Everything else on the page still works. Reload to try again.");return null}}
