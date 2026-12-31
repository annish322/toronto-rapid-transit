// which map squares (zoom 13, about 3.5 km) to build: every one within 1.6 km of a station outside Toronto
import fs from "fs";const W=process.argv[2],x=JSON.parse(fs.readFileSync(W+"/data/explore.json")),ix=JSON.parse(fs.readFileSync(W+"/city/index.json"));
const mX=l=>l/360+.5,mY=l=>.5-Math.log(Math.tan(Math.PI/4+l*Math.PI/360))/2/Math.PI,K=l=>Math.cos(l*Math.PI/180)*40075016.7;
const have=new Set(ix.b.map(b=>b[0]+"-"+b[1])),T=new Map();
for(const[n,s]of Object.entries(x.st)){const[a,b]=s.ll,X=mX(a)*8192,Y=mY(b)*8192,r=1600/K(b)*8192;for(let i=Math.floor(X-r);i<=X+r;i++)for(let j=Math.floor(Y-r);j<=Y+r;j++){const dx=Math.max(i-X,0,X-i-1),dy=Math.max(j-Y,0,Y-j-1);if(Math.hypot(dx,dy)<r)(T.get(i+"-"+j)||T.set(i+"-"+j,[]).get(i+"-"+j)).push(n)}}
let nw=0;for(const k of T.keys())if(!have.has(k))nw++;console.log("Toronto tiles",have.size,"needed",T.size,"new",nw);
// map as text, core area
const xs=[...T.keys(),...have].map(k=>k.split("-").map(Number)),x0=Math.min(...xs.map(p=>p[0])),x1=Math.max(...xs.map(p=>p[0])),y0=Math.min(...xs.map(p=>p[1])),y1=Math.max(...xs.map(p=>p[1]));console.log(x0,x1,y0,y1);
for(let j=y0;j<=y1;j++){let r="";for(let i=x0;i<=x1;i++){const k=i+"-"+j;r+=have.has(k)?(T.has(k)?"T":"t"):T.has(k)?"#":"."}console.log(r)}
fs.writeFileSync("tiles0.json",JSON.stringify([...T.keys()].filter(k=>!have.has(k))));
