// stage 2: cells -> small files the site streams: city/a.bin (whole city), city/13 (all buildings, plain), city/15 (full roofs)
import fs from "fs";import v8 from "v8";import zlib from "zlib";import {raster} from "./mass.mjs";import {tile} from "./mvt.mjs";import {region,tiles} from "./regions.mjs";
// AROUND: the folder with the areas outside Toronto (tiles.json, b1m, b1x, mvt). Without it only Toronto is packed
const AROUND=process.env.AROUND,OUT=process.argv[2]||"../../city",R=20037508.342789244,K=Math.cos(43.7*Math.PI/180);
const M=(lng,lat)=>[lng/180*R,Math.log(Math.tan(Math.PI/4+lat*Math.PI/360))*6378137];
// LIST=<file>: write a light list of all buildings for arch/ and stop. Otherwise STYLES=<file> gives each building its style and evidence
const STY=process.env.STYLES&&v8.deserialize(fs.readFileSync(process.env.STYLES));if(!STY&&!process.env.LIST)throw new Error("set LIST or STYLES, see README");
const A=new Map(),B=new Map(),C=new Map(),put=(m,k,b)=>(m.get(k)||m.set(k,[]).get(k)).push(b);let n=0,dup=0;const once=new Set(),tall=[];
const ALL=fs.readdirSync("b1").flatMap(f=>v8.deserialize(fs.readFileSync("b1/"+f)));
// STATUS=<status.json>,<heights.json> from status/3-classify.mjs: which City Planning models stand today. 1 under construction, 2 finished since the
// laser survey, 4 not confirmed. 4-towers.mjs adds towers the models lack: 5 measured in the laser survey, 3 with a height estimated from storeys. "planned" ones have no record of a start and are left out, so the building they would replace stays;
// "gone" ones were torn down for a site.
// Standing ones get the ground and, where the survey is clearly higher, the height that the survey measured
const SK=b=>Math.round(b.x)+","+Math.round(b.y)+","+b.h.toFixed(1),SJ=(process.env.STATUS?.split(",")||[]).flatMap(f=>JSON.parse(fs.readFileSync(f))),SM=new Map(SJ.map(s=>[s.x+","+s.y+","+s.h.toFixed(1),s])),SC={};
for(const b of ALL){const s=SM.get(SK(b));if(!s)continue;b.sv=s;const k=s.st==="building"?1:s.st==="built"?2:s.st==="unverified"?4:0;if(k)b.status=k;if(s.st==="planned"||s.st==="gone"){b.off=1;SC[s.st]=(SC[s.st]||0)+1}}
// City Planning models reach 10 m below ground. Which ones do shows in the base of the surveyed buildings next door.
// ground.json: surveyed buildings whose base is too low, by the City's outline edition ([x, y, height, metres to take off])
{const c=60/K,G=new Map(),fix=new Map(JSON.parse(fs.readFileSync("ground.json")).filter(g=>!g[4]).map(g=>[g.slice(0,3).join(),g[3]]));for(const b of ALL)if(!b.s&&b.w<1500)put(G,Math.floor(b.x/c)+","+Math.floor(b.y/c),b);let deep=0,sv=0,gone=0;
 for(const b of ALL){let d=0;if(b.s){let N=[];for(const r of[1,2,4]){N=[];for(let i=-r;i<=r;i++)for(let j=-r;j<=r;j++)for(const o of G.get((Math.floor(b.x/c)+i)+","+(Math.floor(b.y/c)+j))||[])N.push([Math.hypot(o.x-b.x,o.y-b.y),o.z0]);if(N.length>=5)break}
   N=N.sort((p,q)=>p[0]-q[0]).slice(0,9).map(n=>n[1]).sort((p,q)=>p-q);const e=N.length<3?10:N[N.length>>1]-b.z0;d=e>=5?10:e>=3?e:0;const s=b.sv;if(s&&s.st==="stands"&&s.share>=.85){let w=Math.min(10,Math.max(0,10-s.dif));w=w<1.5?0:w>8.5?10:w;
   // how deep it reaches shows in the survey: the middle of its roofs and its top must both agree
   if(Math.abs(w-d)>2&&Math.abs(s.raw-w-s.seen)<Math.min(5,Math.abs(s.raw-d-s.seen)+.5)){d=w;SC.ground=(SC.ground||0)+1}}if(d)deep++;b.dd=d}
  else{d=fix.get([Math.round(b.x),Math.round(b.y),+b.h.toFixed(1)].join())||0;if(d)sv++}
  if(!d)continue;b.h-=d;if(b.h<1.2){b.off=1;gone++;continue}
  for(const k of new Set([b.a,b.b,b.c].filter(Boolean))){const V=k[0];for(let i=2;i<V.length;i+=3)V[i]=Math.max(0,V[i]-d);k[1]=k[1].filter((_,i,I)=>{const t=i-i%3;return V[I[t]*3+2]>.15||V[I[t+1]*3+2]>.15||V[I[t+2]*3+2]>.15});const m=new Map(),v=[],o=[];for(const i of k[1]){let j=m.get(i);if(j===undefined){j=m.size;m.set(i,j);v.push(V[i*3],V[i*3+1],V[i*3+2])}o.push(j)}k[0]=v;k[1]=o}
  if(!b.c[1].length)b.off=1;else if(!b.b[1].length)b.b=b.c;if(b.a&&(!b.a[1].length||b.h<18&&b.w<2600))b.a=null}
 // a roof the survey found clearly higher than the model has it, both at its top and over the middle of its roofs (trees and cranes reach over an edge): the model is stretched to it. Lower ones are left
 // alone, because the survey may have caught them unfinished
 for(const b of ALL){const s=b.sv;if(b.off||!s||s.st!=="stands"||s.share<.9||!b.s&&s.top<25)continue;const cur=s.raw-(b.dd||0),q=s.seen/cur,lim=Math.max(4,cur*.05),dif=s.dif+(b.s?(b.dd||0)-10:0);if(s.seen-cur<lim||dif<lim*.8||q>1.5)continue;b.h*=q;for(const k of new Set([b.a,b.b,b.c].filter(Boolean)))for(let i=2;i<k[0].length;i+=3)k[0][i]*=q;SC.higher=(SC.higher||0)+1}
 console.log({deep,sv,gone},SC)}
