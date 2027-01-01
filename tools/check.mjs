// Checks the built pages without changing them: figures that should agree, links, titles and the sitemap. Run after build.mjs.
import fs from "fs";import path from "path";import {MT,PRE,percentiles,rankAreas} from "../assets/score.js";
const R=path.resolve(import.meta.dirname,".."),bad=[],ok=(c,m)=>{if(!c)bad.push(m)},rd=f=>fs.readFileSync(path.join(R,f),"utf8"),fmt=n=>n.toLocaleString("en-CA"),sum=(a,f)=>a.reduce((s,x)=>s+f(x),0),list=f=>JSON.parse(rd(f).match(/id="dird">([\s\S]*?)<\/script>/)[1]);
// figures
const D=JSON.parse(rd("data/dev.json")),live=D.rows.filter(r=>r[3]<2),homes=sum(live,r=>r[4]),big=live.filter(r=>r[4]>=500),A=JSON.parse(rd("data/areas.json")),S=list("stations/index.html"),H=list("neighbourhoods/index.html"),P=list("development/large.html"),home=rd("index.html"),about=rd("about/index.html");
ok(new Set(D.rows.map(r=>r[11])).size===D.rows.length,"a City file number appears twice in dev.json");
ok(sum(H,h=>h.homes)===homes,`neighbourhood homes ${sum(H,h=>h.homes)} differ from the pipeline ${homes}`);
ok(P.length===big.length&&Object.keys(D.pages).length===big.length&&sum(P,p=>p.homes)===sum(big,r=>r[4]),"the large project list does not match dev.json");
for(const s of Object.values(D.pages))ok(fs.existsSync(path.join(R,"development",s+".html")),"no page for "+s);
for(const [f,t] of [["index.html",home],["about/index.html",about]])ok(t.includes(fmt(homes)),`${f} does not state ${fmt(homes)} homes`);
ok(home.includes(`<b>${S.length}</b>stations`)&&home.includes(`<b>${H.length}</b>neighbourhoods`)&&home.includes(`<b>${fmt(live.length)}</b>development`),"the counts at the top of the home page are out of date");
ok(A.length===S.filter(s=>s.t!=="Vaughan").length,"ranked areas and stations inside Toronto differ");
for(const a of A){const s=S.find(s=>s.n===a.n);ok(!s||s.use===a.use,`station use differs for ${a.n}`);ok(!s||s.homes===null||a.units===null||s.homes===a.units,`${a.n}: homes on foot differ, ${s&&s.homes} and ${a.units}`)}
for(const [k,p] of Object.entries(PRE))for(const q of rankAreas(A,p[1],percentiles(A)))ok(q.s>=0&&q.s<=100&&Math.abs(sum(q.parts,x=>x[3])-q.s)<1e-6&&Object.keys(p[1]).every(m=>MT[m]),`bad score for ${q.a.n} in ${k}`);
// pages
const pages=[],skip=new Set([".git",".github",".claude","node_modules","tools"]);(function walk(d){for(const e of fs.readdirSync(path.join(R,d),{withFileTypes:true})){if(skip.has(e.name))continue;const p=d?d+"/"+e.name:e.name;e.isDirectory()?walk(p):p.endsWith(".html")&&pages.push(p)}})("");
const have=new Map(),exists=p=>{if(!have.has(p)){const f=path.join(R,p);have.set(p,fs.existsSync(f)&&(!fs.statSync(f).isDirectory()||fs.existsSync(path.join(f,"index.html"))))}return have.get(p)},titles=new Map(),BASE="/toronto-rapid-transit/",map=rd("sitemap.xml");let links=0;
for(const p of pages){const h=rd(p),b=h.replace(/<script[\s\S]*?<\/script>/g,""),t=(h.match(/<title>([^<]*)/)||[])[1];ok(t,"no title: "+p);ok(!titles.has(t),`same title: ${p} and ${titles.get(t)}`);titles.set(t,p);
 for(const m of b.matchAll(/(?:href|src)="([^"#?]+)[^"]*"/g)){const u=m[1];if(/^([a-z]+:|\/\/|data:)/i.test(u))continue;links++;const to=u.startsWith(BASE)?u.slice(BASE.length):path.posix.join(path.posix.dirname(p),u);ok(exists(decodeURIComponent(to)||"."),`dead link: ${p} -> ${u}`)}
 const og=(h.match(/property="og:image" content="[^"]*\/toronto-rapid-transit\/([^"]+)"/)||[])[1];if(og){ok(exists(og),`share picture missing: ${p} -> ${og}`);if(/^(stations|neighbourhoods)\/(?!index)/.test(p))ok(og!=="assets/share.jpg","no share picture of its own: "+p)}
 const ids=[...b.matchAll(/\sid="([^"]+)"/g)].map(m=>m[1]);ok(new Set(ids).size===ids.length,"an id is used twice: "+p);
 if(!/noindex|http-equiv="refresh"/.test(h)){ok(/name="description"/.test(h),"no description: "+p);ok(map.includes(`/${BASE.slice(1)}${p.replace(/index\.html$/,"")}</loc>`),"not in the sitemap: "+p)}}
for(const m of map.matchAll(/<loc>[^<]*?\/toronto-rapid-transit\/([^<]*)</g))ok(exists(m[1]||"index.html"),"the sitemap lists a missing page: "+m[1]);
console.log(bad.length?bad.slice(0,40).join("\n")+`\n${bad.length} problems`:`ok: ${pages.length} pages, ${links} links, ${fmt(homes)} homes in ${fmt(live.length)} live projects`);process.exitCode=bad.length?1:0;
