// Maps and the type filter on the infrastructure pages.
import {makeMap,whenSeen,box,calm} from "./map.js?v=20261225e";
const el=document.querySelector("#imap"),only=el&&el.dataset.only;let M=null;
if(el)whenSeen(el,async()=>{M=await makeMap(el,{infra:true,only,label:only?"Map of this project":"Map of Toronto transit projects"});if(!M)return;const m=M.map;
 if(only){const p=M.infra.projects.find(p=>p.slug===only),pts=[...p.stops.map(s=>[s[1],s[2]]),...p.lines.flat().filter(c=>c[0]>-79.7&&c[0]<-79.05&&c[1]>43.55&&c[1]<43.95)];if(pts.length)m.fitBounds(box(pts),{padding:56,maxZoom:14.5,duration:0});return}
 const hit=e=>m.queryRenderedFeatures([[e.point.x-6,e.point.y-6],[e.point.x+6,e.point.y+6]],{layers:["infs","inf-build","inf-plan"]})[0];
 m.on("mousemove",e=>{m.getCanvas().style.cursor=hit(e)?"pointer":""});m.on("click",e=>{const f=hit(e);if(f)location.href=f.properties.slug+".html"})});
const bar=document.querySelector("#ibar");
if(bar){bar.hidden=false;const set=k=>{bar.querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed",b.dataset.k===k));document.querySelectorAll(".prj").forEach(p=>p.hidden=!!k&&p.dataset.k!==k);document.querySelectorAll(".igr").forEach(g=>g.hidden=!g.querySelector(".prj:not([hidden])"))};
 const read=()=>{const k=location.hash.slice(1),ok=[...bar.querySelectorAll("button")].some(b=>b.dataset.k===k);if(ok){set(k);if(k)bar.scrollIntoView({behavior:calm?"auto":"smooth"})}
  document.querySelectorAll(".sub a").forEach(a=>{const h=a.getAttribute("href").split("#")[1]||"";h===(ok?k:"")?a.setAttribute("aria-current","page"):a.removeAttribute("aria-current")})};
 bar.onclick=e=>{const b=e.target.closest("button");if(b){history.replaceState(null,"",b.dataset.k?"#"+b.dataset.k:location.pathname);set(b.dataset.k)}};addEventListener("hashchange",read);read()}