// some buildings are in the model twice, surveyed and as a detailed model: keep the detailed one
{const Q=3,occ=new Map();for(const b of ALL)if(b.s&&!b.off){const R0=raster(b.b[0],b.b[1],2,400);for(let j=0;j<R0.h;j++)for(let i=0;i<R0.w;i++)if(R0.G[j*R0.w+i]>1){const x=Math.floor((b.x*K+R0.ox+(i+.5)*R0.cell)/Q),y=Math.floor((b.y*K+R0.oy+(j+.5)*R0.cell)/Q);occ.set(x*1e8+y,Math.max(occ.get(x*1e8+y)||0,R0.G[j*R0.w+i]))}}
 let twice=0;const big=[];for(const b of ALL){if(b.s||b.off)continue;const[V,I]=b.c,cx=b.x*K,cy=b.y*K;let a=0,t0=0;for(let t=0;t<I.length;t+=3){const p=I[t]*3,q=I[t+1]*3,r=I[t+2]*3,A=Math.abs((V[q]-V[p])*(V[r+1]-V[p+1])-(V[r]-V[p])*(V[q+1]-V[p+1]))/2;if(A<.2)continue;t0+=A;const x=Math.floor((cx+(V[p]+V[q]+V[r])/3)/Q),y=Math.floor((cy+(V[p+1]+V[q+1]+V[r+1])/3)/Q);if(occ.has(x*1e8+y))a+=A}
  if(t0&&a/t0>.6){b.off=1;twice++;if(b.h>60)big.push(Math.round(b.h))}}console.log("in the model twice",twice,"tall ones",big.length)}
// ---- buildings outside Toronto: the City of Mississauga's own models, and those raised from laser heights (3b-raise.mjs)
const TOR=new Set(ALL.filter(b=>!b.off).map(b=>Math.floor((b.x+R)/(2*R)*8192)+"-"+Math.floor((R-b.y)/(2*R)*8192)));let share=[1,1,1,1];
// towers the models lack or show far too low (status/4-towers.mjs, then around/6-raise.mjs with BY=byt OUT=b1t): they replace what is drawn there
const NT=new Set(),kk=(x,y,h)=>x.toFixed(2)+","+y.toFixed(2)+","+ +h.toFixed(1),TW=[];
if(AROUND&&fs.existsSync(AROUND+"/b1t")&&!process.env.NOTOWERS){for(const f of fs.readdirSync(AROUND+"/b1t"))TW.push(...v8.deserialize(fs.readFileSync(AROUND+"/b1t/"+f)));
 // one that came out no higher than what is drawn now is left alone
 const OF=JSON.parse(fs.readFileSync(AROUND+"/towers-off.json")).map(o=>({...o,m:M(...o.c)}));for(const b of TW){const d=o=>Math.hypot(o.m[0]-b.x,o.m[1]-b.y);b.to=OF.reduce((p,o)=>d(o)<d(p)?o:p)}for(const o of OF){const l=TW.filter(b=>b.to===o);if(Math.max(0,...l.map(b=>b.h))<Math.max(15,o.drawn*1.2)){for(const b of l)b.no=1;continue}for(const q of o.off)NT.add(kk(...q))}
 for(const b of ALL)if(NT.has(kk(b.x,b.y,b.h)))b.off=1}
