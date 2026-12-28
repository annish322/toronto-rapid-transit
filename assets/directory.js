// Search, filters, sorting and the card/table switch on the station, neighbourhood and largest-project lists.
// The cards and the table are already in the page. #dird holds one record per item, in the order of their data-i.
const $=s=>document.querySelector(s),D=JSON.parse($("#dird").textContent),nz=s=>s.toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g," ").trim();
const cards=$("#dirc")?[...$("#dirc").children]:[],body=$("#dirt tbody"),rows=[...body.rows],ths=[...document.querySelectorAll("#dirt th button")],sel=[...document.querySelectorAll("#dirf select[data-f]")],so=$("#diro");
D.forEach(d=>{d.k=nz(d.k);d.w=" "+d.k});
const first=so.options[0],S={q:"",o:first.value,d:+first.dataset.d,v:cards.length?"cards":"table",f:{}};
// an item without a figure always comes last, whichever way the list runs
const cmp=(a,b)=>{const x=D[a][S.o],y=D[b][S.o];if(x===null||y===null||x===undefined||y===undefined)return(x==null)-(y==null)||D[a].n.localeCompare(D[b].n);return(typeof x==="string"?x.localeCompare(y,"en",{numeric:true}):x-y)*S.d||D[a].n.localeCompare(D[b].n)};
const noun=location.pathname.includes("/stations/")?["station","stations"]:location.pathname.includes("/neighbourhoods/")?["neighbourhood","neighbourhoods"]:["project","projects"];
function draw(keep){const q=nz(S.q),on=D.map(d=>(!q||(q.length<3?d.w.includes(" "+q):d.k.includes(q)))&&Object.entries(S.f).every(([k,v])=>!v||[].concat(d[k]).includes(v))),ord=D.map((_,i)=>i).sort(cmp),n=on.filter(Boolean).length;
 for(const set of[cards,rows])set.forEach(e=>e.hidden=!on[e.dataset.i]);
 if(cards.length){const by=[];cards.forEach(e=>by[e.dataset.i]=e);$("#dirc").append(...ord.map(i=>by[i]))}
 {const by=[];rows.forEach(e=>by[e.dataset.i]=e);body.append(...ord.map(i=>by[i]))}
 $("#dirn").textContent=n===D.length?`All ${n} ${noun[1]}`:`${n} of ${D.length} ${noun[1]}`;$("#dirz").hidden=n>0;$("#dirx").hidden=!q&&!Object.values(S.f).some(Boolean);
 if(cards.length)$("#dirc").hidden=S.v!=="cards";$("#dirt").hidden=S.v!=="table"||!n;document.querySelectorAll("#dirb [data-v]").forEach(b=>b.setAttribute("aria-pressed",b.dataset.v===S.v));
 ths.forEach(b=>{const t=b.closest("th");b.dataset.o===S.o?t.setAttribute("aria-sort",S.d>0?"ascending":"descending"):t.removeAttribute("aria-sort")});
 so.value=S.o;if(so.selectedIndex<0||+so.selectedOptions[0].dataset.d!==S.d)so.selectedIndex=-1;
 if(!keep){const p=new URLSearchParams();if(S.q.trim())p.set("q",S.q.trim());for(const k in S.f)if(S.f[k])p.set(k,S.f[k]);if(S.o!==first.value||S.d!==+first.dataset.d)p.set("o",(S.d<0?"-":"")+S.o);if(cards.length&&S.v!=="cards")p.set("v",S.v);const h=p.toString();history.replaceState(null,"",h?"#"+h:location.pathname+location.search)}
 document.querySelectorAll("nav.sub a").forEach(a=>{const u=new URL(a.href);if(u.pathname===location.pathname){const me=u.hash===(S.o==="homes"&&S.v==="table"&&cards.length?"#homes":"");me?a.setAttribute("aria-current","page"):a.removeAttribute("aria-current")}})}
function read(){const h=location.hash.slice(1);if(h==="main")return;S.f={};S.q="";S.o=first.value;S.d=+first.dataset.d;S.v=cards.length?"cards":"table";
 if(h==="homes"){S.o="homes";S.d=-1;S.v="table"}
 else{const p=new URLSearchParams(h);S.q=p.get("q")||"";sel.forEach(s=>{const v=p.get(s.dataset.f)||"";S.f[s.dataset.f]=[...s.options].some(o=>o.value===v)?v:""});const o=p.get("o")||"",k=o.replace(/^-/,"");if(k&&k in D[0]){S.o=k;S.d=o[0]==="-"?-1:1}if(p.get("v")==="table")S.v="table"}
 $("#dirq").value=S.q;sel.forEach(s=>s.value=S.f[s.dataset.f]||"");draw(true)}
$("#dirf").hidden=$("#dirb").hidden=false;
let t=0;$("#dirq").oninput=e=>{S.q=e.target.value;clearTimeout(t);t=setTimeout(draw,90)};
sel.forEach(s=>s.onchange=()=>{S.f[s.dataset.f]=s.value;draw()});
so.onchange=()=>{S.o=so.value;S.d=+so.selectedOptions[0].dataset.d;draw()};
ths.forEach(b=>b.onclick=()=>{S.d=S.o===b.dataset.o?-S.d:+b.dataset.d;S.o=b.dataset.o;draw()});
$("#dirb").onclick=e=>{const v=e.target.closest("[data-v]");if(v){S.v=v.dataset.v;draw()}else if(e.target.id==="dirx"){S.q=$("#dirq").value="";sel.forEach(s=>s.value=S.f[s.dataset.f]="");draw();$("#dirq").focus()}};
read();addEventListener("hashchange",read);
