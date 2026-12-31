// Enquiry form: checks the fields, then sends them to the form service. It says an enquiry was sent only when the service confirms it.
// With no address to send to, it saves or copies what was written.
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
function keep(){const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([text()],{type:"text/plain"}));a.download="enquiry.txt";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)}
f.addEventListener("submit",e=>{e.preventDefault();if(!check())return;if(live)return send();keep();out.textContent="Saved to your device as enquiry.txt. It has not been sent to anyone."});
let busy=false;
async function send(){if(busy)return;busy=true;const b=$("enqb"),email=f.elements.email.value.trim();b.setAttribute("aria-disabled","true");b.textContent="Sending…";out.textContent="Sending your enquiry.";$("enqk").hidden=true;let why;
 try{const r=await fetch(f.action,{method:"POST",body:new FormData(f),headers:{Accept:"application/json"},signal:AbortSignal.timeout(20000)}),j=await r.json().catch(()=>({})),E=j.errors||[];
  if(r.ok){const d=$("enqd");d.innerHTML="<h2>Enquiry sent</h2><p></p><p><button type=\"button\" class=\"lk\">Write another enquiry</button></p>";d.querySelector("p").textContent=`Replies will go to ${email}.`;d.querySelector("button").onclick=()=>{d.hidden=true;f.hidden=false;f.elements.message.focus()};f.elements.message.value="";out.textContent="";f.hidden=true;d.hidden=false;d.focus();return}
  // the service wants its own robot check, which only works on its page: hand the form over the ordinary way
  if(r.status===403&&/captcha/i.test(JSON.stringify(j))){out.textContent="Opening a quick check that you are not a robot.";HTMLFormElement.prototype.submit.call(f);return}
  if(E.some(x=>x.field==="email")){const p=$("er-email");p.textContent=MSG.email+".";f.elements.email.setAttribute("aria-invalid","true");out.textContent="";f.elements.email.focus();return}
  why=r.status===429?"Too many enquiries were sent just now. Wait a minute, then send it again.":"The form service did not accept it. Try again later, or save a copy."}
 catch(e){why=e.name==="TimeoutError"?"The form service did not answer in time, so this may not have been sent. Try again, or save a copy.":"The form service could not be reached. Check your connection and send it again, or save a copy."}
 finally{busy=false;b.removeAttribute("aria-disabled");b.textContent="Send enquiry"}
 out.textContent=why+" What you wrote is still here.";$("enqk").hidden=false}
$("enqk")?.addEventListener("click",()=>{keep();out.textContent="Saved to your device as enquiry.txt. It has not been sent."});
$("enqc")?.addEventListener("click",async()=>{if(!check())return;try{await navigator.clipboard.writeText(text());out.textContent="Copied. It has not been sent to anyone."}catch{out.textContent="Your browser blocked copying. Use “Save as a text file” instead."}});
document.querySelectorAll(".needjs").forEach(e=>e.hidden=false);