// records a source holds twice (around/10-nested.mjs)
if(AROUND)for(const f of fs.readdirSync(AROUND).filter(f=>/^nested-\d+\.json$/.test(f)))for(const q of JSON.parse(fs.readFileSync(AROUND+"/"+f)))NT.add(kk(...q));
if(AROUND){const ok=tiles(AROUND).all,c=40/K,G=new Map();for(const b of ALL)if(!b.off)put(G,Math.floor(b.x/c)+","+Math.floor(b.y/c),b);let over=0,m=0,r=0;const s=[0,0,0,0];
 // the floor plan of a building as 2 m cells. Two sources hold the same building if their floor plans overlap by 40% of the smaller one, two records of one source only if they nearly coincide: a tower and its podium can be separate records. Bounding boxes will not do:
 // a tower beside an L-shaped or turned neighbour lies in that neighbour's box, and until January 2027 such buildings were thrown away
 const plan=b=>{if(b.pl)return b.pl;const S=new Set(),[V,I]=b.c,q=2,cx=b.x*K,cy=b.y*K;for(let t=0;t<I.length;t+=3){const i=I[t]*3,j=I[t+1]*3,k=I[t+2]*3,ax=(cx+V[i])/q,ay=(cy+V[i+1])/q,bx=(cx+V[j])/q,by=(cy+V[j+1])/q,ex=(cx+V[k])/q,ey=(cy+V[k+1])/q,D=(bx-ax)*(ey-ay)-(ex-ax)*(by-ay);if(Math.abs(D)<1e-3)continue;for(let y=Math.ceil(Math.min(ay,by,ey)-.5);y<=Math.max(ay,by,ey)-.5;y++)for(let x=Math.ceil(Math.min(ax,bx,ex)-.5);x<=Math.max(ax,bx,ex)-.5;x++){const p=x+.5,w=y+.5,u=((bx-p)*(ey-w)-(ex-p)*(by-w))/D,v=((ex-p)*(ay-w)-(ax-p)*(ey-w))/D;if(u>=-1e-6&&v>=-1e-6&&u+v<=1+1e-6)S.add(x*1e8+y)}}return b.pl=S},
  same=(a,b)=>{const p=plan(a),q=plan(b),[l,g]=p.size<q.size?[p,q]:[q,p];let n=0;for(const c of l)if(g.has(c))n++;return a.from===b.from?n>g.size*.6:n>l.size*.4};
 for(const d of["b1m","b1x"])for(const f of fs.readdirSync(AROUND+"/"+d))for(const b of v8.deserialize(fs.readFileSync(AROUND+"/"+d+"/"+f))){const k=Math.floor((b.x+R)/(2*R)*8192)+"-"+Math.floor((R-b.y)/(2*R)*8192);if(b.yr)s[b.yr<=1960?0:b.yr<=1990?1:b.yr<=2005?2:3]++;if(!ok.has(k)||NT.has(kk(b.x,b.y,b.h)))continue;
  b.from=d==='b1m'?d:b.src;let hit=false;for(let i=-1;i<2&&!hit;i++)for(let j=-1;j<2&&!hit;j++)for(const o of G.get((Math.floor(b.x/c)+i)+","+(Math.floor(b.y/c)+j))||[])if((b.x>o.bb[0]&&b.x<o.bb[2]&&b.y>o.bb[1]&&b.y<o.bb[3]||o.x>b.bb[0]&&o.x<b.bb[2]&&o.y>b.bb[1]&&o.y<b.bb[3])&&same(b,o)){hit=true;break}if(hit){over++;continue}
  b.o=1;if(SM.get(SK(b))?.st==="building")b.status=1;else if(b.est)b.status=3;b.old=/^(kitchener|guelph|stratford|niagara|stcatharines)$/.test(region(k))||k<"2281"&&+k.slice(5)>2995;d==="b1m"?m++:r++;put(G,Math.floor(b.x/c)+","+Math.floor(b.y/c),b);ALL.push(b)}
 let tw=0;for(const b of TW){if(b.no||b.h<3||ALL.some(o=>o.t&&Math.abs(o.x-b.x)<300&&Math.abs(o.y-b.y)<300&&same(o,b)))continue;b.t=b.o=1;b.from="t";b.status=b.est?3:5;ALL.push(b);tw++}if(tw)console.log("towers added",tw,"estimated",ALL.filter(b=>b.status===3).length,"left out",NT.size);
 for(const b of ALL)b.pl=null;const t=s.reduce((a,b)=>a+b,0)||1;share=s.map(v=>v/t*4);console.log("outside Toronto: Mississauga",m,"raised from laser heights",r,"already there",over,"periods in Mississauga",share.map(v=>v.toFixed(2)).join())}
