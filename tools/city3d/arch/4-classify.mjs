// which façade style each building gets, and on what evidence. node 4-classify.mjs <folder with list.v8 and facts.v8> <repo>
// Order: a photograph of the building, then its recorded material and colour, then what records show for buildings of the same
// use, size and period (the shares below are counts from those records). The last is a likely look, not a claim: the evidence
// byte says so and the building card repeats it.
import fs from "fs";import v8 from "v8";import {pathToFileURL} from "url";const D=process.argv[2]+"/",REPO=process.argv[3]+"/",{STYLES}=await import(pathToFileURL(REPO+"assets/city-styles.js"));
const L=v8.deserialize(fs.readFileSync(D+"list.v8")),F=v8.deserialize(fs.readFileSync(D+"facts.v8")),R=20037508.342789244,K=Math.cos(43.7*Math.PI/180),M=(g,t)=>[g/180*R,Math.log(Math.tan(Math.PI/4+t*Math.PI/360))*6378137];
const hash=(a,b,c=0)=>{let h=Math.imul(Math.round(a)^Math.imul(Math.round(b)+c*7919,2654435761),2246822519);h^=h>>>13;h=Math.imul(h,3266489917);return((h^h>>>16)>>>0)/4294967296};
const pick=(w,r)=>{const e=Object.entries(w);let t=r*e.reduce((a,x)=>a+x[1],0);for(const[k,v]of e)if((t-=v)<0)return+k;return+e[e.length-1][0]};
const rgb=s=>[0,2,4].map(i=>parseInt(s.slice(i,i+2),16)),mid=k=>{const a=rgb(STYLES[k].a),b=rgb(STYLES[k].b);return a.map((v,i)=>(v+b[i])/2)};
const lab=c=>{const[r,g,b]=c.map(v=>(v/255)**2.2),x=Math.cbrt((.4124*r+.3576*g+.1805*b)/.95),y=Math.cbrt(.2126*r+.7152*g+.0722*b),z=Math.cbrt((.0193*r+.1192*g+.9505*b)/1.09);return[116*y-16,500*(x-y),200*(y-z)]};
const near=(c,L)=>{const a=lab(c);let b=L[0],d=1e9;for(const k of L){const q=lab(mid(k)),e=.35*(a[0]-q[0])**2+(a[1]-q[1])**2+(a[2]-q[2])**2;if(e<d){d=e;b=k}}return b};
// styles a recorded material can mean, for each kind of building
const MAT={
 house:{brick:[0,1,5,6,7,10,11,12,15],stone:[4,13],stucco:[2,14],siding:[3,8],concrete:[14,16],glass:[16],metal:[16]},row:{brick:[18,20,21,22,24],stone:[23],stucco:[19],siding:[19],glass:[24],concrete:[24],metal:[24]},
 shop:{brick:[32,33,36],stone:[35],stucco:[34,37],siding:[34],glass:[45,48],concrete:[55,38],metal:[39]},plant:{brick:[42],metal:[40,41],concrete:[43],stucco:[40],glass:[45],stone:[43],siding:[40]},lowoffice:{brick:[54,36],glass:[45,48],stone:[49],concrete:[44],stucco:[55],metal:[45],siding:[55]},
 school:{brick:[46,47],glass:[48],stone:[49],concrete:[55],stucco:[55],metal:[48],siding:[55]},church:{brick:[50,52,56],stone:[51],stucco:[52],concrete:[52],glass:[52],metal:[52],siding:[52]},
 homes:{brick:[64,65,66,67,68,69,70],glass:[72,71],stone:[73],concrete:[69,71],stucco:[73],metal:[71],siding:[71]},office:{brick:[85,86],glass:[75,76,77],stone:[83],concrete:[74,79],metal:[77,75],stucco:[79],siding:[79]},inst:{brick:[80],glass:[82],stone:[83],concrete:[81],metal:[82],stucco:[81],siding:[81]},
 tower:{brick:[96,97,98,99,101,102,103,106,115],glass:[108,109,110,111,112,113,118],stone:[104,105,116],concrete:[100,105,99],metal:[111,112,118],stucco:[105],siding:[111]},work:{glass:[135,136,137,140,141,142,143],stone:[138,139],concrete:[133,134],metal:[132,128],brick:[138,145],stucco:[134],siding:[134]}};
