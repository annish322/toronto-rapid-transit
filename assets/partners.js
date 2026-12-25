// Makes the code for the card in embed.html. The place list comes from data/compare.json.
import {load,esc} from "./map.js?v=20261225i";
const $=s=>document.querySelector(s),B=new URL("../embed.html",import.meta.url).href.split("?")[0];
const draw=()=>{const o=$("#pk").selectedOptions[0],code=`<iframe src="${B}#${o.value}" title="${esc(o.textContent)}: transit and neighbourhood facts" width="100%" height="480" style="border:0;max-width:440px" loading="lazy"></iframe>`;$("#pc").value=code;$("#pv").innerHTML=code;$("#pm").textContent=""};
$("#pk").onchange=draw;
$("#pb").onclick=async()=>{try{await navigator.clipboard.writeText($("#pc").value);$("#pm").textContent="Copied"}catch(_){$("#pc").select();$("#pm").textContent="Press Ctrl+C or Cmd+C to copy"}};
draw();
load("data/compare.json").then(d=>{const g=(t,a,k,x)=>`<optgroup label="${t}">${[...a].sort((p,q)=>p.n.localeCompare(q.n)).map(p=>`<option value="${k}=${p.slug}">${esc(p.n)}${x}</option>`).join("")}</optgroup>`;
 $("#pk").innerHTML=g("Stations",d.stations.filter(s=>s.dev),"s"," station")+g("Neighbourhoods",d.hoods,"n","");$("#pk").value="s=union";draw()}).catch(()=>{$("#pm").textContent="The list of places could not load. Reload to try again."});
