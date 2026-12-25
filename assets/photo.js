// Station photos come from Wikipedia at view time. A photo is shown only if its licence allows reuse, and always with its credit.
import {whenSeen} from "./map.js?v=20261225f";
const OK=/^(cc|public domain|pd|ogl|open government)/i,BAD=/map|diagram|logo|route|plan|icon|flag|montage|collage|\.svg$/i;
const get=async(h,p)=>{const r=await fetch(`https://${h}/w/api.php?`+new URLSearchParams({action:"query",format:"json",formatversion:"2",origin:"*",...p}));if(!r.ok)throw new Error(r.status);return((await r.json()).query||{}).pages?.[0]};
const text=h=>new DOMParser().parseFromString(String(h||""),"text/html").body.textContent.replace(/\s+/g," ").trim();
document.querySelectorAll(".photo").forEach(f=>whenSeen(f.parentElement,async()=>{try{
 const p=await get("en.wikipedia.org",{titles:f.dataset.wiki,redirects:"1",prop:"pageimages|description",piprop:"thumbnail|name",pithumbsize:"1200"});if(!p?.thumbnail||BAD.test(p.pageimage)||/^Line /.test(p.title)||!/Toronto|TTC/.test(p.description||""))return; // other cities have stations with the same names, and some small stops redirect to their line
 const q=await get("commons.wikimedia.org",{titles:"File:"+p.pageimage,prop:"imageinfo",iiprop:"extmetadata|mime",iiextmetadatafilter:"Artist|LicenseShortName|LicenseUrl|NonFree"}),i=q?.imageinfo?.[0];if(!i||!/image\/(jpeg|png)/.test(i.mime))return;
 const e=i.extmetadata||{},lic=text(e.LicenseShortName?.value);if(!OK.test(lic)||e.NonFree)return;
 const im=new Image();im.alt=`${f.dataset.n} station`;im.referrerPolicy="no-referrer";im.onload=()=>{const c=document.createElement("figcaption"),a=document.createElement("a");c.append(`Photo: ${text(e.Artist?.value).slice(0,80)||"Wikimedia Commons contributor"}, `);a.href="https://commons.wikimedia.org/wiki/File:"+encodeURIComponent(p.pageimage);a.textContent=lic+", Wikimedia Commons";c.append(a);f.append(im,c);f.hidden=false};im.src=p.thumbnail.source}catch(_){}}));
