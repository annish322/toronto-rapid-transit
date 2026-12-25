// Travel times by published timetable, worked out in the browser. No page code here, so tools/ can test it.
// For 12 departures, five minutes apart, it finds the earliest arrival at every stop (at most four changes), then takes the middle value.
export const U=6,HORIZON=60; // time units a minute, and the longest trip in minutes
const KX=80480,KY=111132,WALK=80,BEND=1.25; // metres per degree, metres a minute, and how much longer streets are than a straight line
const gap=(a,b)=>Math.hypot((a[0]-b[0])*KX,(a[1]-b[1])*KY);

// future: projects from data/infra.json to add. See ASSUME for what is assumed about them.
export const ASSUME={"ontario-line":{kmh:32,every:1.5,line:null},scarborough:{kmh:36,line:"2"},"yonge-north":{kmh:32,line:"1"},"crosstown-west":{kmh:30,line:"5"}};
export function network(net,future=[]){
 const P=net.stops.map(s=>[s[0]/1e5-80,s[1]/1e5+43]),pats=net.pat.map(([r,ds,fs])=>{let v=0;const s=ds.map((d,i)=>v=i?v+d:d);return{r,m:net.routes[r][2],s,cum:fs.map(f=>{let t=0;return[0,...f[0].map(x=>t+=x)]}),raw:fs}});
 pats.forEach(p=>{p.trips=net.win.map((_,w)=>p.raw.flatMap((f,k)=>{let t=0;return f[w+1].map((d,i)=>[t=i?t+d:d,k])}).sort((a,b)=>a[0]-b[0]));delete p.raw});
 for(const j of future){const A=ASSUME[j.slug];if(!A||j.stops.length<2)continue;const pts=j.stops.map(s=>[s[1],s[2]]),leg=pts.map((q,i)=>i?Math.max(U,Math.round(gap(pts[i-1],q)*1.08/(A.kmh*1000/60)*U)):0);
  if(!A.line){const ids=pts.map(q=>P.push(q)-1);let t=0;const c=leg.map(x=>t+=x);
   for(const back of[0,1]){const s=back?[...ids].reverse():ids,cum=back?[...c].reverse().map(x=>t-x):c;pats.push({r:-1,m:"S",s,cum:[cum],trips:net.win.map((_,w)=>{const o=[],e=(w?3:A.every)*U;for(let x=-t;x<120*U;x+=e)o.push([Math.round(x),0]);return o})})}continue}
  // an extension: trains that end or start at the old terminal carry on to the new stops
  const ids=pts.slice(1).map(q=>P.push(q)-1),L=leg.slice(1),tot=L.reduce((a,b)=>a+b,0);
  for(const p of pats){if(p.r<0||net.routes[p.r][0]!==A.line)continue;const near=i=>gap(P[p.s[i]],pts[0])<350;
   if(near(p.s.length-1)){p.s=[...p.s,...ids];p.cum=p.cum.map(c=>{let t=c[c.length-1];return[...c,...L.map(x=>t+=x)]})}
   else if(near(0)){p.s=[...[...ids].reverse(),...p.s];let t=0;const pre=[0,...[...L].reverse().map(x=>t+=x)].slice(0,-1);p.cum=p.cum.map(c=>[...pre,...c.map(x=>x+tot)]);p.trips=p.trips.map(l=>l.map(([a,k])=>[a-tot,k]))}}}
 const n=P.length,G=new Map(),key=q=>Math.floor(q[0]*200)*1e5+Math.floor(q[1]*200);P.forEach((q,i)=>{const k=key(q);G.has(k)?G.get(k).push(i):G.set(k,[i])});
 const around=(q,max)=>{const o=[],a=Math.floor(q[0]*200),b=Math.floor(q[1]*200),R=Math.ceil(max/400);for(let i=-R;i<=R;i++)for(let j=-R;j<=R;j++)for(const s of G.get((a+i)*1e5+b+j)||[]){const d=gap(P[s],q)*BEND;if(d<=max)o.push([s,d])}return o};
 const foot=P.map(q=>around(q,500).map(([s,d])=>[s,Math.round((d/WALK+.5)*U)])),at=P.map(()=>[]);pats.forEach((p,k)=>p.s.forEach((s,i)=>at[s].push(k,i)));
 return{P,pats,foot,at,around,n}}

