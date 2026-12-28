// stage 2: cells -> small files the site streams: city/a.bin (whole city), city/13 (all buildings, plain), city/15 (full roofs)
import fs from "fs";import v8 from "v8";import zlib from "zlib";import {raster} from "./mass.mjs";
const OUT=process.argv[2]||"../../city",R=20037508.342789244,K=Math.cos(43.7*Math.PI/180);
const M=(lng,lat)=>[lng/180*R,Math.log(Math.tan(Math.PI/4+lat*Math.PI/360))*6378137];
// facades worth getting right: [lng, lat, material]. 4 plain concrete, 5 white roof, 6 stone, 7 gold glass, 8 black steel, 9 white marble, 10 red granite, 11 dark metal, 12 red-brown brick
const MAT=[[-79.38707,43.64258,4],[-79.3893,43.6414,5],[-79.38062,43.64528,6],[-79.3796,43.6463,7],[-79.3799,43.6467,7],[-79.38075,43.64784,8],[-79.38199,43.64789,8],[-79.38124,43.64662,8],[-79.38172,43.64872,9],[-79.3794,43.6492,10],[-79.38445,43.65335,4],[-79.3837,43.65365,4],[-79.38175,43.65255,6],[-79.3946,43.6677,6],[-79.40946,43.67803,6],[-79.3915,43.6625,6],[-79.3790,43.6435,11]].map(([a,b,m])=>[...M(a,b),m]);
const A=new Map(),B=new Map(),C=new Map(),put=(m,k,b)=>(m.get(k)||m.set(k,[]).get(k)).push(b);let n=0,dup=0;const once=new Set(),tall=[];const hit=MAT.map(()=>null);
const ALL=fs.readdirSync("b1").flatMap(f=>v8.deserialize(fs.readFileSync("b1/"+f)));
// City Planning models reach 10 m below ground. Which ones do shows in the base of the surveyed buildings next door.
// ground.json: surveyed buildings whose base is too low, by the City's outline edition ([x, y, height, metres to take off])
{const c=60/K,G=new Map(),fix=new Map(JSON.parse(fs.readFileSync("ground.json")).filter(g=>!g[4]).map(g=>[g.slice(0,3).join(),g[3]]));for(const b of ALL)if(!b.s&&b.w<1500)put(G,Math.floor(b.x/c)+","+Math.floor(b.y/c),b);let deep=0,sv=0,gone=0;
 for(const b of ALL){let d=0;if(b.s){let N=[];for(const r of[1,2,4]){N=[];for(let i=-r;i<=r;i++)for(let j=-r;j<=r;j++)for(const o of G.get((Math.floor(b.x/c)+i)+","+(Math.floor(b.y/c)+j))||[])N.push([Math.hypot(o.x-b.x,o.y-b.y),o.z0]);if(N.length>=5)break}
   N=N.sort((p,q)=>p[0]-q[0]).slice(0,9).map(n=>n[1]).sort((p,q)=>p-q);const e=N.length<3?10:N[N.length>>1]-b.z0;d=e>=5?10:e>=3?e:0;if(d)deep++}
  else{d=fix.get([Math.round(b.x),Math.round(b.y),+b.h.toFixed(1)].join())||0;if(d)sv++}
  if(!d)continue;b.h-=d;if(b.h<1.2){b.off=1;gone++;continue}
  for(const k of new Set([b.a,b.b,b.c].filter(Boolean))){const V=k[0];for(let i=2;i<V.length;i+=3)V[i]=Math.max(0,V[i]-d);k[1]=k[1].filter((_,i,I)=>{const t=i-i%3;return V[I[t]*3+2]>.15||V[I[t+1]*3+2]>.15||V[I[t+2]*3+2]>.15});const m=new Map(),v=[],o=[];for(const i of k[1]){let j=m.get(i);if(j===undefined){j=m.size;m.set(i,j);v.push(V[i*3],V[i*3+1],V[i*3+2])}o.push(j)}k[0]=v;k[1]=o}
  if(!b.c[1].length)b.off=1;else if(!b.b[1].length)b.b=b.c;if(b.a&&(!b.a[1].length||b.h<18&&b.w<2600))b.a=null}
 console.log({deep,sv,gone})}
