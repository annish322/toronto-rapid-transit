// How Station Area Intelligence scores a place. Used by business/ in the browser and by tools/ when the pages are built.
const fmt=n=>Math.round(n).toLocaleString("en-CA");
// measure: [name, what it counts, how to write it, 1 when a lower figure is better]
const pct=x=>x+"%",est=x=>"~"+fmt(x);
export const MT={use:["Station use","Average weekday uses, TTC 2023–2024",fmt],trips:["Bus and streetcar service","Weekday TTC trips stopping within 400 m",fmt],pop:["Residents","Estimate, 10-minute walk, 2021",est],inc:["Household income","Median, 2020, estimate",x=>"~$"+fmt(x)],rent:["Renters","Share of households, 10-minute walk, estimate",x=>"~"+x+"%"],deg:["Degree holders","Bachelor’s or higher, age 25 to 64, estimate",x=>"~"+x+"%"],tr:["Transit commuters","Share of commuters, estimate",x=>"~"+x+"%"],units:["Homes proposed","City pipeline, not yet built, 10-minute walk",fmt],
 link:["Walking accessibility","Street corners within 800 m that a 10-minute walk reaches",pct],dt:["Trip to downtown","Minutes by TTC and GO, 8 to 9 am. Shorter scores higher",x=>x+" min",1],
 eat:["Places to eat and drink","OpenStreetMap, 10-minute walk",fmt],shop:["Other shops","OpenStreetMap, 10-minute walk",fmt],emp:["Employment land","Hectares zoned for work that a 10-minute walk reaches",x=>fmt(x)+" ha"],nr:["Commercial space proposed","City pipeline, not yet built, 10-minute walk",x=>fmt(x)+" m²"],
 kids:["Children under 15","Estimate, 10-minute walk, 2021",est],sch:["Public schools","10-minute walk",fmt],
 gper:["Residents for each supermarket","If one more opened, 10-minute walk, estimate",est],xper:["Residents for each gym","If one more opened, 10-minute walk, estimate",est],kper:["Children for each child care centre","If one more opened, 10-minute walk, estimate",est]};
// starting weights for each kind of business: [name, weights, what the figures cannot tell you]
export const PRE={grocery:["Grocery",{pop:5,gper:5,units:4,link:3,inc:1},"Store size, prices and what is on offer are not in any open data, and OpenStreetMap can miss a shop."],
 food:["Restaurants",{use:5,eat:4,pop:3,link:3,emp:2},"Many places to eat close together can mean customers or competition. The figures cannot say which."],
 retail:["Shops",{use:5,pop:4,trips:3,shop:2,inc:2,units:2},"What people spend, rents and empty units are not in any open data."],
 fitness:["Fitness",{pop:4,xper:4,use:3,units:2,link:2,deg:1},"Gyms inside condominiums and offices are rarely mapped, so competition is undercounted."],
 childcare:["Child care",{kids:5,kper:5,units:3,sch:2,link:2},"Only licensed centres are counted, not home child care. The figures do not show spaces, fees or waiting lists."],
 office:["Offices",{trips:4,use:4,deg:4,dt:4,tr:2,nr:2},"Vacancy and rents are not in any open data."],
 employer:["Employers",{trips:5,emp:4,tr:4,dt:3,use:2,pop:1},"No current count of jobs is published for areas this small. Employment land is a zoning category, not a headcount."],
 rental:["Rental housing",{tr:4,rent:3,trips:3,pop:2,units:2,link:1},"Rents, vacancy and building condition are not here."],
 ads:["Outdoor advertising",{use:5,trips:4,pop:3,eat:1},"These count people nearby, not how many see a sign."]};
// for each measure, a function from a value to its percentile among the areas, 0 to 100. Ties share the middle place
export function percentiles(L){return Object.fromEntries(Object.keys(MT).map(k=>{const v=L.map(a=>a[k]).filter(x=>x!==null);const low=MT[k][3];return[k,x=>{let lo=0,eq=0;v.forEach(y=>{if(y<x)lo++;else if(y===x)eq++});const p=v.length<2?50:100*(lo+(eq-1)/2)/(v.length-1);return low?100-p:p}]}))}
// highest score first. parts: [measure, percentile, share of the weight, points], and the points add up to the score
export function rankAreas(L,wt,PC){const ks=Object.keys(MT).filter(k=>wt[k]>0);
 return L.map(a=>{const has=ks.filter(k=>a[k]!==null),W=has.reduce((s,k)=>s+wt[k],0),parts=has.map(k=>{const p=PC[k](a[k]);return[k,p,wt[k]/W,p*wt[k]/W]});return{a,s:parts.reduce((s,x)=>s+x[3],0),parts,miss:ks.filter(k=>a[k]===null)}}).sort((x,y)=>y.s-x.s||x.a.n.localeCompare(y.a.n))}
// the areas most like one, by how close their percentiles are on measures that describe a place rather than rate it. A missing figure counts as a gap of 33, the average between two areas picked at random
const LIKE=["pop","rent","inc","deg","use","trips","units","link","eat","dt"];
export function alike(L,PC,a,n=3){return L.filter(b=>b!==a).map(b=>{const d=LIKE.filter(k=>a[k]!==null&&b[k]!==null).map(k=>[k,Math.abs(PC[k](a[k])-PC[k](b[k]))]),no=LIKE.length-d.length;return{b,d:Math.sqrt((d.reduce((t,x)=>t+x[1]**2,0)+no*33**2)/LIKE.length),same:[...d].sort((x,y)=>x[1]-y[1]).slice(0,3).map(x=>x[0]),diff:[...d].sort((x,y)=>y[1]-x[1]).filter(x=>x[1]>=15).slice(0,2).map(x=>x[0])}}).sort((x,y)=>x.d-y.d).slice(0,n)}
