// Walking distances on the City of Toronto pedestrian network.
// Shared by the Area Explorer in index.html and tools/build.mjs (page generator), so both give the same numbers.
export const X0=-79.66,Y0=43.56,KX=Math.cos(43.7*Math.PI/180)*111320/1e5,KY=111132/1e5; // metres per 1e-5 degree
export const SPEED=80; // metres a minute, 4.8 km/h
export const lonlat=(x,y)=>[X0+x/1e5,Y0+y/1e5];
export const grid=(lon,lat)=>[(lon-X0)*1e5,(lat-Y0)*1e5];
export const metres=(a,b)=>Math.hypot((a[0]-b[0])*KX,(a[1]-b[1])*KY);

export function parse(buf){ // buf: unzipped data/streets.bin
 const [n,m,p]=new Uint32Array(buf,0,4);let o=16;const u16=k=>{const a=new Uint16Array(buf,o,k);o+=k*2;return a};
 const x=u16(n),y=u16(n),da=u16(m),dm=u16(m),px=u16(p),py=u16(p);o+=-o&3;
 const db=new Uint32Array(buf,o,m);o+=m*4;const pc=new Uint8Array(buf,o,m);
 const a=new Uint32Array(m),b=new Uint32Array(m),len=new Float32Array(m),ps=new Uint32Array(m+1),head=new Uint32Array(n+1);
 for(let i=0,s=0;i<m;i++){s+=da[i];a[i]=s;b[i]=s+db[i];len[i]=dm[i]/10;ps[i+1]=ps[i]+pc[i];head[a[i]+1]++;head[b[i]+1]++}
 for(let i=0;i<n;i++)head[i+1]+=head[i];
 const adj=new Uint32Array(m*2),at=head.slice();for(let i=0;i<m;i++){adj[at[a[i]]++]=i;adj[at[b[i]]++]=i}
 return{n,m,x,y,a,b,len,px,py,ps,head,adj}}

// Coordinates of street e, in grid units, from its a end to its b end.
export function line(N,e){const r=[[N.x[N.a[e]],N.y[N.a[e]]]];for(let i=N.ps[e];i<N.ps[e+1];i++)r.push([N.px[i],N.py[i]]);r.push([N.x[N.b[e]],N.y[N.b[e]]]);return r}

// Nearest street to a point, as [street, position 0-255, metres away], or null past max metres.
export function snap(N,x,y,max=250){
 if(!N.cells){const c=N.cells=new Map();for(let e=0;e<N.m;e++){const l=line(N,e),s=new Set();for(let i=1;i<l.length;i++){const[p,q]=[l[i-1],l[i]],k=Math.ceil(Math.max(Math.abs(p[0]-q[0]),Math.abs(p[1]-q[1]))/200)||1;for(let j=0;j<=k;j++)s.add(((p[0]+(q[0]-p[0])*j/k)/300|0)*1000+((p[1]+(q[1]-p[1])*j/k)/300|0))}s.forEach(k=>{const v=c.get(k);v?v.push(e):c.set(k,[e])})}}
 let best=null,bd=max;const cx=x/300|0,cy=y/300|0;
 for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(const e of N.cells.get((cx+i)*1000+cy+j)||[]){
  const l=line(N,e);let run=0,hit=-1,tot=0;
  for(let k=1;k<l.length;k++){const ax=l[k-1][0]*KX,ay=l[k-1][1]*KY,vx=l[k][0]*KX-ax,vy=l[k][1]*KY-ay,L=Math.hypot(vx,vy),t=L?Math.max(0,Math.min(1,((x*KX-ax)*vx+(y*KY-ay)*vy)/(L*L))):0,d=Math.hypot(x*KX-ax-vx*t,y*KY-ay-vy*t);
   if(d<bd){bd=d;hit=tot+L*t}tot+=L}
  if(hit>=0)best=[e,Math.round(hit/(tot||1)*255),bd]}
 return best}

// Shortest walk from any of the starts to every corner within max metres. starts: [[corner, metres already walked]]
export function reach(N,starts,max){
 const d=new Float64Array(N.n).fill(Infinity),h=[];
 const push=(k,v)=>{let i=h.length;h.push([k,v]);while(i){const p=(i-1)>>1;if(h[p][0]<=h[i][0])break;[h[p],h[i]]=[h[i],h[p]];i=p}};
 const pop=()=>{const t=h[0],l=h.pop();if(h.length){h[0]=l;let i=0;for(;;){let c=2*i+1;if(c>=h.length)break;if(c+1<h.length&&h[c+1][0]<h[c][0])c++;if(h[i][0]<=h[c][0])break;[h[i],h[c]]=[h[c],h[i]];i=c}}return t};
 for(const[v,k]of starts)if(k<=max&&k<d[v]){d[v]=k;push(k,v)}
 while(h.length){const[k,v]=pop();if(k>d[v])continue;for(let i=N.head[v];i<N.head[v+1];i++){const e=N.adj[i],w=N.a[e]===v?N.b[e]:N.a[e],q=k+N.len[e];if(q<=max&&q<d[w]){d[w]=q;push(q,w)}}}
 return d}