// some buildings are in the model twice, surveyed and as a detailed model: keep the detailed one
{const Q=3,occ=new Map();for(const b of ALL)if(b.s&&!b.off){const R0=raster(b.b[0],b.b[1],2,400);for(let j=0;j<R0.h;j++)for(let i=0;i<R0.w;i++)if(R0.G[j*R0.w+i]>1){const x=Math.floor((b.x*K+R0.ox+(i+.5)*R0.cell)/Q),y=Math.floor((b.y*K+R0.oy+(j+.5)*R0.cell)/Q);occ.set(x*1e8+y,Math.max(occ.get(x*1e8+y)||0,R0.G[j*R0.w+i]))}}
 let twice=0;const big=[];for(const b of ALL){if(b.s||b.off)continue;const[V,I]=b.c,cx=b.x*K,cy=b.y*K;let a=0,t0=0;for(let t=0;t<I.length;t+=3){const p=I[t]*3,q=I[t+1]*3,r=I[t+2]*3,A=Math.abs((V[q]-V[p])*(V[r+1]-V[p+1])-(V[r]-V[p])*(V[q+1]-V[p+1]))/2;if(A<.2)continue;t0+=A;const x=Math.floor((cx+(V[p]+V[q]+V[r])/3)/Q),y=Math.floor((cy+(V[p+1]+V[q+1]+V[r+1])/3)/Q);if(occ.has(x*1e8+y))a+=A}
  if(t0&&a/t0>.6){b.off=1;twice++;if(b.h>60)big.push(Math.round(b.h))}}console.log("in the model twice",twice,"tall ones",big.length)}
{for(const b of ALL){if(b.off)continue;const key=[b.x,b.y,b.h].map(v=>Math.round(v)).join();if(once.has(key)){dup++;continue}once.add(key);n++;const X=(b.x+R)/(2*R),Y=(R-b.y)/(2*R),cx=Math.floor(X*32768),cy=Math.floor(Y*32768);
 b.X=X;b.Y=Y;b.k=b.h>=45?3:b.w<420&&b.h<14?0:b.h<14?1:2;MAT.forEach((m,i)=>{if(m[0]>b.bb[0]&&m[0]<b.bb[2]&&m[1]>b.bb[1]&&m[1]<b.bb[3]&&(!hit[i]||hit[i].h<b.h))hit[i]=b});
 b.cell=(cy&3)*4+(cx&3);put(C,cx+"-"+cy,b);const p=(cx>>2)+"-"+(cy>>2);put(B,p,b);if(b.a)put(A,p,b)}}
if(process.argv[3]){const cs=M(-79.3805,43.6478);console.log([...B.values()].flat().filter(b=>b.h>150&&Math.hypot(b.x-cs[0],b.y-cs[1])<650).sort((a,b)=>b.h-a.h).map(b=>[(b.x/R*180).toFixed(5),(Math.atan(Math.sinh(b.y/6378137))*180/Math.PI).toFixed(5),Math.round(b.h),Math.round(b.w)].join(" ")).join("\n"))}
// landmarks keep their full shape at every distance where single buildings can be told apart
hit.forEach((b,i)=>{if(b){b.k=MAT[i][2];b.b=b.c}console.log("material",MAT[i][2],b?Math.round(b.h)+" m "+Math.round(b.w)+" m2":"NOT FOUND")});
class W{constructor(){this.a=[]}u(v){while(v>127){this.a.push(v&127|128);v=Math.floor(v/128)}this.a.push(v)}s(v){this.u(v<0?-v*2-1:v*2)}}
const q=v=>Math.round(v*10);
// streams of like numbers compress far better than mixed records
function enc(L,key,z,tx,ty){const n2=2**z,s=Array.from({length:6},()=>new W);const size=2*R/n2*K*10;let px=0,py=0;L=[...L].sort((a,b)=>(a.cell-b.cell)||(Math.floor(a.Y*n2*64)-Math.floor(b.Y*n2*64))||(a.X-b.X));
 for(const b of L){const[V,I]=b[key],x=Math.round((b.X*n2-tx)*size),y=Math.round((b.Y*n2-ty)*size);s[0].u(b.cell);s[0].u(b.k);s[0].u(q(b.h));s[0].u(V.length/3);s[0].u(I.length/3);s[1].s(x-px);s[1].s(y-py);px=x;py=y;let a=0,c=0,d=0;
  for(let i=0;i<V.length;i+=3){const x=q(V[i]),y=q(V[i+1]),z=q(V[i+2]);s[2].s(x-a);s[3].s(y-c);s[4].s(z-d);a=x;c=y;d=z}let p=0;for(const i of I){s[5].s(i-p);p=i}}
 const h=new W;h.u(L.length);s.forEach(x=>h.u(x.a.length));return Buffer.concat([h,...s].map(x=>Buffer.from(x.a)))}
fs.rmSync(OUT,{recursive:true,force:true});for(const d of["13","15"])fs.mkdirSync(OUT+"/"+d,{recursive:true});const T={};
const save=(f,b,k)=>{const g=zlib.gzipSync(b,{level:9});fs.writeFileSync(OUT+"/"+f,g);const t=T[k]=T[k]||{files:0,bytes:0,max:0};t.files++;t.bytes+=g.length;t.max=Math.max(t.max,g.length);return g.length};
const ix={b:[],c:[]};for(const[k,L]of B){const[x,y]=k.split("-").map(Number);ix.b.push([x,y,Math.max(...L.map(b=>Math.round(b.h)))]);save("13/"+k+".bin",enc(L,"b",13,x,y),"b")}
for(const[k,L]of C){const[x,y]=k.split("-").map(Number);ix.c.push([x,y]);save("15/"+k+".bin",enc(L,"c",15,x,y),"c")}
const parts=[...A].map(([k,L])=>{const[x,y]=k.split("-").map(Number);return[x,y,enc(L,"a",13,x,y)]}),h=new W;h.u(parts.length);parts.forEach(p=>{h.u(p[0]);h.u(p[1]);h.u(p[2].length)});save("a.bin",Buffer.concat([Buffer.from(h.a),...parts.map(p=>p[2])]),"a");
fs.writeFileSync(OUT+"/index.json",JSON.stringify(ix));console.log("duplicates",dup);console.log(n,"buildings",JSON.stringify(T),"in A",[...A.values()].reduce((a,l)=>a+l.length,0));
