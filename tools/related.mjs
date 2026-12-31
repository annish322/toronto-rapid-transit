// Stations, neighbourhoods and transit projects link back to every tour, guide, story and article that links to them.
// Built from the finished pages' own links, never from matching names. Runs last in build.mjs.
import fs from "fs";import path from "path";
const KIND=[[/^tours\/(?!index)/,"Guided tour"],[/^guides\/(?!index)/,"Neighbourhood guide"],[/^stories\/(?!index)/,"Story"],[/^research\/(?!index|articles|glossary|then-and-now|timeline|travel-time|findings)/,"Article"],[/^history\/(?!index|unbuilt)/,"Never built"]],TO=/^(stations|neighbourhoods|infrastructure)\/(?!index)[\w-]+\.html$/;
export function related({R,pages}){
 const at=new Map(),rd=u=>fs.readFileSync(path.join(R,u),"utf8");
 for(const u of pages){const k=KIND.find(([r])=>r.test(u));if(!k||!u.endsWith(".html"))continue;const h=rd(u),m=h.slice(h.indexOf("<main"),h.indexOf("</main>")),t=(/<h1[^>]*>([\s\S]*?)<\/h1>/.exec(m)||[])[1]?.replace(/<[^>]+>/g,"").trim();if(!t)continue;
  const n=new Map();for(const[,l]of m.matchAll(/href="([^"#?]+)/g)){const p=path.posix.normalize(path.posix.join(path.posix.dirname(u),l));if(TO.test(p))n.set(p,(n.get(p)||0)+1)}
  // a page that lists a great many places is about none of them in particular
  if(n.size>25)continue;for(const[p,c]of n){if(!at.has(p))at.set(p,[]);at.get(p).push([k[1],t,u,c/n.size])}}
 let done=0;for(const[p,l]of at){if(!pages.includes(p))continue;const f=path.join(R,p),h=fs.readFileSync(f,"utf8"),i=h.lastIndexOf("</main>");if(i<0)continue;const s=new Set(),a=l.sort((x,y)=>y[3]-x[3]).filter(x=>!s.has(x[2])&&s.add(x[2])).slice(0,8);
  fs.writeFileSync(f,h.slice(0,i)+`<section class="relx" aria-labelledby="relh"><h2 id="relh">Read and watch</h2><ul>${a.map(([k,t,u])=>`<li><small>${k}</small><a href="../${u}">${t}</a>${k==="Guided tour"?` <a class="go3" href="../#home/tour/${path.basename(u,".html")}/1">Start it in 3D</a>`:""}</li>`).join("")}</ul></section>`+h.slice(i));done++}
 return done}
