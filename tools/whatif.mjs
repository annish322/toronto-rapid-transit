// What a cancelled line would do to today's trips. Adds each plan in unbuilt.mjs to today's timetable and compares.  Run: node tools/whatif.mjs   (after data/net.json changes)
import fs from "fs";import {network,times,ASSUME} from "../assets/reach.js";import {UNBUILT} from "./unbuilt.mjs";
const rd=f=>JSON.parse(fs.readFileSync(new URL("../data/"+f,import.meta.url),"utf8")),net=rd("net.json"),X=rd("explore.json").st;
// average speed including stops, and minutes between trains. These are our assumptions, printed on each page.
export const SPEED={"queen-subway":[30,3],"downtown-relief-line":[32,3],"relief-line-south":[32,3],"sheppard-east-lrt":[24,5],"jane-lrt":[23,5],"don-mills-lrt":[25,5],smarttrack:[45,15]};
const CORE=[-79.3815,43.6487],pt=p=>typeof p==="string"?[p,...X[p].ll]:p;
const near=(M,T,q)=>Math.min(...M.around(q,1200).map(([s,d])=>T[s]+d/80));
const N=network(net),out={};
for(const[slug,[kmh,every]]of Object.entries(SPEED)){const u=UNBUILT.find(x=>x.slug===slug),st=u.line.map(pt).filter(p=>p[0]);ASSUME[slug]={kmh,every,line:null};
 const M=network(net,[{slug,stops:st}]),end=st[st.length-1],row=s=>{const o={ll:[s[1],s[2]],w:0,modes:"SCBG"},a=times(N,o),b=times(M,o),r=q=>[near(N,a,q),near(M,b,q)].map(v=>v<=60?Math.round(v):null);return[s[0],r(CORE),r([end[1],end[2]])]};
 out[slug]={kmh,every,end:end[0],rows:st.map(row)};console.log(slug,out[slug].rows.map(r=>r[0]+" "+r[1].join(">")+" | "+r[2].join(">")).join("; "))}
fs.writeFileSync(new URL("whatif.json",import.meta.url),JSON.stringify(out));
