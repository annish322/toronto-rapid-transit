// How Station Area Intelligence scores a place. Used by business/ in the browser and by tools/ when the pages are built.
const fmt=n=>Math.round(n).toLocaleString("en-CA");
// measure: [name, what it counts, how to write it]
export const MT={use:["Station use","Average weekday uses, TTC 2023–2024",fmt],trips:["Bus and streetcar service","Weekday TTC trips stopping within 400 m",fmt],pop:["Residents","Estimate, within 800 m",x=>"~"+fmt(x)],inc:["Household income","Median, 2020, estimate",x=>"~$"+fmt(x)],rent:["Renters","Share of households, estimate",x=>"~"+x+"%"],deg:["Degree holders","Bachelor’s or higher, age 25 to 64, estimate",x=>"~"+x+"%"],tr:["Transit commuters","Share of commuters, estimate",x=>"~"+x+"%"],units:["Homes proposed","City pipeline, not yet built, within 800 m",fmt]};
export const PRE={retail:["Shops and restaurants",{use:5,pop:4,trips:3,inc:2,units:2}],rental:["Rental housing",{tr:4,rent:3,trips:3,pop:2,units:2}],ads:["Outdoor advertising",{use:5,trips:4,pop:3}],office:["Offices and employers",{deg:5,trips:4,use:3,tr:3}]};
// for each measure, a function from a value to its percentile among the areas, 0 to 100. Ties share the middle place
export function percentiles(L){return Object.fromEntries(Object.keys(MT).map(k=>{const v=L.map(a=>a[k]).filter(x=>x!==null);return[k,x=>{let lo=0,eq=0;v.forEach(y=>{if(y<x)lo++;else if(y===x)eq++});return v.length<2?50:100*(lo+(eq-1)/2)/(v.length-1)}]}))}
// highest score first. parts: [measure, percentile, share of the weight, points], and the points add up to the score
export function rankAreas(L,wt,PC){const ks=Object.keys(MT).filter(k=>wt[k]>0);
 return L.map(a=>{const has=ks.filter(k=>a[k]!==null),W=has.reduce((s,k)=>s+wt[k],0),parts=has.map(k=>{const p=PC[k](a[k]);return[k,p,wt[k]/W,p*wt[k]/W]});return{a,s:parts.reduce((s,x)=>s+x[3],0),parts,miss:ks.filter(k=>a[k]===null)}}).sort((x,y)=>y.s-x.s||x.a.n.localeCompare(y.a.n))}
