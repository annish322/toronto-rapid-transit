// stage 5: ground cover, trees and water, in small files the site streams beside the buildings. Sources: README.md
import fs from "fs";import zlib from "zlib";import earcut from "earcut";import {mtm,LC} from "./geo.mjs";import {tile} from "./mvt.mjs";
const IN=process.argv[2]||".",OUT=process.argv[3]||"../../city",R=20037508.342789244,K=Math.cos(43.7*Math.PI/180);
const ll=(X,Y)=>[(X-.5)*360,Math.atan(Math.sinh(Math.PI*(1-2*Y)))*180/Math.PI],mX=l=>l/360+.5,mY=l=>.5-Math.log(Math.tan(Math.PI/4+l*Math.PI/360))/2/Math.PI;
const cover=fs.readFileSync(IN+"/lc.raw"),at=(e,n)=>{const x=(e-LC.X0)/LC.R|0,y=(LC.Y1-n)/LC.R|0;return x<0||y<0||x>=LC.W||y>=LC.H?0:cover[y*LC.W+x]};
const ix=JSON.parse(fs.readFileSync(OUT+"/index.json")),T=ix.b.map(b=>[b[0],b[1]]);let seed=7;const rnd=()=>{seed=Math.imul(seed^seed>>>15,2246822519)^seed<<7;seed^=seed>>>13;return(seed>>>0)/4294967296};
const gz=(f,b)=>{const g=zlib.gzipSync(b,{level:9});fs.writeFileSync(OUT+"/"+f,g);return g.length};for(const d of["g","t"]){fs.rmSync(OUT+"/"+d,{recursive:true,force:true});fs.mkdirSync(OUT+"/"+d,{recursive:true})}
// a square of the map as an n x n grid: how much of each cell is lawn, dry grass or bare soil, and tree cover, in sixths of 5. 255: no data
function grid(x,y,z,n,ss){const g=17,P=[];for(let j=0;j<g;j++)for(let i=0;i<g;i++)P.push(mtm(...ll((x+i/(g-1))/2**z,(y+j/(g-1))/2**z)));const o=new Uint8Array(n*n),m=n*ss;
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){let a=0,d=0,c=0,v=0;for(let q=0;q<ss*ss;q++){const u=(i*ss+q%ss+.5)/m*(g-1),w=(j*ss+(q/ss|0)+.5)/m*(g-1),k=u|0,l=w|0,s=u-k,t=w-l,A=P[l*g+k],B=P[l*g+k+1],C=P[l*g+g+k],D=P[l*g+g+k+1];
   const k1=at((A[0]*(1-s)+B[0]*s)*(1-t)+(C[0]*(1-s)+D[0]*s)*t,(A[1]*(1-s)+B[1]*s)*(1-t)+(C[1]*(1-s)+D[1]*s)*t);if(k1){v++;if(k1===2||k1===8||k1===4)a++;else if(k1===3)d++;else if(k1===1)c++}}
  o[j*n+i]=v*2<ss*ss?255:Math.round(a/v*5)+6*Math.round(d/v*5)+36*Math.round(c/v*5)}return o}
let gb=0;for(const[x,y]of T)gb+=gz(`g/${x}-${y}.bin`,Buffer.from(grid(x,y,13,1024,2)));
{const x0=Math.min(...T.map(t=>t[0])),x1=Math.max(...T.map(t=>t[0]))+1,y0=Math.min(...T.map(t=>t[1])),y1=Math.max(...T.map(t=>t[1]))+1,n=256,w=(x1-x0)*n,h=(y1-y0)*n,o=new Uint8Array(w*h);for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){const g=grid(x,y,13,n,5);for(let j=0;j<n;j++)o.set(g.subarray(j*n,j*n+n),((y-y0)*n+j)*w+(x-x0)*n)}
 ix.g=[x0,y0,x1-x0,y1-y0,n];console.log("ground",T.length,(gb/1e6).toFixed(1)+" MB, overview",w+"x"+h,gz("g.bin",Buffer.from(o)))}