// The two ends of a snapped point's street, as starts for reach().
export const ends=(N,s)=>[[N.a[s[0]],s[2]+N.len[s[0]]*s[1]/255],[N.b[s[0]],s[2]+N.len[s[0]]*(1-s[1]/255)]];
// Metres to a snapped place. origin (optional) is a list of snapped starts, for places on the same street.
export function to(N,d,s,origin){let r=Math.min(...ends(N,s).map(([v,k])=>d[v]+k));for(const o of origin||[])if(o[0]===s[0])r=Math.min(r,o[2]+s[2]+N.len[s[0]]*Math.abs(o[1]-s[1])/255);return r}
// Metres to a park: any corner beside it.
export const toPark=(d,ids)=>{let r=Infinity;for(const i of ids)if(d[i]<r)r=d[i];return r};

// Streets reached, cut where each time limit falls. Returns one list of lines per limit.
export function streets(N,d,limits,origin){
 const out=limits.map(()=>[]),max=limits[limits.length-1];
 const cut=(l,L,f,t)=>{const r=[];let run=0;for(let i=1;i<l.length;i++){const s=metres(l[i-1],l[i])||1e-6,k=L/1,p=u=>[l[i-1][0]+(l[i][0]-l[i-1][0])*u,l[i-1][1]+(l[i][1]-l[i-1][1])*u],a=(f-run)/s,b=(t-run)/s;if(b>0&&a<1){if(!r.length)r.push(p(Math.max(0,a)));r.push(p(Math.min(1,b)))}run+=s}return r};
 const band=(l,T,L,from,start)=>{let lo=0;limits.forEach((m,i)=>{const hi=Math.min(T,(m-start)*T/L);if(hi>lo+.5){const c=cut(l,L,lo,hi);if(c.length>1)out[i].push(c);lo=hi}})};
 for(let e=0;e<N.m;e++){const A=d[N.a[e]],B=d[N.b[e]];if(A===Infinity&&B===Infinity)continue;const L=N.len[e]||.1,l=line(N,e);let T=0;for(let i=1;i<l.length;i++)T+=metres(l[i-1],l[i]);
  // the walk from each end meets at distance m from a
  const m=A===Infinity?0:B===Infinity?L:Math.max(0,Math.min(L,(L+B-A)/2)),k=T/L;
  if(m>0){const h=cut(l,L,0,m*k);if(h.length>1)band(h,m*k,m,0,A)}
  if(m<L){const h=cut(l,L,m*k,T).reverse();if(h.length>1)band(h,T-m*k,L-m,0,B)}}
 if(origin)for(const o of origin){const l=line(N,o[0]);let T=0;for(let i=1;i<l.length;i++)T+=metres(l[i-1],l[i]);const s=T*o[1]/255;const lo=Math.max(0,s-limits[0]),hi=Math.min(T,s+limits[0]);const c=cut(l,T,lo,hi);if(c.length>1)out[0].push(c)}
 return out}
export const slug=s=>s.toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
export const mins=m=>Math.max(1,Math.ceil(m/SPEED));
// The shortest walk itself, as grid points from the start to a snapped place, or to corner v when s is a number.
// It follows the distances from reach() back downhill, so it needs no second search.
export function route(N,d,s,origin){
 const part=(e,f,t)=>{const l=line(N,e),L=[0];for(let i=1;i<l.length;i++)L.push(L[i-1]+metres(l[i-1],l[i]));const T=L[L.length-1]||1e-6,at=u=>{const g=u*T;let i=1;while(i<l.length-1&&L[i]<g)i++;const k=(g-L[i-1])/((L[i]-L[i-1])||1e-6);return[l[i-1][0]+(l[i][0]-l[i-1][0])*k,l[i-1][1]+(l[i][1]-l[i-1][1])*k]},a=Math.min(f,t),b=Math.max(f,t),r=[at(a),...l.filter((_,i)=>L[i]>a*T+.01&&L[i]<b*T-.01),at(b)];return f<=t?r:r.reverse()};
 let v,out=[];
 if(typeof s==="number")v=s;else{for(const o of origin||[])if(o[0]===s[0]&&o[2]+s[2]+N.len[s[0]]*Math.abs(o[1]-s[1])/255<=Math.min(...ends(N,s).map(([w,k])=>d[w]+k)))return part(s[0],o[1]/255,s[1]/255);
  const E=ends(N,s),i=d[E[0][0]]+E[0][1]<=d[E[1][0]]+E[1][1]?0:1;v=E[i][0];out=part(s[0],i,s[1]/255)}
 if(!(d[v]<Infinity))return null;
 for(let n=0;n<4000;n++){let b=-1,w=-1;for(let i=N.head[v];i<N.head[v+1];i++){const e=N.adj[i],q=N.a[e]===v?N.b[e]:N.a[e];if(q!==v&&Math.abs(d[q]+N.len[e]-d[v])<.02&&d[q]<d[v]){b=e;w=q;break}}
  if(b<0)break;out=[...part(b,N.a[b]===w?0:1,N.a[b]===w?1:0),...out];v=w}
 for(const o of origin||[]){const E=ends(N,o),i=E.findIndex(([w,k])=>w===v&&Math.abs(k-d[v])<.02);if(i>=0){out=[...part(o[0],o[1]/255,i),...out];break}}
 return out.length?out:[[N.x[v],N.y[v]]]}
