// Which approved projects have a building permit for a new residential or large building at the same address.
// Writes tools/permits.json: {city file number: [permit number, date issued, "Inspection" or "Permit Issued"]}. Run: node tools/permits.mjs [saved permits.csv]
// A match shows that building work is allowed or under way. No match proves nothing: many permits use another address on the same site.
import fs from "fs";import path from "path";import {fileURLToPath} from "url";
const R=path.dirname(path.dirname(fileURLToPath(import.meta.url))),URLP="https://ckan0.cf.opendata.inter.prod-toronto.ca/datastore/dump/6d0229af-bc54-46de-9c2b-26759b01dd05";
const text=process.argv[2]?fs.readFileSync(process.argv[2],"utf8"):await(await fetch(URLP)).text();
const row=l=>{const o=[];let c="",q=false;for(const x of l){if(x==='"')q=!q;else if(x===","&&!q){o.push(c);c=""}else c+=x}o.push(c);return o};
const L=text.replace(/^\uFEFF/,"").split(/\r?\n/),H=row(L[0]),I=Object.fromEntries(H.map((h,i)=>[h,i])),norm=s=>s.toUpperCase().replace(/[^A-Z0-9 ]/g," ").replace(/\s+/g," ").trim();
const NOT=/temporary|sales (centre|center|office|pavilion)|presentation|trailer|site office|shipping container|car wash|gas bar|laneway|garden suite|shed|canopy|elevator pit|single family/i,P=new Map();
for(const l of L.slice(1)){if(!/New Building|Partial Permit/i.test(l))continue;const a=row(l);if(a.length<H.length-1||!/^(New Building|Partial Permit)/.test(a[I.PERMIT_TYPE]))continue;
 const d=a[I.ISSUED_DATE],s=a[I.STATUS].trim(),x=a[I.DESCRIPTION],units=+a[I.DWELLING_UNITS_CREATED]||0,st=Math.max(0,...[...x.matchAll(/(\d+)[- ]?(?:sto|sty)/gi)].map(m=>+m[1]));
 if(!d||d<"2020"||!/^(Inspection|Permit Issued|Revision Issued)$/.test(s)||NOT.test(x)||(units<10&&st<5))continue;
 const k=norm(`${a[I.STREET_NUM]} ${a[I.STREET_NAME]} ${a[I.STREET_TYPE]} ${a[I.STREET_DIRECTION]}`),o=P.get(k);if(!o||d<o[1])P.set(k,[a[I.PERMIT_NUM],d,s==="Inspection"?"Inspection":"Permit Issued"])}
const out={};for(const r of JSON.parse(fs.readFileSync(path.join(R,"data/dev.json"),"utf8")).rows){const p=r[3]===1&&r[4]>=10&&P.get(norm(r[0]));if(p&&p[1]>=r[8])out[r[11]]=p}
fs.writeFileSync(path.join(R,"tools/permits.json"),JSON.stringify(out).replace(/\],"/g,'],\n"'));
console.log(P.size,"addresses with a permit,",Object.keys(out).length,"approved projects matched",Object.entries(out).slice(0,4));
