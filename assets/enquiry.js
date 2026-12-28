// Enquiry form: checks the fields. With no address to send to, it saves or copies what was written and never claims to have sent it.
const f=document.getElementById("enqf"),$=id=>document.getElementById(id),live=f.dataset.live==="1",out=$("enqs"),sum=$("enqe");
const MSG={name:"Enter your name",organisation:"Enter your organisation, or write “none”",email:"Enter an email address in the format name@example.com",type:"Choose a type of enquiry",message:"Describe what you need in a sentence or more"};
const F=Object.keys(MSG),bad=k=>{const e=f.elements[k];return !e.value.trim()||!e.validity.valid};
const t=new URLSearchParams(location.search).get("type");if(t&&[...f.elements.type.options].some(o=>o.dataset.k===t))f.elements.type.value=[...f.elements.type.options].find(o=>o.dataset.k===t).value;
f.noValidate=true;
function mark(k){const e=f.elements[k],b=bad(k),p=$("er-"+k);p.textContent=b?MSG[k]+".":"";b?e.setAttribute("aria-invalid","true"):e.removeAttribute("aria-invalid");return b}
function check(){const b=F.filter(mark);sum.hidden=!b.length;out.textContent="";
 if(b.length){sum.innerHTML=`<h3>${b.length===1?"One field needs":b.length+" fields need"} attention</h3><ul>${b.map(k=>`<li><a href="#en-${k}">${MSG[k]}</a></li>`).join("")}</ul>`;sum.focus()}return !b.length}
sum.addEventListener("click",e=>{const a=e.target.closest("a");if(a){e.preventDefault();$(a.hash.slice(1)).focus()}});
F.forEach(k=>f.elements[k].addEventListener("change",()=>{if(f.elements[k].hasAttribute("aria-invalid"))mark(k)}));
const text=()=>["Enquiry: Toronto Rapid Transit Explorer","",...[["Name","name"],["Organisation","organisation"],["Email","email"],["Type of enquiry","type"]].map(([l,k])=>l+": "+f.elements[k].value.trim()),"","Requirements","",f.elements.message.value.trim(),""].join("\r\n");
f.addEventListener("submit",e=>{if(!check())return e.preventDefault();if(live)return;e.preventDefault();
 const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([text()],{type:"text/plain"}));a.download="enquiry.txt";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
 out.textContent="Saved to your device as enquiry.txt. It has not been sent to anyone."});
$("enqc")?.addEventListener("click",async()=>{if(!check())return;try{await navigator.clipboard.writeText(text());out.textContent="Copied. It has not been sent to anyone."}catch{out.textContent="Your browser blocked copying. Use “Save as a text file” instead."}});
document.querySelectorAll(".needjs").forEach(e=>e.hidden=false);
