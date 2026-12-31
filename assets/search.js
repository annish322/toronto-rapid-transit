// The search box in the header of every page: stations, neighbourhoods, landmarks, projects, developments and street addresses.
import {load,esc,fmt,LINES} from "./map.js?v=20261231b";
const inp=document.querySelector("#hq"),ul=document.querySelector("#hq-l"),UP=new URL("../",import.meta.url),to=u=>new URL(u,UP).href,enc=encodeURIComponent;
const nz=s=>s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f’'.]/g,"").replace(/[-–\s]+/g," ").trim();
const OLD={"dundas":"TMU","eglinton west":"Cedarvale","downsview":"Sheppard West","vaughan metropolitan centre":"Vaughan MC","yonge and bloor":"Bloor-Yonge","yonge bloor":"Bloor-Yonge"},GR=["Stations","Neighbourhoods","Landmarks","Transit projects","Developments","Guided tours","Stories and articles","Guides and tools"];
let D=null,go=[],ai=-1,tok=0;
// data/search.json row: [group, name, address on this site, small print, size used to rank, extra]
const data=()=>load("data/search.json").then(a=>D=D||a.map(r=>({g:r[0]<5?r[0]:r[2].startsWith("tours/")?5:/^(Story|Article|Unbuilt plan|History)$/.test(r[3])?6:7,n:r[1],u:r[2],t:r[3],w:r[4]||0,x:r[5],k:nz(r[1])})));
const score=(o,q,qs)=>o.k===q||o.g===0&&o.k===qs?0:o.k.startsWith(q)||o.g===0&&o.k.startsWith(qs)?1:o.k.split(" ").some(w=>w.startsWith(q))||o.k.includes(" "+q)?2:q.length>2&&o.k.includes(q)?3:9;
const bul=k=>`<i style="display:inline-grid;place-items:center;width:1.5em;height:1.5em;border-radius:50%;margin-right:4px;font:600 .8em/1 var(--disp);background:color-mix(in srgb,${LINES[k]} 86%,#000);color:${k==="1"||k==="5"?"#141414":"#fff"}">${k}</i>`;
const row=(h,s,u,sub)=>{const i=go.push(u)-1;return`<li role="option" id="hq-${i}" data-i="${i}"${sub?' class="in"':""} aria-selected="${i===ai}"><span>${h}</span>${s?`<small>${s}</small>`:""}</li>`},head=t=>`<li class="gh" role="presentation">${t}</li>`;
const close=()=>{ul.hidden=true;inp.setAttribute("aria-expanded","false");inp.removeAttribute("aria-activedescendant");ai=-1};
const mark=()=>{ul.querySelectorAll("[data-i]").forEach(l=>{const on=+l.dataset.i===ai;l.setAttribute("aria-selected",on);if(on)l.scrollIntoView({block:"nearest"})});if(ai>=0)inp.setAttribute("aria-activedescendant","hq-"+ai)};
const open=()=>{ul.hidden=false;inp.setAttribute("aria-expanded","true")};
function draw(){const raw=inp.value.trim(),q=nz(raw),t=++tok;go=[];if(!q){close();return}if(!D){ul.innerHTML=`<li class="none">Loading…</li>`;open();data().then(()=>t===tok&&draw(),()=>{if(t===tok)ul.innerHTML=`<li class="none">The search list could not load. Try again.</li>`});return}
 const q0=q.replace(/ (go )?(station|stop|neighbou?rhood)$/,"")||q,qs=nz(OLD[q0]||q0),hit=D.map(o=>[score(o,q,qs),o]).filter(x=>x[0]<9).sort((a,b)=>a[0]-b[0]||b[1].w-a[1].w);let h="";ai=hit.length?0:-1;
 // a clear station match opens up: profile, neighbourhood, connections and developments in one place
 const top=hit.find(([s,o])=>o.g===0&&o.x&&s<2&&(s===0||q.length>3));
 if(top){const o=top[1],x=o.x;h+=head("Best match")+row(x.l.map(bul).join("")+`<b>${esc(o.n)}</b>`,x.l.length?"Station profile":"GO station",o.u)+(x.c?`<li class="fact" role="presentation">Connects to ${esc(x.c)}</li>`:"")+(x.h?row("In "+esc(x.h[0]),"Neighbourhood","neighbourhoods/"+x.h[1]+".html",1):"")+(x.d?row(`${fmt(x.d)} ${x.d===1?"development":"developments"} within a 10-minute walk`,"","development/#s="+enc(o.n),1):"")+row("Show on the network map","","#explore/"+enc(o.n),1)+row("See it in 3D","","#home/"+enc(o.n+(x.l.length?" station":"")),1)}
 GR.forEach((g,i)=>{const a=hit.filter(x=>x[1].g===i&&x[1]!==top?.[1]).slice(0,top?2:4);if(a.length)h+=head(g)+a.map(([,o])=>row((o.x?.l||[]).map(bul).join("")+esc(o.n),esc(o.t||""),o.u)).join("")});
 if(raw.length>3)h+=head("Streets and addresses")+row(`Find “${esc(raw)}”`,"City of Toronto",()=>addr(raw));
 ul.innerHTML=h||`<li class="none">Nothing found. Try a station, a street or a place.</li>`;open();mark()}
// what you type goes to the City's address service only when you choose this row
async function addr(q){const t=++tok;ul.innerHTML=`<li class="none">Asking the City’s address service…</li>`;open();go=[];ai=-1;
 try{const r=await fetch("https://map.toronto.ca/geoservices/rest/search/rankedsearch?searchArea=1&matchType=1&projectionType=1&retRowLimit=8&searchString="+enc(q));if(!r.ok)throw 0;const j=(await r.json()).result,a=[...j.bestResult,...j.likelyResults,...j.restOfResults].filter(x=>+x.latitude&&+x.longitude&&!/reserved address|address range/i.test(JSON.stringify(x))).slice(0,7);if(t!==tok)return;
  ul.innerHTML=a.length?head("Streets and addresses")+a.map(x=>row(esc(x.key_Desc),esc((x.detail||"").split(",")[0]),`#area/${(+x.latitude).toFixed(5)},${(+x.longitude).toFixed(5)}/${enc(x.key_Desc)}`)).join(""):`<li class="none">The City has no match for “${esc(q)}”. For a street, add a number or a cross street, like “Queen and Spadina”.</li>`;ai=a.length?0:-1;mark()}
 catch(_){if(t===tok)ul.innerHTML=`<li class="none">The City’s address search isn’t answering. Try again in a moment.</li>`}}
const choose=i=>{const u=go[i];if(typeof u==="function"){u();return}if(u===undefined)return;inp.value="";inp.blur();close();location.href=to(u)};
if(inp){inp.addEventListener("focus",()=>data().catch(()=>{}),{once:true});inp.addEventListener("input",draw);
 inp.addEventListener("keydown",e=>{if(ul.hidden)return;if((e.key==="ArrowDown"||e.key==="ArrowUp")&&go.length){e.preventDefault();ai=(ai+(e.key==="ArrowDown"?1:-1)+go.length)%go.length;mark()}else if(e.key==="Enter"&&go.length){e.preventDefault();choose(Math.max(ai,0))}else if(e.key==="Escape"){inp.value="";tok++;close()}});
 ul.addEventListener("mousedown",e=>e.preventDefault());ul.addEventListener("click",e=>{const l=e.target.closest("[data-i]");if(l)choose(+l.dataset.i)});inp.addEventListener("blur",()=>{tok++;close()})}
