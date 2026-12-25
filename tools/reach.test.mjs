// Checks assets/reach.js against the door-to-door commute times in data/compare.json, which were worked out separately.  Run: node tools/reach.test.mjs
import fs from "fs";import assert from "assert";import {network,times} from "../assets/reach.js";
const rd=f=>JSON.parse(fs.readFileSync(new URL("../data/"+f,import.meta.url),"utf8")),net=rd("net.json"),X=rd("explore.json").st,C=rd("compare.json").stations,inf=rd("infra.json").projects;
const HUB=[["Downtown",[-79.3815,43.6487]],["North York Centre",[-79.4125,43.7665]],["Yonge-Eglinton",[-79.3985,43.7066]],["Scarborough Centre",[-79.2578,43.7745]],["Etobicoke Centre",[-79.533,43.6435]]];
let t=Date.now();const N=network(net);console.log("network",Date.now()-t,"ms");
const near=(M,T,q)=>Math.min(...M.around(q,1200).map(([s,d])=>T[s]+d/80));
t=Date.now();const T0=times(N,{ll:X.Finch.ll,w:0,modes:"SCBG"});console.log("one station",Date.now()-t,"ms");
const err=[];C.filter(s=>s.com.length).filter((_,i)=>i%4===0).forEach(s=>{const T=times(N,{ll:X[s.n].ll,w:0,modes:"SCBG"});HUB.forEach((h,j)=>{const a=near(N,T,h[1]),b=s.com[j];if(b&&b<=58&&b>8)err.push([a-b,s.n,h[0],Math.round(a),b])})});
err.sort((a,b)=>a[0]-b[0]);const med=err[err.length>>1][0],ab=err.map(e=>Math.abs(e[0])).sort((a,b)=>a-b);
console.log(err.length,"trips, middle difference",med.toFixed(1),"min, half within",ab[ab.length>>1].toFixed(1),"9 in 10 within",ab[ab.length*.9|0].toFixed(1));console.log(err.slice(0,5).map(e=>e.slice(1).join(" ")).join(" | "),"...",err.slice(-6).map(e=>e.slice(1).join(" ")).join(" | "));
const u=near(N,T0,X.Union.ll);console.log("Finch to Union",u.toFixed(1));
assert(u>28&&u<42,"Finch to Union is about 35 minutes");assert(ab[ab.length>>1]<=4,"half the trips agree within 4 minutes");
const noSub=times(N,{ll:X.Finch.ll,w:0,modes:"B"});assert(noSub.every((v,i)=>v>=T0[i]-3),"fewer modes are never faster");
const F=network(net,inf),sc=X["Scarborough Centre"]?.ll||HUB[3][1];
for(const[a,b]of[["Kennedy",HUB[3][1]],["Exhibition GO",[-79.3386,43.7222]],["Finch",[-79.4197,43.7977]]]){if(!X[a])continue;const p=near(N,times(N,{ll:X[a].ll,w:0,modes:"SCBG"}),b),q=near(F,times(F,{ll:X[a].ll,w:0,modes:"SCBG"}),b);console.log(a,"to",b.join(","),"now",p.toFixed(0),"with new lines",q.toFixed(0));assert(q<=p+2,"new lines don’t slow trips")}
console.log("ok");
