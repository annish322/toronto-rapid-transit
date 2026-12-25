// Search, filters and sorting for the neighbourhood cards on the research front page. The cards themselves are in the page.
const $=s=>document.querySelector(s),ul=$("#hds"),li=[...ul.children],nz=s=>s.toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g," ").trim();
// names people use that the City does not
const ALSO={"etobicoke city centre":"kipling six points","harbourfront cityplace":"city place","fort york liberty village":"libertyvillage","yonge doris":"north york centre","bendale glen andrew":"scarborough town centre","south riverdale":"leslieville port lands riverside","yonge bay corridor":"downtown financial district","st lawrence east bayfront the islands":"west don lands distillery canary district","kensington chinatown":"kensington market","church wellesley":"the village","east end danforth":"upper beaches","junction area":"the junction","moss park":"corktown garden district","mount olive silverstone jamestown":"rexdale","yonge st clair":"summerhill deer park","rosedale moore park":"rosedale"};
li.forEach(l=>{const k=nz(l.dataset.n);l.k=k+" "+(ALSO[k]||"")});
function draw(){const q=nz($("#fn").value),t=$("#ft").value,g=$("#fl").value,s=$("#fs").value;let n=0;
 li.forEach(l=>{const d=l.dataset,ok=(!q||l.k.includes(q))&&(!t||d.t===t)&&(!g||(g==="0"?!/\d/.test(d.l):d.l.includes(g)));l.hidden=!ok;n+=ok});
 ul.append(...li.sort((a,b)=>s==="n"?a.dataset.n.localeCompare(b.dataset.n):b.dataset[s]-a.dataset[s]));
 $("#fc").textContent=n?`${n} ${n===1?"neighbourhood":"neighbourhoods"}`:"No neighbourhood matches. Try a shorter name or another line."}
for(const i of["#fn","#ft","#fl","#fs"])$(i).addEventListener(i==="#fn"?"input":"change",draw);
$("#rq").onsubmit=e=>{e.preventDefault();const q=nz($("#rqi").value),hit=q?li.filter(l=>l.k.includes(q)):[],x=hit.find(l=>nz(l.dataset.n)===q)||(hit.length===1&&hit[0]);
 if(x){location.href=x.querySelector("a").href;return}
 if(!hit.length){$("#rqm").textContent=q?"No neighbourhood by that name. Try a nearby one, or search for a station at the top of the page.":"Type a name first.";return}
 $("#fn").value=$("#rqi").value;draw();$("#rqm").textContent="";$("#places").scrollIntoView()};
draw();
