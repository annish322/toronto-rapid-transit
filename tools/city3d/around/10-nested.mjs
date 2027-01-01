// Buildings a source holds twice: once alone and once as part of a larger record. Drawn together their walls and roofs would flicker.
// node 10-nested.mjs <part>/<parts>   writes nested-<part>.json, the [x, y, height] of records for 3-pack.mjs to leave out. Run last, 0/4 to 3/4 side by side
import fs from "fs";import v8 from "v8";const K=Math.cos(43.7*Math.PI/180),R=20037508.342789244,[part,parts]=process.argv[2].split("/").map(Number),q=1.5,Q=80;
// the top of a building over each cell of its floor plan
const top=b=>{if(b.pl)return b.pl;const S=new Map(),[V,I]=b.c,cx=b.x*K,cy=b.y*K;for(let t=0;t<I.length;t+=3){const i=I[t]*3,j=I[t+1]*3,k=I[t+2]*3,ax=(cx+V[i])/q,ay=(cy+V[i+1])/q,bx=(cx+V[j])/q,by=(cy+V[j+1])/q,ex=(cx+V[k])/q,ey=(cy+V[k+1])/q,D=(bx-ax)*(ey-ay)-(ex-ax)*(by-ay);if(Math.abs(D)<1e-3)continue;for(let y=Math.ceil(Math.min(ay,by,ey)-.5);y<=Math.max(ay,by,ey)-.5;y++)for(let x=Math.ceil(Math.min(ax,bx,ex)-.5);x<=Math.max(ax,bx,ex)-.5;x++){const p=x+.5,w=y+.5,u=((bx-p)*(ey-w)-(ex-p)*(by-w))/D,v=((ex-p)*(ay-w)-(ax-p)*(ey-w))/D;if(u<-1e-6||v<-1e-6||u+v>1+1e-6)continue;const z=u*V[i+2]+v*V[j+2]+(1-u-v)*V[k+2],c=x*1e8+y;if(!(z<=S.get(c)))S.set(c,z)}}return b.pl=S};
const off=[],st={records:0,inside:0,composite:0,big:[]},say=(b,o,w)=>st.big.push([w,b.h.toFixed(0),"in",o.h.toFixed(0),b.src||"mississauga",(Math.atan(Math.sinh(b.y/6378137))*180/Math.PI).toFixed(5)+","+(b.x/R*180).toFixed(5)].join(" "));
function run(A){st.records+=A.length;const G=new Map(),seen=new Set(),gone=new Set();A.forEach((b,i)=>{for(let x=Math.floor(b.bb[0]/Q);x<=Math.floor(b.bb[2]/Q);x++)for(let y=Math.floor(b.bb[1]/Q);y<=Math.floor(b.bb[3]/Q);y++){const k=x*1e6+y;(G.get(k)||G.set(k,[]).get(k)).push(i)}});
 for(const l of G.values())for(let i=0;i<l.length;i++)for(let j=i+1;j<l.length;j++){const a=A[l[i]],b=A[l[j]];if(a.src!==b.src||a.bb[0]>=b.bb[2]||b.bb[0]>=a.bb[2]||a.bb[1]>=b.bb[3]||b.bb[1]>=a.bb[3])continue;const k=Math.min(l[i],l[j])*2e6+Math.max(l[i],l[j]);if(seen.has(k))continue;seen.add(k);if(gone.has(a)||gone.has(b))continue;
  const p=top(a),r=top(b),[s,L,sb,lb]=p.size<r.size?[p,r,a,b]:[r,p,b,a];let o=0,n=0;for(const[e,z]of s){const w=L.get(e);if(w===undefined)continue;o++;if(w>=z-2)n++}
  // a record without a year that lumps dated towers together: the towers are the better record
  if(sb.yr>0&&!(lb.yr>0)&&sb.h>25&&o>s.size*.3&&sb.h>=lb.h*.75&&s.size>L.size*.15){gone.add(lb);st.composite++;say(lb,sb,"lump")}
  else if(o>=s.size*.8&&n>o*.8){gone.add(sb);st.inside++;if(sb.h>20)say(sb,lb,"inside")}}
 for(const b of gone)off.push([+b.x.toFixed(2),+b.y.toFixed(2),+b.h.toFixed(1)])}
if(part===0)run(fs.readdirSync("b1m").flatMap(f=>v8.deserialize(fs.readFileSync("b1m/"+f))));
fs.readdirSync("b1x").forEach((f,i)=>{if(i%parts===part)run(v8.deserialize(fs.readFileSync("b1x/"+f)))});
fs.writeFileSync(`nested-${part}.json`,JSON.stringify(off));console.log(JSON.stringify({...st,big:undefined}),st.big.slice(0,25).join("\n"));