// ---- trees: every tree the City mapped from the air, with its measured height; street trees add the species; the closed canopy between them is filled in
const F64=fs.readFileSync(IN+"/tp.f64"),pts=new Float64Array(F64.buffer,F64.byteOffset,F64.length/8),H4=fs.readFileSync(IN+"/tp.h"),hh=new Float32Array(H4.buffer,H4.byteOffset,H4.length/4),st=JSON.parse(fs.readFileSync(IN+"/st.json"));
const M=1/(2*R*K),C=6*M,A=new Map(),key=(x,y)=>x*16777216+y,L=[];const put=(X,Y,h,k)=>{const t={X,Y,h,k};L.push(t);const q=key(Math.floor(X/C),Math.floor(Y/C));(A.get(q)||A.set(q,[]).get(q)).push(t)};
const near=(X,Y,r)=>{const a=Math.floor(X/C),b=Math.floor(Y/C);let best=null,d=r*M;for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)for(const t of A.get(key(a+i,b+j))||[]){const e=Math.hypot(t.X-X,t.Y-Y);if(e<d){d=e;best=t}}return best};
for(let i=0;i<hh.length;i++)put(mX(pts[i*2]),mY(pts[i*2+1]),Math.min(34,Math.max(3,hh[i])),0);const seen=L.length;
// 0 broadleaf, 1 conifer, 2 light foliage, 3 red foliage, 4 blue spruce, 5 small flowering
const kind=s=>/spruce, colorado/i.test(s)?4:/spruce|pine|cedar|fir\b|hemlock|juniper|yew|larch|redwood|cypress/i.test(s)?1:/crimson|schwedler|royal red|purple|copper/i.test(s)?3:/locust|coffee|willow|birch|ailanthus|heaven/i.test(s)?2:/lilac|serviceberry|apple|cherry|redbud|magnolia|hawthorn|pear/i.test(s)?5:0;
let named=0,added=0;for(const[x,y,d,s]of st){const X=mX(x),Y=mY(y),k=kind(s),t=near(X,Y,6);if(t){if(!t.s){t.k=k;t.s=1;named++}continue}if(d<3)continue;put(X,Y,k===5?Math.min(8,3+d*.15):3+21*(1-Math.exp(-d*.032)),k);L[L.length-1].s=1;added++}
// where the land cover shows closed canopy but no mapped tree, one tree about every 9 m, as tall as its neighbours
const cell=100*M,avg=new Map();for(const t of L){const q=key(Math.floor(t.X/cell),Math.floor(t.Y/cell)),a=avg.get(q)||avg.set(q,[0,0]).get(q);a[0]+=t.h;a[1]++}let fill=0;const step=9*M;
for(const[x,y]of T){const s=1/8192,x0=x*s,y0=y*s,n=Math.floor(s/step);const P=[0,1,2,3].map(i=>mtm(...ll(x0+(i&1)*s,y0+(i>>1)*s)));for(let j=0;j<n;j++)for(let i=0;i<n;i++){const u=(i+.1+.8*rnd())/n,v=(j+.1+.8*rnd())/n,e=(P[0][0]*(1-u)+P[1][0]*u)*(1-v)+(P[2][0]*(1-u)+P[3][0]*u)*v,m=(P[0][1]*(1-u)+P[1][1]*u)*(1-v)+(P[2][1]*(1-u)+P[3][1]*u)*v;
  if(at(e,m)!==1||at(e+3,m)!==1||at(e-3,m)!==1||at(e,m+3)!==1||at(e,m-3)!==1)continue;const X=x0+u*s,Y=y0+v*s;if(near(X,Y,5.6))continue;const a=avg.get(key(Math.floor(X/cell),Math.floor(Y/cell)));put(X,Y,Math.min(30,Math.max(6,(a&&a[1]>3?a[0]/a[1]:13)*(.8+.4*rnd()))),rnd()<.1?1:0);fill++}}
const by=new Map(T.map(t=>[t.join("-"),[]]));let out=0;for(const t of L){const q=by.get(Math.floor(t.X*8192)+"-"+Math.floor(t.Y*8192));q?q.push(t):out++}let tb=0,mx=0;
for(const[k,q]of by){const[x,y]=k.split("-").map(Number),c=Array.from({length:64},()=>[]);for(const t of q){const u=(t.X*8192-x)*8,v=(t.Y*8192-y)*8;c[(v|0)*8+(u|0)].push([Math.floor((u%1)*4096),Math.floor((v%1)*4096),Math.min(127,Math.round(t.h*3)),t.k,rnd()**(t.h/12)])}
 // tall trees first: a distant view draws only the start of each list
 const n=q.length,b=Buffer.alloc(128+n*5);let i=0;c.forEach((l,j)=>{l.sort((a,b)=>b[4]-a[4]);b.writeUInt16LE(l.length,j*2);for(const t of l){b[128+i]=t[0]&255;b[128+n+i]=t[1]&255;b[128+2*n+i]=t[0]>>8|(t[1]>>8)<<4;b[128+3*n+i]=t[2];b[128+4*n+i]=t[3];i++}});tb+=gz(`t/${k}.bin`,b);mx=Math.max(mx,n)}