// Minutes from a point to every stop. o: {ll:[lon,lat], w: 0 8 am, 1 noon, 2 9 pm, modes:"SCBG"}. Unreachable within an hour is Infinity.
export function times(N,o){
 const{P,pats,foot,at,n}=N,seed=N.around(o.ll,1200),runs=[],use=pats.map(p=>o.modes.includes(p.m)),end=HORIZON*U;
 for(let k=0;k<12;k++){const t0=k*5*U,best=new Float64Array(n).fill(Infinity),lim=t0+end;let mark=new Set();
  for(const[s,d]of seed){best[s]=t0+Math.round((d/WALK+(d<250?1:0))*U);mark.add(s)}
  for(let round=0;round<5&&mark.size;round++){const Q=new Map(),prev=best.slice(),hit=new Set();
   for(const s of mark){const a=at[s];for(let i=0;i<a.length;i+=2)if(use[a[i]]&&!(Q.get(a[i])<=a[i+1]))Q.set(a[i],a[i+1])}
   for(const[pi,from]of Q){const p=pats[pi],T=p.trips[o.w];let cur=null;
    for(let i=from;i<p.s.length;i++){const s=p.s[i];if(cur){const t=cur[0]+p.cum[cur[1]][i];if(t<best[s]&&t<=lim){best[s]=t;hit.add(s)}}
     const r=prev[s];if(r<=lim&&(!cur||r<=cur[0]+p.cum[cur[1]][i])){let b=null,bt=cur?cur[0]+p.cum[cur[1]][i]:Infinity;for(const x of T){const d=x[0]+p.cum[x[1]][i];if(d>=r&&d<bt){bt=d;b=x}}if(b)cur=b}}}
   mark=new Set(hit);for(const s of hit){const b=best[s];for(const[z,d]of foot[s])if(b+d<best[z]&&b+d<=lim){best[z]=b+d;mark.add(z)}}}
  runs.push(best.map(x=>x-t0))}
 const out=new Float32Array(n);for(let s=0;s<n;s++){const v=runs.map(r=>r[s]).sort((a,b)=>a-b);out[s]=v[6]/U}
 return out}

// ---- from stops to streets. W is walk.js and S its parsed street network ----
// Metres at walking pace (80 = one minute) from ll to every corner, by transit and on foot, up to max minutes.
export function field(W,S,N,t,ll,max=HORIZON){
 N.snap??=new Map();const put=[],on=(k,q,r)=>{if(!N.snap.has(k))N.snap.set(k,W.snap(S,...W.grid(...q),r));return N.snap.get(k)};
 for(let i=0;i<N.n;i++)if(t[i]<max){const s=on(i,N.P[i],120);if(s)for(const[v,m]of W.ends(S,s))put.push([v,m+t[i]*WALK])}
 const o=W.snap(S,...W.grid(...ll),400);if(o)put.push(...W.ends(S,o));
 return W.reach(S,put,max*WALK)}
// Which neighbourhood each corner is in, and how many corners each has. H: rows of places.json HB
export function corners(W,S,H){const at=new Int16Array(S.n).fill(-1),n=new Array(H.length).fill(0),b=H.map(h=>{const x=h[2].map(p=>p[0]),y=h[2].map(p=>p[1]);return[Math.min(...x),Math.min(...y),Math.max(...x),Math.max(...y)]});
 const inR=(x,y,g)=>{let r=false;for(let i=0,j=g.length-1;i<g.length;j=i++)if((g[i][1]>y)!==(g[j][1]>y)&&x<(g[j][0]-g[i][0])*(y-g[i][1])/(g[j][1]-g[i][1])+g[i][0])r=!r;return r};
 for(let v=0;v<S.n;v++){const x=S.x[v],y=S.y[v];for(let h=0;h<H.length;h++)if(x>=b[h][0]&&x<=b[h][2]&&y>=b[h][1]&&y<=b[h][3]&&inR(x,y,H[h][2])){at[v]=h;n[h]++;break}}
 return{at,n}}
// Estimated residents within each limit (minutes): a neighbourhood's residents times the share of its corners reached.
export function people(d,C,pop,limits){return limits.map(m=>{const c=new Array(pop.length).fill(0);for(let v=0;v<d.length;v++)if(d[v]<=m*WALK&&C.at[v]>=0)c[C.at[v]]++;return c.reduce((s,k,h)=>s+(C.n[h]?pop[h]*k/C.n[h]:0),0)})}