// ---- when a building went up, as far as records allow: 0 to 1960, 1 1961 to 1990, 2 1991 to 2005, 3 since.
// Heritage Register sites are old. For the rest, the census says how many homes of each neighbourhood date from each period; buildings draw from those shares.
// Industrial land comes from OpenStreetMap. This only steers wall and roof materials; the site never states a building's age.
const page=fs.readFileSync("../../index.html","utf8"),str=k=>new RegExp("const "+k+'=(["`])([^]*?)\\1').exec(page)[2],rings=t=>{let x=0,y=0;return t.split(" ").map(p=>{const[q,w]=p.split(",");x+=+q;y+=+w;return M(-79.4+x/1e4,43.7+y/1e4)})};
const nm=s=>s.toLowerCase().replace(/[^a-z]/g,""),PF=Object.fromEntries(Object.entries(JSON.parse(fs.readFileSync("../profiles.json"))).map(([k,v])=>[nm(k),v])),inR=(x,y,g)=>{let r=false;for(let i=0,j=g.length-1;i<g.length;j=i++)if((g[i][1]>y)!==(g[j][1]>y)&&x<(g[j][0]-g[i][0])*(y-g[i][1])/(g[j][1]-g[i][1])+g[i][0])r=!r;return r};
const area=(n,g)=>({n,g,b:[Math.min(...g.map(p=>p[0])),Math.min(...g.map(p=>p[1])),Math.max(...g.map(p=>p[0])),Math.max(...g.map(p=>p[1]))]}),HOOD=str("HOODS").split(";").map(r=>{const a=r.split("|"),o=area(a[0],rings(a[6])),t=PF[nm(a[0])]?.built;if(!t)console.log("no ages for",a[0]);o.s=t?[t[0],t[1]+t[2],t[3]+t[4],t[5]+t[6]+t[7]]:[1,1,1,1];return o}),MUNI=str("MUNB").split(";").map(r=>{const[n,t]=r.split("|");return area(n,rings(t))});
for(const b of ALL)if(b.t&&inA(MUNI,b.x,b.y))b.o=0;
function inA(L,x,y){return L.find(o=>x>o.b[0]&&x<o.b[2]&&y>o.b[1]&&y<o.b[3]&&inR(x,y,o.g))}
const HER=new Map();for(const[x,y]of JSON.parse(fs.readFileSync("heritage.json")).map(p=>M(...p))){const k=Math.floor(x/60)+","+Math.floor(y/60);(HER.get(k)||HER.set(k,[]).get(k)).push([x,y])}
const heritage=b=>{const k=Math.floor(b.x/60),l=Math.floor(b.y/60);if(b.h>70)return false;for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)for(const p of HER.get((k+i)+","+(l+j))||[])if(p[0]>b.bb[0]-2&&p[0]<b.bb[2]+2&&p[1]>b.bb[1]-2&&p[1]<b.bb[3]+2)return true;return false};
const IND=new Set(),Z=16384*64;for(const D of ["mvt",...(AROUND?[AROUND+"/mvt"]:[])])for(const f of fs.readdirSync(D)){const[x,y]=f.slice(0,-4).split("-").map(Number);for(const q of tile(fs.readFileSync(D+"/"+f),["landuse"]).landuse||[])if(q.p.class==="industrial")for(let j=0;j<64;j++){const Y=(j+.5)*64,X=[];for(const r of q.r)for(let i=0,k=r.length-2;i<r.length;k=i,i+=2)if((r[i+1]>Y)!==(r[k+1]>Y))X.push(r[i]+(Y-r[i+1])/(r[k+1]-r[i+1])*(r[k]-r[i]));X.sort((a,b)=>a-b);for(let k=0;k+1<X.length;k+=2)for(let i=Math.max(0,Math.ceil(X[k]/64-.5));i<64&&(i+.5)*64<X[k+1];i++)IND.add((y*64+j)*Z+x*64+i)}}
const roll=b=>{let h=Math.imul(Math.round(b.x)^Math.imul(Math.round(b.y),2654435761),2246822519);h^=h>>>13;h=Math.imul(h,3266489917);return((h^h>>>16)>>>0)/4294967296},E_={};let lost=0;
function era(b){if(b.o&&b.yr)return b.yr<=1960?0:b.yr<=1990?1:b.yr<=2005?2:3; // Mississauga gives the year
 if(b.o){const s=[...(b.old?[1,1,1,1]:share)];if(b.h>=45){s[0]*=.04;if(b.h>120){s[1]*=.35;s[2]*=.5}}let r=roll(b)*(s[0]+s[1]+s[2]+s[3]);for(let i=0;i<3;i++)if((r-=s[i])<0)return i;return 3}
 if(heritage(b))return 0;const m=inA(MUNI,b.x,b.y)?.n||"",s=[...(inA(HOOD,b.x,b.y)?.s||[1,1,1,1])],old=/^(TORONTO|YORK|EAST YORK|OLD TORONTO)$/i.test(m);
 if(b.k===0&&old){s[0]*=6;s[1]*=.6}           // the pre-war streets: their newer homes are mostly in towers
 if(b.h>=45){s[0]*=.04;if(b.h>120){s[1]*=.35;s[2]*=.5}}  // few towers are older than 1960, and few of the tallest predate the 1990s
 let r=roll(b)*(s[0]+s[1]+s[2]+s[3]);for(let i=0;i<3;i++)if((r-=s[i])<0)return i;return 3}
{for(const b of ALL){if(b.off)continue;const key=[b.x,b.y,b.h].map(v=>Math.round(v)).join();if(once.has(key)){dup++;continue}once.add(key);n++;const X=(b.x+R)/(2*R),Y=(R-b.y)/(2*R),cx=Math.floor(X*32768),cy=Math.floor(Y*32768);
 b.X=X;b.Y=Y;b.k=b.h>=45?3:b.w<420&&b.h<14?0:b.h<14?1:2;if(b.k===1&&b.w>500&&IND.has(Math.floor(b.Y*Z)*Z+Math.floor(b.X*Z)))b.k=13;b.e=era(b);if(STY){const q=STY.get(b.x.toFixed(2)+","+b.y.toFixed(2)+","+ +b.h.toFixed(1));if(q)[b.st,b.ev,b.yy,b.us]=q;else{b.st=55;b.ev=b.yy=b.us=0;lost++}if((b.ev>>3&3)===3)b.b=b.c}
 b.cell=(cy&3)*4+(cx&3);put(C,cx+"-"+cy,b);const p=(cx>>2)+"-"+(cy>>2);put(B,p,b);if(b.a)put(A,p,b)}}
