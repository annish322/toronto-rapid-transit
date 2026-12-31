// stage 1: every building of the City's model -> three levels of detail, in cells of the web map grid
import {rows} from "./wkb.mjs";import fs from "fs";import v8 from "v8";import {raster,stack,box} from "./mass.mjs";import {MeshoptSimplifier as M} from "meshoptimizer";await M.ready;
// node 2-shape.mjs <part> <parts> [name]: Toronto, from out/ to b1/.  With MISS=<folder>: Mississauga's model, from there to b1m/
const MISS=process.env.MISS,SRC=MISS||"out",DST=MISS?"b1m":"b1",T=[+process.argv[2],+process.argv[3]],only=process.argv[4];const fl=fs.readdirSync(SRC).filter(f=>MISS?/gpkg$/.test(f):/^Multi.*gpkg$/.test(f)).map(f=>[f,fs.statSync(SRC+"/"+f).size]).sort((a,b)=>b[1]-a[1]).map(x=>x[0]).filter((f,i)=>only?f.includes(only):i%T[1]===T[0]);
const R=20037508.342789244,K=Math.cos(43.7*Math.PI/180);fs.mkdirSync(DST,{recursive:true});
// weld, drop the underside and zero-area faces
function clean(P,x0,y0,z0,q){const id=new Map(),V=[],I=[];const vx=p=>{const a=Math.round((p[0]-x0)*K/q),b=Math.round((p[1]-y0)*K/q),c=Math.round((p[2]-z0)/q),k=a+","+b+","+c;let i=id.get(k);if(i===undefined){i=V.length/3;id.set(k,i);V.push(a*q,b*q,c*q)}return i};const seen=new Set();
 for(const t of P){const r=t[0];const a=vx(r[0]);for(let j=1;j+2<r.length;j++){const b=vx(r[j]),c=vx(r[j+1]);if(a===b||b===c||a===c)continue;if(V[a*3+2]<.3&&V[b*3+2]<.3&&V[c*3+2]<.3)continue;const k=[a,b,c].sort((m,n)=>m-n).join();if(seen.has(k))continue;seen.add(k);I.push(a,b,c)}}return[V,I]}
const pack=(V,I)=>{const m=new Map(),v=[],i=[];for(const a of I){let j=m.get(a);if(j===undefined){j=m.size;m.set(a,j);v.push(V[a*3],V[a*3+1],V[a*3+2])}i.push(j)}return[v,i]};
function simp(V,I,err,max,flags=[]){if(I.length<36)return[V,I];const p=Float32Array.from(V),i=Uint32Array.from(I);let[o]=M.simplify(i,p,3,12,err,["ErrorAbsolute","Prune",...flags]);if(o.length>max*3){let e=err*2;while(o.length>max*3&&e<1.3){[o]=M.simplify(i,p,3,12,e,["ErrorAbsolute","Prune"]);e*=1.6}}if(o.length<12)return[V,I];return pack(V,o)}
// the City's planning models can hold a whole block: cut them into the buildings that stand apart
function split(V,I){const R=raster(V,I,.7,420);let r=null;for(const[t,m]of[[2.2,45],[20,160],[30,160],[42,160]]){const q=parts(R,t,m);if(!r||q.big.length>r.big.length)r=q}return cut(V,I,R,r)}
function parts(R,TH,MIN){const{G,w,h}=R,L=new Int32Array(w*h),big=[];let n=0;const Q=new Int32Array(w*h);
 for(let s=0;s<L.length;s++){if(L[s]||G[s]<TH)continue;n++;let a=0,b=0;Q[b++]=s;L[s]=n;while(a<b){const k=Q[a++],x=k%w;for(const[d,e]of[[1,0],[-1,0],[0,1],[0,-1]]){const u=x+d,q=k+d+e*w;if(u<0||u>=w||q<0||q>=L.length||L[q]||G[q]<TH)continue;L[q]=n;Q[b++]=q}}if(b*R.cell*R.cell>=MIN)big.push(n)}return{L,big}}
