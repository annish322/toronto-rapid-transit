// reads the polygons straight from the geodatabase table and fills an even-odd raster
import fs from "fs";const IN=process.argv[2]||".",F=IN+"/lc/x/LandCover2018.gdb/a00000034.gdbtable",b=fs.readFileSync(F);const X0=293500,Y1=4826700+17536*1.75,R=1.75,W=24192,H=17536;
let p=Number(b.readBigUInt64LE(32));const hl=b.readInt32LE(p);const start=p+4+hl;let q=p+4;const ver=b.readInt32LE(q);q+=4;const flags=b.readUInt32LE(q);q+=4;const nf=b.readInt16LE(q);q+=2;const fields=[];let g={};
for(let i=0;i<nf;i++){let n=b[q++];const name=b.toString("utf16le",q,q+n*2);q+=n*2;n=b[q++];q+=n*2;const t=b[q++];const f={name,t};
 if(t===6){q+=2}else if(t===7){q++;f.nullable=b[q++]&1;const s=b.readInt16LE(q);q+=2+s;const mg=b[q++];f.x0=b.readDoubleLE(q);f.y0=b.readDoubleLE(q+8);f.sc=b.readDoubleLE(q+16);q+=24;if(mg&2){q+=16}if(mg&4){q+=16}q+=8;if(mg&2)q+=8;if(mg&4)q+=8;q+=32;q++;const ng=b.readInt32LE(q);q+=4+ng*8;g=f}
 else if(t===4){q+=4;const fl=b[q++];f.nullable=fl&1;let d=0,s=1,c;do{c=b[q++];d+=(c&127)*s;s*=128}while(c&128);q+=d}
 else{q++;const fl=b[q++];f.nullable=fl&1;const d=b[q++];q+=d}
 fields.push(f)}
console.log(ver,flags,fields.map(f=>f.name+":"+f.t+(f.nullable?"?":"")).join(" "),g.x0,g.y0,g.sc,"rows at",start,"parsed to",q);
const out=new Uint8Array(W*H),nn=fields.filter(f=>f.nullable).length;let o=start,rows=0;const cnt={};
while(o+4<b.length&&rows<b.readInt32LE(4)){let L=b.readInt32LE(o);if(L<=0){o+=4+Math.abs(L);continue}const end=o+4+L;let i=o+4;const nb=Math.ceil(nn/8),mask=b.subarray(i,i+nb);i+=nb;let k=0,code=0;
 const u=()=>{let r=0,s=1,c;do{c=b[i++];r+=(c&127)*s;s*=128}while(c&128);return r},z=()=>{let c=b[i++];const neg=c&64;let r=c&63,s=64;while(c&128){c=b[i++];r+=(c&127)*s;s*=128}return neg?-r:r};
 for(const f of fields){if(f.t===6)continue;if(f.nullable){const nul=mask[k>>3]>>(k&7)&1;k++;if(nul)continue}
  if(f.t===1){const v=b.readInt32LE(i);i+=4;if(f.name==="gridcode")code=v}else if(f.t===0)i+=2;else if(f.t===3)i+=8;else if(f.t===2)i+=4;else if(f.t===4){const n=u();i+=n}
  else if(f.t===7){const n=u(),e=i+n;code=b[e]|0;const t=u();const np=u(),parts=u();u();u();u();u();const c=[];let s=0;for(let j=0;j<parts-1;j++){const v=u();c.push(v);s+=v}c.push(np-s);let x=0,y=0;
    // edges into per-row crossing lists
    const E=[];let y0=1e9,y1=-1;for(const m of c){let ax,ay,fx,fy;for(let j=0;j<m;j++){x+=z();y+=z();const px=(x/f.sc+f.x0-X0)/R,py=(Y1-(y/f.sc+f.y0))/R;if(j)E.push(ax,ay,px,py);else{fx=px;fy=py}ax=px;ay=py;if(py<y0)y0=py;if(py>y1)y1=py}}
    const r0=Math.max(0,Math.floor(y0)),r1=Math.min(H-1,Math.ceil(y1)),ct=new Uint32Array(r1-r0+3);const span=(a,d)=>[Math.max(r0,Math.ceil(Math.min(a,d)-.5)),Math.min(r1,Math.ceil(Math.max(a,d)-.5)-1)];
    for(let j=0;j<E.length;j+=4){const[a,d]=span(E[j+1],E[j+3]);for(let r=a;r<=d;r++)ct[r-r0+1]++}for(let r=1;r<ct.length;r++)ct[r]+=ct[r-1];const X=new Float32Array(ct[ct.length-1]),at=ct.slice();
    for(let j=0;j<E.length;j+=4){const[a,d]=span(E[j+1],E[j+3]);for(let r=a;r<=d;r++)X[at[r-r0]++]=E[j]+(r+.5-E[j+1])/(E[j+3]-E[j+1])*(E[j+2]-E[j])}
    for(let r=r0;r<=r1;r++){const s=X.subarray(ct[r-r0],ct[r-r0+1]).sort();for(let j=0;j+1<s.length;j+=2)out.fill(code,r*W+Math.max(0,Math.ceil(s[j]-.5)),r*W+Math.min(W,Math.ceil(s[j+1]-.5)))}
    i=e}
 }
 cnt[code]=(cnt[code]||0)+1;rows++;o=end}
console.log("rows",rows,cnt);const h=new Array(12).fill(0);for(let i=0;i<out.length;i++)h[out[i]]++;console.log(h.map((v,i)=>i+": "+(v*R*R/1e6).toFixed(1)+" km2").join("  "));fs.writeFileSync(IN+"/lc.raw",out);