// likely looks by period: 0 to 1960, 1 to 1980, 2 to 1991, 3 to 2004, 4 since
const W={
 house:[{0:52,1:15,2:15,3:9,4:4,5:5},{5:34,6:28,7:22,8:10,9:6},{5:30,6:26,7:24,8:14,9:6},{10:36,11:32,12:22,13:5,14:5},{10:20,11:20,12:16,13:16,14:14,15:9,16:5}],row:[{18:62,19:38},{20:55,21:45},{20:50,21:40,22:10},{22:55,23:35,20:10},{22:34,23:36,24:30}],
 shop:[{32:46,33:26,34:18,35:10},{36:75,55:25},{36:70,37:15,55:15},{37:60,36:40},{37:70,45:10,36:20}],big:[{38:1},{38:70,39:30},{38:70,39:30},{38:60,39:40},{38:50,39:50}],plant:[{42:80,43:20},{42:50,43:15,40:25,41:10},{40:35,41:20,43:20,42:25},{40:36,41:20,43:34,42:10},{40:36,41:22,43:42}],
 lowoffice:[{32:40,33:35,49:25},{44:45,54:40,55:15},{44:40,45:30,54:30},{45:35,44:25,55:40},{45:35,48:35,55:30}],school:[{46:62,47:28,49:10},{47:50,46:40,55:10},{46:50,47:40,55:10},{46:40,47:30,48:30},{48:60,46:25,47:15}],church:[{50:50,51:35,56:15},{50:50,52:50},{50:45,52:55},{52:60,50:40},{52:70,50:30}],
 homes:[{64:48,65:46,69:6},{67:33,68:27,66:24,69:16},{67:36,68:34,66:20,69:10},{70:50,73:34,71:10,68:6},{70:38,71:26,72:16,73:20}],office:[{85:46,86:38,83:16},{74:50,79:34,75:16},{75:36,76:22,79:28,74:14},{79:26,76:28,75:26,77:20},{77:62,75:20,79:18}],inst:[{80:62,83:30,81:8},{81:46,80:54},{80:55,81:45},{80:46,82:54},{82:78,80:22}],
 tower:[{99:30,96:40,97:30},{96:20,98:19,97:16,99:20,100:18,101:7},{102:42,103:24,101:18,100:16},{104:40,105:32,106:20,108:8},{109:19,110:14,111:14,108:12,112:10,114:9,113:6,116:7,118:5,115:4}],work:[{139:80,133:20},{133:42,134:30,135:28},{136:28,137:18,138:18,135:18,134:18},{136:28,142:26,137:26,134:20},{140:38,141:34,143:16,142:12}],hotel:[{139:1},{144:60,149:25,145:15},{144:60,145:20,136:20},{144:50,141:50},{109:40,141:40,112:20}],insttower:[{146:1},{146:1},{146:80,147:20},{147:60,146:40},{147:1}]};
