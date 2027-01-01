// outlines and laser heights -> buildings in three levels of detail, like 2-shape.mjs does for the City models
// node raise.mjs <part>/<parts> [squares...]   writes b1x/<square>.v8
import fs from "fs";import v8 from "v8";import {MeshoptSimplifier as M} from "meshoptimizer";import {lcc,mX,mY} from "./lcc.mjs";import {raise,inside} from "./roof.mjs";import {raster,stack,box} from "../mass.mjs";await M.ready;
const R=20037508.342789244,K=Math.cos(43.7*Math.PI/180),[pt,ps]=process.argv[2].split("/").map(Number),OUT=process.env.OUT||"b1x",BY=process.env.BY||"by",LIDS=(process.env.LIDAR||"lidar").split(","),LID=k=>LIDS.find(d=>fs.existsSync(d+"/"+k+".bin"));fs.mkdirSync(OUT,{recursive:true});
// some sources repeat a ring's first point at its end, others do not
const open=r=>{const a=r[0],b=r[r.length-1];return a[0]===b[0]&&a[1]===b[1]?r.slice(0,-1):r};
// the map tiles turn storeys into ceil(storeys*3.66). Towers here measure about 3.25 m per storey to their highest point (storey.mjs)
const storeys=h=>{const n=Math.round(h/3.66-.13);return Math.ceil(n*3.66-1e-6)===h?+(n*3.25).toFixed(1):h};
const pack=(V,I)=>{const m=new Map(),v=[],i=[];for(const a of I){let j=m.get(a);if(j===undefined){j=m.size;m.set(a,j);v.push(V[a*3],V[a*3+1],V[a*3+2])}i.push(j)}return[v,i]};
function weld(V,I){const id=new Map(),v=[],o=[],seen=new Set(),m=[];for(let i=0;i<V.length;i+=3){const a=Math.round(V[i]*20),b=Math.round(V[i+1]*20),c=Math.round(V[i+2]*20),k=a+","+b+","+c;let j=id.get(k);if(j===undefined){j=v.length/3;id.set(k,j);v.push(a/20,b/20,c/20)}m.push(j)}for(let t=0;t<I.length;t+=3){const a=m[I[t]],b=m[I[t+1]],c=m[I[t+2]];if(a===b||b===c||a===c)continue;const k=[a,b,c].sort((p,q)=>p-q).join();if(seen.has(k))continue;seen.add(k);o.push(a,b,c)}return[v,o]}
function simp(V,I,err,max){if(I.length<36)return[V,I];const p=Float32Array.from(V),i=Uint32Array.from(I);let[o]=M.simplify(i,p,3,12,err,["ErrorAbsolute","Prune"]);if(o.length>max*3){let e=err*2;while(o.length>max*3&&e<1.3){[o]=M.simplify(i,p,3,12,e,["ErrorAbsolute","Prune"]);e*=1.6}}return o.length<12?[V,I]:pack(V,o)}
const LX=process.argv.slice(3),L=(LX.length?LX:fs.readdirSync(BY).map(f=>f.slice(0,-5))).filter((k,i)=>i%ps===pt&&!fs.existsSync(OUT+"/"+k+".v8")&&LID(k)).map(k=>[k,fs.statSync(BY+"/"+k+".json").size]).sort((a,b)=>b[1]-a[1]).map(a=>a[0]);
for(const k of L){const t0=Date.now(),J=JSON.parse(fs.readFileSync(BY+"/"+k+".json")),li=JSON.parse(fs.readFileSync(LID(k)+"/"+k+".json")),buf=fs.readFileSync(LID(k)+"/"+k+".bin"),A=new Int16Array(buf.buffer,buf.byteOffset,buf.length/2),{w,h,b}=li,fresh=/_202[2-5]$/.test([...li.used].sort((a,b)=>b[1]-a[1])[0]?.[0]),N=w*h,O=[],st={n:0,low:0,none:0,planes:0,steps:0,osm:0,flat:0};
 for(const[src,rings,oh]of J.l){const o=rings[0];let c=[0,0];for(const p of o){c[0]+=p[0]/o.length;c[1]+=p[1]/o.length}const X=(mX(c[0])*2-1)*R,Y=(1-mY(c[1])*2)*R,loc=p=>[((mX(p[0])*2-1)*R-X)*K,((1-mY(p[1])*2)*R-Y)*K];
  const[e0,n0]=lcc(...c),e=2e-4,[ex,nx]=lcc(c[0]+e,c[1]),[ey,ny]=lcc(c[0],c[1]+e),px=loc([c[0]+e,c[1]])[0],py=loc([c[0],c[1]+e])[1],a1=(ex-e0)/px,a2=(ey-e0)/py,b1=(nx-n0)/px,b2=(ny-n0)/py;
  const cx=e0-b[0]-.5,cy=b[3]-n0-.5,rd=(i,j,s)=>i<0||j<0||i>=w||j>=h?-32768:A[s+j*w+i];
  const L2=rings.map(r=>open(r).map(loc)),q=[];for(const p of L2[0]){const i=Math.round(cx+a1*p[0]+a2*p[1]),j=Math.round(cy-b1*p[0]-b2*p[1]),v=rd(i,j,0);if(v>-32000)q.push(v/10)}
  if(!q.length){st.none++;continue}q.sort((a,b)=>a-b);const base=q[q.length*.25|0];
  // height of the surface above the building's ground, between the four nearest laser cells
  const Z=(x,y)=>{const i=cx+a1*x+a2*y,j=cy-b1*x-b2*y,u=Math.floor(i),v=Math.floor(j),f=i-u,g=j-v;let s=0,m=0;for(const[d,l,t]of[[0,0,(1-f)*(1-g)],[1,0,f*(1-g)],[0,1,(1-f)*g],[1,1,f*g]]){if(t<.02)continue;const n=rd(u+d,v+l,N);if(n<=-32000)continue;s+=t*(n/20+rd(u+d,v+l,0)/10-base);m+=t}return m>.3?s/m:NaN};
  let r=null;try{r=raise(L2[0],L2.slice(1),Z,Math.round(X)^Math.round(Y))}catch(x){st.err=(st.err||0)+1;if(st.err<3)console.log(k,x.message)}
  // a tall building finished after the survey: OpenStreetMap says how high it is. In the lists of status/4-towers.mjs, t[3]=0 marks an outline
  // older than the survey: there a measured height of more than half the mapped one wins over the storeys,
  // and any height measured since 2022 does (one edit had made a 10 m courtyard building a tower of 33 storeys)
  let est=0;const tl=J.tall.find(t=>{if(!(inside(t[0][0],t[0][1],o)||oh===t[1]&&inside(c[0],c[1],t[2])))return false;const g=open(t[2]).map(loc),z=[],xs=g.map(p=>p[0]),ys=g.map(p=>p[1]);for(let y=Math.min(...ys)+.5;y<Math.max(...ys);y+=1.5)for(let x=Math.min(...xs)+.5;x<Math.max(...xs);x+=1.5)if(inside(x,y,g)){const v=Z(x,y);if(v===v)z.push(v)}z.sort((a,b)=>a-b);const e=storeys(t[1]),v=z[z.length*.95|0]||0;return e>v*1.3+8&&(t[3]!==0||v<e*.5&&!fresh)});if(tl)est=storeys(tl[1]);
  if((!r||r.low)&&!est){r?st.low++:st.none++;continue}
  let ms=r&&!r.low?[[r.V,r.I]]:[];if(r&&!r.low)st[r.kind]++;if(est){st.osm++;const g=open(tl[2]).map(loc),W=[],F=[];let A=0,top=0;
   // mapped in parts, the podium and the setbacks are there: every part stands from its own bottom to its own top, as one building
   for(const[pr,ph,min]of tl[4]||[]){const z=storeys(ph);if(z<min+2)continue;let m=null;try{m=raise(open(pr).map(loc),[],()=>z,1)}catch{}if(!m||!m.V)continue;const n=W.length/3;for(let i=0;i<m.V.length;i+=3)W.push(m.V[i],m.V[i+1],m.V[i+2]<.05?min:m.V[i+2]);for(const i of m.I)F.push(i+n);if(!min)A+=m.A;top=Math.max(top,z)}
   if(top>=est*.9){st.parts=(st.parts||0)+1;let a=0;for(let i=0,j=g.length-1;i<g.length;j=i++)a+=g[j][0]*g[i][1]-g[i][0]*g[j][1];ms=ms.length&&A<Math.abs(a/2)*.8?[...ms,[W,F]]:[[W,F]]}
   else{const V=raise(g,[],()=>est,1);if(V&&V.V)ms=ms.length&&V.A<r.A*.8?[...ms,[V.V,V.I]]:[[V.V,V.I]]}}
  for(const m of ms){let[V,I]=weld(...m);if(I.length<12)continue;let x=1e9,Xx=-1e9,y=1e9,Yy=-1e9,H=0;for(let i=0;i<V.length;i+=3){x=Math.min(x,V[i]);Xx=Math.max(Xx,V[i]);y=Math.min(y,V[i+1]);Yy=Math.max(Yy,V[i+1]);H=Math.max(H,V[i+2])}if(H<1.8)continue;const mx=(x+Xx)/2,my=(y+Yy)/2,W=(Xx-x)*(Yy-y);for(let i=0;i<V.length;i+=3){V[i]-=mx;V[i+1]-=my}
   const c=simp(V,I,.1,1200);let rs=null;const ras=()=>rs||(rs=raster(V,I,W>40000?1.2:.6));let bb=W<420&&H<14?box(c[0],c[1]):null;if(!bb){const q=c[1].length<120?c:stack(ras(),3,3.5,1.1,14);bb=q[1].length&&q[1].length<c[1].length?q:c}let a=null;if(H>=18||W>=2600){const q=stack(ras(),H>60?3:1,9,3.2,60);a=q[1].length&&q[1].length<bb[1].length?q:bb}
   st.n++;st.tri=(st.tri||0)+c[1].length/3;O.push({x:X+mx/K,y:Y+my/K,h:H,w:W,bb:[X+x/K,Y+y/K,X+Xx/K,Y+Yy/K],z0:base,s:0,id:0,c,b:bb,a,src,est:est?1:0})}}
 fs.writeFileSync(OUT+"/"+k+".v8",v8.serialize(O));console.log(k,JSON.stringify(st),((Date.now()-t0)/1000).toFixed(0)+"s","tallest",O.map(o=>Math.round(o.h)).sort((a,b)=>b-a).slice(0,8).join())}
