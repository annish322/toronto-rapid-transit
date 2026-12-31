// Who lives within a walk: 2021 census counts by small area, shared out over the street corners inside each one.
// data/blocks.bin comes from tools/blocks.mjs. Shared by the page generator and the browser, so both give the same numbers.
export const KEYS=["pop","hh","kids","old","one","ten","rent","dw","tall"]; // residents, households, under 15, 65 and over, one-person households, households with a known tenure, renters, homes with a known type, homes in buildings of 5 or more storeys
export function parse(buf){const [a,n]=new Uint32Array(buf,0,2);let o=8;const B={a,n,v:{}};for(const k of KEYS){B.v[k]=new Uint16Array(buf,o,a);o+=a*2}B.at=new Uint16Array(buf,o,n);B.c=new Uint32Array(a);for(const v of B.at)if(v)B.c[v-1]++;return B}
// d: metres to every corner, from walk.js reach(). Returns the totals within max metres. An area half reached counts by half.
export function within(B,d,max){const hit=new Map();for(let v=0;v<B.n;v++)if(d[v]<=max&&B.at[v])hit.set(B.at[v]-1,(hit.get(B.at[v]-1)||0)+1);const r=Object.fromEntries(KEYS.map(k=>[k,0]));for(const[i,c]of hit)for(const k of KEYS)r[k]+=B.v[k][i]*c/B.c[i];return r}
// Rounded for reading: these are estimates, so nothing finer than 10 people, or 100 above 10,000
export const near=x=>x>=1e4?Math.round(x/100)*100:Math.round(x/10)*10;
let P=null;export const load=(base,v)=>P||(P=fetch(new URL("data/blocks.bin?v="+v,base)).then(r=>{if(!r.ok)throw Error("blocks "+r.status);return new Response(r.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer()}).then(parse).catch(e=>{P=null;throw e}));
