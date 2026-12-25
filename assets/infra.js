// Maps and the type filter on the infrastructure pages.
import {makeMap,whenSeen,box,calm} from "./map.js?v=20261225k";
const el=document.querySelector("#imap"),only=el&&el.dataset.only;let M=null;
if(el)whenSeen(el,async()=>{M=await makeMap(el,{infra:true,only,label:only?"Map of this project":"Map of Toronto transit projects"});if(!M)return;const m=M.map;
 if(only){const p=M.infra.projects.find(p=>p.slug===only),pts=[...p.stops.map(s=>[s[1],s[2]]),...p.lines.flat().filter(c=>c[0]>-79.7&&c[0]<-79.05&&c[1]>43.55&&c[1]<43.95)];if(pts.length)m.fitBounds(box(pts),{padding:56,maxZoom:14.5,duration:0});return}
 const hit=e=>m.queryRenderedFeatures([[e.point.x-6,e.point.y-6],[e.point.x+6,e.point.y+6]],{layers:["infs","inf-build","inf-plan"]})[0];
 m.on("mousemove",e=>{m.getCanvas().style.cursor=hit(e)?"pointer":""});m.on("click",e=>{const f=hit(e);if(f)location.href=f.properties.slug+".html"});paint()});
// the map follows the filters below it and the three switches above it
const F={k:"",s:""},tog=document.querySelector("#mtog"),PLAN=["design","study","pause"];
function paint(){if(!M||only||!tog)return;const m=M.map,on=v=>tog.querySelector(`[value=${v}]`).checked,sts=[...(on("now")?["open"]:[]),...(on("build")?["build"]:[]),...(on("plan")?PLAN:[])].filter(s=>!F.s||s===F.s),k=F.k?["==",["get","k"],F.k]:true,of=l=>["all",["in",["get","s"],["literal",l]],k];
 m.setFilter("inf-build",of(sts.filter(s=>s==="build")));m.setFilter("inf-open",of(sts.filter(s=>s==="open")));m.setFilter("inf-plan",of(sts.filter(s=>PLAN.includes(s))));for(const id of["inf-bed","infs","infs-t"])m.setFilter(id,of(sts));
 for(const id of["rail-go","rail-ttc","stn","stn-t"])m.setLayoutProperty(id,"visibility",on("now")?"visible":"none")}
if(tog){tog.hidden=false;tog.onchange=paint}
const bar=document.querySelector("#ibar");
if(bar){bar.hidden=false;const set=k=>{F.k=k;show()},show=()=>{bar.querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed","k" in b.dataset?b.dataset.k===F.k:b.dataset.s===F.s));document.querySelectorAll(".prj").forEach(p=>p.hidden=!!F.k&&p.dataset.k!==F.k||!!F.s&&p.dataset.s!==F.s);document.querySelectorAll(".igr").forEach(g=>g.hidden=!g.querySelector(".prj:not([hidden])"));document.querySelector("#inone").textContent=document.querySelector(".prj:not([hidden])")?"":"No project matches both filters.";paint()};
 const read=()=>{const k=location.hash.slice(1),ok=[...bar.querySelectorAll("button")].some(b=>b.dataset.k===k);if(ok){set(k);if(k)bar.scrollIntoView({behavior:calm?"auto":"smooth"})}
  document.querySelectorAll(".sub a").forEach(a=>{const h=a.getAttribute("href").split("#")[1]||"";h===(ok?k:"")?a.setAttribute("aria-current","page"):a.removeAttribute("aria-current")})};
 bar.onclick=e=>{const b=e.target.closest("button");if(b&&"s" in b.dataset){F.s=b.dataset.s;show()}else if(b){history.replaceState(null,"",b.dataset.k?"#"+b.dataset.k:location.pathname);set(b.dataset.k)}};addEventListener("hashchange",read);read()}