for(const b of ALL)if(b.status===1)b.st=170;
if(process.env.LIST){const O=[];for(const b of ALL){if(b.off||b.X===undefined)continue;const[V,I]=b.c;let up=0,hi=0,mid=0;for(let t=0;t<I.length;t+=3){const p=I[t]*3,q=I[t+1]*3,r=I[t+2]*3,A=Math.abs((V[q]-V[p])*(V[r+1]-V[p+1])-(V[r]-V[p])*(V[q+1]-V[p+1]))/2,z=(V[p+2]+V[q+2]+V[r+2])/3;if(A<.05)continue;up+=A;if(z>b.h*.55)hi+=A;if(z>b.h*.3)mid+=A}
 O.push([+b.x.toFixed(2),+b.y.toFixed(2),+b.h.toFixed(1),Math.round(b.w),b.bb,b.k,b.e,b.o?1:0,b.s?1:0,b.yr||0,b.use||"",b.ad||"",!b.o&&heritage(b)?1:0,Math.round(up),Math.round(hi),Math.round(mid),b.src||"",inA(MUNI,b.x,b.y)?.n||"",b.status||0,I.length/3])}fs.writeFileSync(process.env.LIST,v8.serialize(O));console.log("list",O.length);process.exit()}
console.log("without a style",lost);
class W{constructor(){this.a=[]}u(v){while(v>127){this.a.push(v&127|128);v=Math.floor(v/128)}this.a.push(v)}s(v){this.u(v<0?-v*2-1:v*2)}}
const q=v=>Math.round(v*10);
// streams of like numbers compress far better than mixed records
function enc(L,key,z,tx,ty){const n2=2**z,s=Array.from({length:6},()=>new W);const size=2*R/n2*K*10;let px=0,py=0;L=[...L].sort((a,b)=>(a.cell-b.cell)||(Math.floor(a.Y*n2*64)-Math.floor(b.Y*n2*64))||(a.X-b.X));
 for(const b of L){const[V,I]=b[key],x=Math.round((b.X*n2-tx)*size),y=Math.round((b.Y*n2-ty)*size);s[0].u(b.cell);s[0].u(b.st);s[0].u(q(b.h));s[0].u(V.length/3);s[0].u(I.length/3);s[0].u(b.ev);s[0].u(b.yy);s[0].u(b.us+16*(b.status||0));s[1].s(x-px);s[1].s(y-py);px=x;py=y;let a=0,c=0,d=0;
  for(let i=0;i<V.length;i+=3){const x=q(V[i]),y=q(V[i+1]),z=q(V[i+2]);s[2].s(x-a);s[3].s(y-c);s[4].s(z-d);a=x;c=y;d=z}let p=0;for(const i of I){s[5].s(i-p);p=i}}
 const h=new W;h.u(L.length);s.forEach(x=>h.u(x.a.length));return Buffer.concat([h,...s].map(x=>Buffer.from(x.a)))}
