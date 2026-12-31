// The Save button on station, neighbourhood, project, guide and tour pages. The list stays in this browser. discover/saved.html shows it.
export const KEY="trt-saved";
export const read=()=>{try{const v=JSON.parse(localStorage.getItem(KEY)||"[]");return Array.isArray(v)?v.filter(x=>x&&typeof x.u==="string"&&typeof x.n==="string").slice(0,200):[]}catch(_){return[]}};
export const write=a=>{try{localStorage.setItem(KEY,JSON.stringify(a));return true}catch(_){return false}};
// names of the collections, in order. Each entry says which one it is in
export const sets=()=>{try{const v=JSON.parse(localStorage.getItem("trt-sets")||"[]");return Array.isArray(v)?v.filter(x=>typeof x==="string"&&x).slice(0,40):[]}catch(_){return[]}};
export const setSets=a=>{try{localStorage.setItem("trt-sets",JSON.stringify(a));return true}catch(_){return false}};
const me=location.href.split(/[?#]/)[0].slice(new URL("../",import.meta.url).href.length);
if(/^(stations|neighbourhoods|development|infrastructure|guides|tours|history|research|stories)\/[\w-]+\.html$/.test(me)&&!/\/(large|compare|construction|unbuilt|articles|glossary|findings|timeline|travel-time|then-and-now)\.html$/.test(me)){
 const h=document.querySelector("main h1");if(h){let box=document.querySelector("main .acts");if(!box){box=document.createElement("div");box.className="acts";(h.parentElement.querySelector(".dek")||h).after(box)}
  const b=document.createElement("button"),st=document.createElement("span");b.type="button";b.className="btn alt";st.className="svst";st.setAttribute("role","status");
  const draw=()=>{const on=read().some(x=>x.u===me);b.textContent=on?"Saved":"Save";b.setAttribute("aria-pressed",on)};
  b.onclick=()=>{const a=read(),on=a.some(x=>x.u===me),ok=write(on?a.filter(x=>x.u!==me):[{u:me,n:h.textContent.trim()},...a]);draw();st.innerHTML=!ok?"This browser is blocking storage, so nothing was saved.":on?"Removed.":`Saved on this device. <a href="${new URL("../discover/saved.html",import.meta.url).href}">See your list</a>`};draw();box.append(b,st)}}
