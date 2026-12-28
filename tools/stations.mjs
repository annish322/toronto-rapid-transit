// Entrances, levels, elevators, washrooms, hours and door positions, read from each station's page on ttc.ca.
// Writes tools/station-official.json. Run by hand now and then: node tools/stations.mjs, then node tools/build.mjs.
// One request at a time, 700 ms apart. Pages are kept in the temp folder; delete it (trt-ttc) to read them afresh.
import fs from "fs";import os from "os";import path from "path";import {fileURLToPath} from "url";
const R=path.dirname(path.dirname(fileURLToPath(import.meta.url))),TMP=process.argv[2]||path.join(os.tmpdir(),"trt-ttc");fs.mkdirSync(TMP,{recursive:true});
const T=JSON.parse(fs.readFileSync(path.join(R,"tools/ttc-pages.json"),"utf8")),OUT={},odd=[];
const page=async s=>{const f=path.join(TMP,s+".html");if(fs.existsSync(f))return fs.readFileSync(f,"utf8");const r=await fetch("https://www.ttc.ca/subway-stations/"+s,{headers:{"User-Agent":"static-site-build/1.0"}});if(!r.ok)throw new Error(s+" "+r.status);const t=await r.text();fs.writeFileSync(f,t);await new Promise(k=>setTimeout(k,700));return t};
const txt=h=>h.replace(/<img[^>]*>/g," ").replace(/<br\s*\/?>/g," ").replace(/<[^>]+>/g," ").replace(/&nbsp;|&#160;/g," ").replace(/&ndash;|&#8211;/g,"–").replace(/&rsquo;|&#8217;|&#39;/g,"’").replace(/&amp;/g,"&").replace(/&quot;/g,'"').replace(/&[lr]dquo;/g,'"').replace(/\s+/g," ").replace(/ ([.,;:)])/g,"$1").replace(/'/g,"’").trim();
const lis=h=>[...h.matchAll(/<li[^>]*>([\s\S]*?)(?=<li|<\/li>|<ul|<ol)/g)].map(m=>txt(m[1])).filter(Boolean);
const W={one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10};
for(const [n,s] of Object.entries(T)){
 // some pages mark a heading as a bold paragraph
 const h=(await page(s)).replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<svg[\s\S]*?<\/svg>|<!--[\s\S]*?-->/g,"").replace(/<p[^>]*>((?:(?!<\/p>)[\s\S])*?<strong[^>]*>(?:(?!<\/p>)[\s\S])*?)<\/p>/g,(m,x)=>/<t[dh]|<li|<tr/.test(x)||!txt(x)||txt(x.replace(/<strong[^>]*>[\s\S]*?<\/strong>/g,""))?m:"<h4>"+x+"</h4>");
 // one block per heading, with the list under it
 const B=[...h.matchAll(/<h([2-5])[^>]*>([\s\S]*?)<\/h\1>([\s\S]*?)(?=<h[2-5][\s>]|$)/g)].map(m=>({k:+m[1],t:txt(m[2]),i:m[2],b:m[3]}));
 let D=B.findIndex(b=>b.k===2&&/^(Station )?Description/i.test(b.t));if(D<0){odd.push(n+": no description");continue}
 const second=B.findIndex((b,i)=>i>D&&b.k===2&&/^Description/i.test(b.t));if(second>0)D=second; // Finch West: the Line 6 text covers the whole station
 const o={s,ov:{},ent:[],lv:[]};let mode="";
 for(let i=D+1;i<B.length;i++){const b=B[i];if(b.k===2)break;if(!b.t)continue;
  if(/overview/i.test(b.t)){let z=b.b;while(!/<\/table>/.test(z)&&B[i+1]&&B[i+1].k===4){i++;z+=B[i].i+B[i].b}
   for(const r of z.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)){const c=[...r[1].matchAll(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/g)].map(x=>/<li/.test(x[1])?[txt(x[1].split(/<[uo]l/)[0]),...lis(x[1])].filter(Boolean).join(" "):txt(x[1]));if(c.length>1&&c[0])o.ov[c[0].replace(/[.:]$/,"")]=c.slice(1).join(" ")}continue}
  if(b.k<=3&&/^(entrances?|access points?)\b/i.test(b.t)){mode="e";o.en=W[(b.t.match(/(\w+) in total/i)||[])[1]?.toLowerCase()]||+(b.t.match(/(\d+) in total/)||[])[1]||0;const l=lis(b.b);if(l.length)o.ent.push({n:"Entrance",a:/alt="Accessible/i.test(b.b)?1:0,l});continue}
  if(b.k<=3&&/^station levels?/i.test(b.t)){mode="l";continue}
  if(b.k<=3&&/^(street|lrt platform) level/i.test(b.t)){mode="l";o.lv.push({n:b.t,e:/^street/i.test(b.t)?1:0,l:lis(b.b),p:[]});continue}
  if(mode==="l"&&/^(east|west|north|south)bound/i.test(b.t)){o.lv.at(-1)?.p.push({n:b.t,l:lis(b.b)});continue}
  if(mode==="e")o.ent.push({n:b.t,a:/alt="Accessible/i.test(b.i)?1:0,l:lis(b.b)});
  else if(mode==="l")o.lv.push({n:b.t,e:/alt="Star/i.test(b.i)?1:0,l:lis(b.b),p:[]})}
 const H=B.find(b=>b.k===2&&/^Station hours/i.test(b.t));if(H)o.hr=lis(H.b);
 for(const k of["ov","ent","lv"])if(!Object.keys(o[k]).length)odd.push(n+": no "+k);if(o.en&&o.en!==o.ent.length)odd.push(`${n}: says ${o.en} entrances, read ${o.ent.length}`);OUT[n]=o}
fs.writeFileSync(path.join(R,"tools/station-official.json"),JSON.stringify(OUT).replace(/,"([^"]+)":\{"s"/g,',\n"$1":{"s"'));
console.log(Object.keys(OUT).length,"stations;",Object.values(OUT).reduce((t,o)=>t+o.ent.length,0),"entrances. To check:",odd.join("; ")||"nothing");
