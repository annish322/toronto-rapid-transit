// "Mapped buildings" and "Tallest structure" of each neighbourhood (BLDH in index.html), from the packed city. Unfinished towers do not count.
// node 6-tallest.mjs <list.v8> [write]
import fs from "fs";import v8 from "v8";import path from "path";const I=path.resolve(import.meta.dirname,"../../../index.html"),t=fs.readFileSync(I,"utf8"),[,,LIST,W]=process.argv,R=20037508.342789244;
const H=/HOODS=`([^`]*)`/.exec(t)[1].split(";").map(r=>{const a=r.split("|");let x=0,y=0;const ring=a[6].split(" ").map(p=>{const[q,w]=p.split(",");x+=+q;y+=+w;const la=43.7+y/1e4;return[(-79.4+x/1e4)/180*R,Math.log(Math.tan(Math.PI/4+la*Math.PI/360))*6378137]}),X=ring.map(p=>p[0]),Y=ring.map(p=>p[1]);return{n:a[0],ring,b:[Math.min(...X),Math.min(...Y),Math.max(...X),Math.max(...Y)],c:0,m:0}});
const inside=(x,y,r)=>{let c=false;for(let i=0,j=r.length-1;i<r.length;j=i++)if((r[i][1]>y)!==(r[j][1]>y)&&x<(r[j][0]-r[i][0])*(y-r[i][1])/(r[j][1]-r[i][1])+r[i][0])c=!c;return c};
for(const b of v8.deserialize(fs.readFileSync(LIST))){if(b[7])continue;const h=H.find(h=>b[0]>h.b[0]&&b[0]<h.b[2]&&b[1]>h.b[1]&&b[1]<h.b[3]&&inside(b[0],b[1],h.ring));if(!h)continue;h.c++;if(b[18]!==1&&b[2]>h.m)h.m=b[2]}
const old=/BLDH=`([^`]*)`/.exec(t)[1].split(";").map(r=>r.split("|")),N=new Map(H.map(h=>[h.n,h]));let d=0;
for(const a of old){const h=N.get(a[0]);if(!h)throw new Error(a[0]);if(Math.abs(h.m-a[2])>=3)console.log(a[0],a[2],"->",Math.round(h.m));d+=Math.abs(h.c-a[1])}console.log("hoods",H.length,old.length,"buildings before",old.reduce((s,a)=>s+ +a[1],0),"now",H.reduce((s,h)=>s+h.c,0),"moved",d);
if(W)fs.writeFileSync(I,t.replace(/BLDH=`[^`]*`/,()=>"BLDH=`"+old.map(a=>{const h=N.get(a[0]);return[a[0],h.c,Math.round(h.m)].join("|")}).join(";")+"`"));