const eraOf=y=>y<=1960?0:y<=1980?1:y<=1991?2:y<=2004?3:4;
// towers with a known year tell the likely period of the ones around them
const TK=[];L.forEach((b,i)=>{if(b[2]>=40&&F[i]?.y)TK.push([b[0],b[1],eraOf(F[i].y)])});const TG=new Map();for(const t of TK){const k=Math.floor(t[0]/2500)+","+Math.floor(t[1]/2500);(TG.get(k)||TG.set(k,[]).get(k)).push(t)}
const byTowers=(b,r)=>{const N=[],a=Math.floor(b[0]/2500),c=Math.floor(b[1]/2500);for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)for(const t of TG.get((a+i)+","+(c+j))||[]){const d=Math.hypot(t[0]-b[0],t[1]-b[1])*K;if(d<1600)N.push([d,t[2]])}if(N.length<3)return-1;N.sort((p,q)=>p[0]-q[0]);let n=N.slice(0,7);if(b[2]>110)n=n.filter(q=>q[1]>1);return n.length?n[Math.floor(r*n.length)][1]:4};
const LM=JSON.parse(fs.readFileSync(REPO+"tools/city3d/arch/landmarks.json")),lm=new Map();for(const m of LM){const[x,y]=M(m[0],m[1]);let b=-1;L.forEach((q,i)=>{if(x>q[4][0]&&x<q[4][2]&&y>q[4][1]&&y<q[4][3]&&(!m[2]||Math.abs(q[2]-m[2])<Math.max(2,m[2]*.07))&&(b<0||L[b][2]<q[2]))b=i});if(b<0)console.log("landmark not found",m[4]);else lm.set(b,m)}
// outside Toronto no census shares are at hand. Old styles are used there only near a building recorded as built by 1945, or in
// these town centres that were built up in the 1800s: [lng, lat, metres]
const OLD=[[-79.7600,43.6850,650],[-79.3100,43.8660,500],[-79.2600,43.8765,600],[-79.4390,43.8780,500],[-79.4660,43.9995,600],[-79.4610,44.0520,600],[-79.6670,43.4445,800],[-79.7960,43.3255,600],[-79.8690,43.2560,2600],[-80.2480,43.5450,1500],[-80.4900,43.4510,1300],[-80.9820,43.3700,1500],[-79.6900,44.3890,900],[-78.8650,43.8975,1000],[-78.9420,43.8800,700],[-79.2440,43.1590,1200],[-79.0630,43.1080,900],[-79.9230,43.6500,600],[-80.0400,43.6330,500],[-79.8830,43.5130,600],[-79.5870,43.5510,500],[-79.7120,43.5820,500],[-79.2460,43.9710,500],[-79.5620,44.1140,500]].map(([a,b,r])=>[...M(a,b),r]);
const OG=new Map();L.forEach((b,i)=>{const y=F[i]?.y;if(b[7]&&y&&y<=1945){const k=Math.floor(b[0]/900)+","+Math.floor(b[1]/900);(OG.get(k)||OG.set(k,[]).get(k)).push(b)}});
const old=b=>{if(OLD.some(o=>Math.hypot(b[0]-o[0],b[1]-o[1])*K<o[2]))return true;const p=Math.floor(b[0]/900),q=Math.floor(b[1]/900);for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)for(const o of OG.get((p+i)+","+(q+j))||[])if(Math.hypot(b[0]-o[0],b[1]-o[1])*K<350)return true;return false};
const US={osm:1,permit:2,registry:3,mississauga:4},YS={permit:1,registry:2,mississauga:3,osm:4,wikidata:5},st={},cs={},O=new Map();const add=(o,k)=>o[k]=(o[k]||0)+1;
const Z=z=>!z?0:/^(RD|RS|RM|R|RT)$/.test(z)?"home":/^RAC?$/.test(z)?"flat":/^(CR|CRE|CL)$/.test(z)?"shop":/^E/.test(z)?"plant":/^I/.test(z)?"inst":0;
// a permit is tied to an address, not a building: on very large sites, or when recent, it says little about what stands there now
for(const i in F){const o=F[i];if(o&&o.ys==="permit"&&(L[i][3]>15000||o.y>2023)){o.y=0;o.ys=0}if(o&&o.us==="permit"&&L[i][3]>15000)o.u=o.us=0}
L.forEach((b,i)=>{const o=F[i]||{},[x,y,h,w]=b,z=Z(o.z);let u=o.u||0,us=US[o.us]||0;const m=lm.get(i);
 // what is recorded on a much larger outline does not always fit the building: a 60 m "detached house" is not one
 if(u<4&&u&&h>16)u=us=0;if(u===6&&h>=20&&w<15000)u=b[7]&&h<30?6:5;
 const mall=u===6&&w>=15000&&h<45,tall=h>=45,mid_=h>=14&&!mall,house=b[5]===0,r=hash(x,y),r2=hash(x,y,3);
 // the period: recorded, or drawn from the shares of the area
 let e=o.y?eraOf(o.y):b[12]?0:tall?byTowers(b,r2):-1;if(e<0){e=[0,r2<.6?1:2,3,4][b[6]];if(b[7]&&!tall){const o=old(b);if(e===0&&!o)e=r2<.4?1:r2<.7?2:r2<.88?3:4;else if(o&&e&&r2<(u===6||u===11||mid_?.45:.35))e=0}}if(tall&&!o.y&&e===0&&h>60)e=1;
 let k;if(tall)k=u===5?"work":u===10?"hotel":u===8?"insttower":!u&&(z==="plant")?"work":"tower";
 else if(mid_)k=u===5||u===6?"office":u===10?"homes":u===8||u===9?(u===9?"church":"inst"):u===7?(h<22||w>4000?"plant":"office"):!u&&z==="plant"?(w>3500?"plant":"office"):!u&&z==="inst"?"inst":!u&&b[5]===13?"plant":"homes";
 else if(house)k=u===3?"row":u===6||u===5||u===11?"shop":u===8?"school":u===9?"church":u===7?"plant":!u&&z==="shop"&&w>90?"shop":!u&&z==="plant"&&w>150?"plant":!u&&o.z==="RT"?"row":"house";
 else k=u===7?"plant":u===5?"lowoffice":u===8?"school":u===9?"church":u===6||u===11?(w>2600?"big":"shop"):u===3?"row":u&&u<4?"house":u===4||u===10?"homes":b[5]===13||z==="plant"?"plant":z==="inst"?"school":z==="shop"?(w>2600?"big":"shop"):w>2600?"plant":z==="flat"?"homes":z==="home"&&h>6?"row":"lowoffice";
 if(u===12)k="park";let s,ms=0;
 if(m){s=m[3];ms=3}else if(k==="park")s=53;else{
  let mk=k==="hotel"?"tower":k==="insttower"?"work":k==="big"?"shop":k;let c=o.m&&(k==="big"?{glass:[48],metal:[39],concrete:[38],stone:[38],stucco:[38],siding:[39]}[o.m]||MAT.shop[o.m]:MAT[mk][o.m]);
  if(c){const era=Object.keys(W[k][e]).map(Number),q=c.filter(v=>era.includes(v));ms=1;if(o.c)s=near(o.c,q.length>1?q:c);else s=(q.length?q:c)[Math.floor(r*(q.length||c.length))]}
  else if(o.c&&(o.us==="osm"||o.cs==="osm")){const era=Object.keys(W[k][e]).map(Number);s=near(o.c,era);ms=2}
  else{ // neighbours in a subdivision often match: two houses in three follow their block
   const t=k==="house"||k==="row"?hash(x,y,7)<.62?hash(Math.floor(x/95),Math.floor(y/95),1):r:r;s=pick(W[k][e],t)}}
 const ys=o.y?YS[o.ys]||0:b[12]&&!b[7]?6:0,yr=o.y&&ys?Math.max(1,o.y-1800):0;add(st,k+"/"+e);add(cs,s);
 // evidence: use 1 map 2 permit 3 registry 4 Mississauga 5 zoning; façade 1 material 2 colour 3 photograph; year, as YS
 const known=us?u:z?u||{home:0,flat:4,shop:6,plant:7,inst:8}[z]:0;O.set(x.toFixed(2)+","+y.toFixed(2)+","+h,[s,(us||(known?5:0))+8*ms+32*ys,yr,known])});
fs.writeFileSync(D+"styles.v8",v8.serialize(O));console.log(O.size,"of",L.length,"landmarks",lm.size);console.log(JSON.stringify(st));console.log(Object.entries(cs).filter(([k])=>k>=96).map(([k,v])=>v+" "+STYLES[k].n).join("\n"));