console.log("trees",{seen,named,added,fill,out,total:L.length,most:mx,MB:+(tb/1e6).toFixed(1)});
// ---- water: OpenStreetMap shapes from the same tiles the map draws, and how far each point is from shore
const fl=fs.readdirSync(IN+"/mvt").map(f=>f.slice(0,-4).split("-").map(Number)),wx=Math.min(...fl.map(f=>f[0])),wy=Math.min(...fl.map(f=>f[1])),ww=Math.max(...fl.map(f=>f[0]))-wx+1,wh=Math.max(...fl.map(f=>f[1]))-wy+1,N=32,mw=ww*N,mh=wh*N,mask=new Uint8Array(mw*mh),V=[],I=[];const area=r=>{let a=0;for(let i=0,j=r.length-2;i<r.length;j=i,i+=2)a+=r[j]*r[i+1]-r[i]*r[j+1];return a};
for(const[x,y]of fl)for(const f of tile(fs.readFileSync(`${IN}/mvt/${x}-${y}.pbf`),["water"]).water||[]){if(f.t!==3||f.p.class==="swimming_pool")continue;const ox=(x-wx)*4096,oy=(y-wy)*4096;let cur=null;const polys=[];for(const r of f.r)if(r.length>5)area(r)>0?polys.push(cur=[r]):cur&&cur.push(r);
  for(const p of polys){const flat=p.flat(),ho=[];let n=0;for(const r of p){if(n)ho.push(n);n+=r.length/2}const b=V.length/2;for(let i=0;i<flat.length;i+=2)V.push(flat[i]+ox,flat[i+1]+oy);for(const t of earcut(flat,ho))I.push(b+t)}
  // coarse mask, even-odd per feature
  for(let j=0;j<N;j++){const Y=(j+.5)*4096/N,X=[];for(const r of f.r)for(let i=0,k=r.length-2;i<r.length;k=i,i+=2)if((r[i+1]>Y)!==(r[k+1]>Y))X.push(r[i]+(Y-r[i+1])/(r[k+1]-r[i+1])*(r[k]-r[i]));X.sort((a,b)=>a-b);for(let k=0;k+1<X.length;k+=2)for(let i=Math.max(0,Math.ceil(X[k]*N/4096-.5));i<N&&(i+.5)*4096/N<X[k+1];i++)mask[((y-wy)*N+j)*mw+(x-wx)*N+i]=1}}
const D=new Float32Array(mw*mh).fill(1e6);for(let i=0;i<D.length;i++)if(!mask[i])D[i]=0;const rel=(i,j,di,dj,c)=>{const a=i+di,b=j+dj;if(a>=0&&b>=0&&a<mw&&b<mh){const v=D[b*mw+a]+c;if(v<D[j*mw+i])D[j*mw+i]=v}};
for(let j=0;j<mh;j++)for(let i=0;i<mw;i++){rel(i,j,-1,0,1);rel(i,j,0,-1,1);rel(i,j,-1,-1,1.414);rel(i,j,1,-1,1.414)}for(let j=mh-1;j>=0;j--)for(let i=mw-1;i>=0;i--){rel(i,j,1,0,1);rel(i,j,0,1,1);rel(i,j,1,1,1.414);rel(i,j,-1,1,1.414)}
const m=2*R*K/16384/N,dist=Buffer.from(Uint8Array.from(D,d=>Math.min(255,Math.round(Math.sqrt(d*m/4000)*255))));class W{constructor(){this.a=[]}u(v){while(v>127){this.a.push(v&127|128);v=Math.floor(v/128)}this.a.push(v)}s(v){this.u(v<0?-v*2-1:v*2)}}
const w=new W;let p=0,q=0;w.u(wx);w.u(wy);w.u(ww);w.u(wh);w.u(N);w.u(V.length/2);w.u(I.length);for(let i=0;i<V.length;i+=2){w.s(Math.round(V[i])-p);w.s(Math.round(V[i+1])-q);p=Math.round(V[i]);q=Math.round(V[i+1])}p=0;for(const i of I){w.s(i-p);p=i}console.log("water",V.length/2,"points",I.length/3,"triangles",gz("w.bin",Buffer.concat([Buffer.from(w.a),dist])),"bytes",mw+"x"+mh);
fs.writeFileSync(OUT+"/index.json",JSON.stringify(ix));