for(const d of["13","15"]){fs.rmSync(OUT+"/"+d,{recursive:true,force:true})}for(const d of["13","15"])fs.mkdirSync(OUT+"/"+d,{recursive:true});const T={};
const save=(f,b,k)=>{const g=zlib.gzipSync(b,{level:9});fs.writeFileSync(OUT+"/"+f,g);const t=T[k]=T[k]||{files:0,bytes:0,max:0};t.files++;t.bytes+=g.length;t.max=Math.max(t.max,g.length);return g.length};
const ix={b:[],c:[]};for(const[k,L]of B){const[x,y]=k.split("-").map(Number);ix.b.push([x,y,Math.max(...L.map(b=>Math.round(b.h)))]);save("13/"+k+".bin",enc(L,"b",13,x,y),"b")}
for(const[k,L]of C){const[x,y]=k.split("-").map(Number);ix.c.push([x,y]);save("15/"+k+".bin",enc(L,"c",15,x,y),"c")}
// tall and large buildings: Toronto's in one file that is always in memory, every other region's in a file of its own
const old=fs.existsSync(OUT+"/index.json")?JSON.parse(fs.readFileSync(OUT+"/index.json")):{},RG={};for(const[k,L]of A){const n=!AROUND||TOR.has(k)?"":region(k);(RG[n]??=[]).push([k,L])}
if(AROUND)fs.mkdirSync(OUT+"/r",{recursive:true});for(const n in RG){const parts=RG[n].map(([k,L])=>{const[x,y]=k.split("-").map(Number);return[x,y,enc(L,"a",13,x,y)]}),h=new W;h.u(parts.length);parts.forEach(p=>{h.u(p[0]);h.u(p[1]);h.u(p[2].length)});save(n?"r/"+n+"-a.bin":"a.bin",Buffer.concat([Buffer.from(h.a),...parts.map(p=>p[2])]),n?"r":"a")}
if(AROUND){const rg={};for(const[k]of B)if(!TOR.has(k)){const[x,y]=k.split("-").map(Number),q=rg[region(k)]??={n:region(k),b:[x,y,x,y]};q.b=[Math.min(q.b[0],x),Math.min(q.b[1],y),Math.max(q.b[2],x),Math.max(q.b[3],y)]}ix.r=Object.values(rg)}
if(old.g)ix.g=old.g;
fs.writeFileSync(OUT+"/index.json",JSON.stringify(ix));console.log("duplicates",dup);console.log(n,"buildings",JSON.stringify(T),"in A",[...A.values()].reduce((a,l)=>a+l.length,0));