function cut(V,I,R,{L,big}){const{w,h}=R,Q=new Int32Array(w*h);
 if(big.length<2)return[[V,I]];const ok=new Set(big);let a=0,b=0;for(let k=0;k<L.length;k++)if(ok.has(L[k]))Q[b++]=k;else L[k]=0;
 while(a<b){const k=Q[a++],x=k%w;for(const[d,e]of[[1,0],[-1,0],[0,1],[0,-1]]){const u=x+d,q=k+d+e*w;if(u<0||u>=w||q<0||q>=L.length||L[q])continue;L[q]=L[k];Q[b++]=q}}
 const by=new Map(big.map(b=>[b,[]]));for(let t=0;t<I.length;t+=3){let x=0,y=0;for(let j=0;j<3;j++){x+=V[I[t+j]*3]/3;y+=V[I[t+j]*3+1]/3}const l=L[Math.min(h-1,Math.max(0,Math.floor((y-R.oy)/R.cell)))*w+Math.min(w-1,Math.max(0,Math.floor((x-R.ox)/R.cell)))];by.get(l)?.push(I[t],I[t+1],I[t+2])}
 return[...by.values()].filter(i=>i.length>11).map(i=>pack(V,i))}
let st={n:0,raw:0,c:0,b:0,a:0,cv:0};
for(const f of fl){const O=[];for(const[r,P]of rows(SRC+"/"+f)){if(!P.length||MISS&&r.Status!=="Existing")continue; // proposed and demolished buildings are in that file too
 let x=1e12,X=-1e12,y=1e12,Y=-1e12,z=1e9,Z=-1e9;for(const t of P)for(const p of t[0]){if(p[0]<x)x=p[0];if(p[0]>X)X=p[0];if(p[1]<y)y=p[1];if(p[1]>Y)Y=p[1];if(p[2]<z)z=p[2];if(p[2]>Z)Z=p[2]}
 const ox=(x+X)/2,oy=(y+Y)/2;if(Z-z<1.5)continue;const cp=r.source==="City Planning";
 const m=clean(P,ox,oy,z,cp?.1:.05);if(!m[1].length)continue;st.raw+=P.length;
 for(const[V,I]of cp?split(...m):[m]){x=y=1e9;X=Y=Z=-1e9;for(let i=0;i<V.length;i+=3){x=Math.min(x,V[i]);X=Math.max(X,V[i]);y=Math.min(y,V[i+1]);Y=Math.max(Y,V[i+1]);Z=Math.max(Z,V[i+2])}const mx=(x+X)/2,my=(y+Y)/2,H=Z,W=(X-x)*(Y-y),cx=ox+mx/K,cy=oy+my/K;if(H<1.5)continue;for(let i=0;i<V.length;i+=3){V[i]-=mx;V[i+1]-=my}
 const big=cp&&W>10000&&I.length<12e5;let c=simp(V,I,big?.2:cp?.35:.12,big?11000:cp?3500:1200);let rs=null;const ras=()=>rs||(rs=raster(V,I,W>40000?1.2:.6));
 if(c[1].length>(big?48000:cp?18000:6000)){const q=stack(ras(),9,3,.5,3);if(q[1].length)c=q}
 let b=W<420&&H<14?box(c[0],c[1]):null;if(!b){const q=stack(ras(),cp?4:3,cp?5:3.5,1.1,14);b=q[1].length&&q[1].length<c[1].length?q:c}
 let a=null;if(H>=18||W>=2600){const q=stack(ras(),H>60?3:1,9,3.2,60);a=q[1].length&&q[1].length<b[1].length?q:b}
 st.n++;st.c+=c[1].length/3;st.cv+=c[0].length/3;st.b+=b[1].length/3;if(a)st.a+=a[1].length/3;
 O.push({x:cx,y:cy,h:H,w:W,bb:[ox+x/K,oy+y/K,ox+X/K,oy+Y/K],z0:z,s:cp?1:0,id:r.buildingid||0,c,b,a,...(MISS?{yr:r.STRUCTURE_YEAR_BLT||0,use:r.BUILDING_USE||"",ad:r.ADDRESS||""}:{})})}}
 fs.writeFileSync(DST+"/"+f.slice(0,-5)+".v8",v8.serialize(O))}
console.log(JSON.stringify(st));
