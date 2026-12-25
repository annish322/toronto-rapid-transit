// City of Toronto aerial photography, served live by the City (dataset "Web Map Services", Open Government Licence – Toronto). Also used by tools/.
export const YEARS=[[1939,"historic_aerial_1939"],[1954,"historic_aerial_1954"],[1965,"historic_aerial_1965"],[1978,"historic_aerial_1978"],[1999,"ortho_1999_greyscale_15cm"],[2005,"ortho_2005_color_20cm"],[2015,"ortho_2015_color_8cm"],[2025,"ortho_2025_color_8cm"]];
const URLT="https://gis.toronto.ca/arcgis/rest/services/basemap/cot_{s}/MapServer/tile/{z}/{y}/{x}";
export const tiles=y=>URLT.replace("{s}",YEARS.find(v=>v[0]===y)[1]);
// A still picture made of map tiles, centred on ll, with an optional pin. cols x rows tiles of 256 px.
export function still(ll,z,{cols=4,rows=3,year=2025,pin=false,lazy=true}={}){
 const n=2**z,fx=(ll[0]+180)/360*n,r=ll[1]*Math.PI/180,fy=(1-Math.asinh(Math.tan(r))/Math.PI)/2*n,x0=Math.round(fx-cols/2),y0=Math.round(fy-rows/2),t=[];
 for(let j=0;j<rows;j++)for(let i=0;i<cols;i++)t.push(`<img src="${tiles(year).replace("{z}",z).replace("{y}",y0+j).replace("{x}",x0+i)}" alt="" width="256" height="256"${lazy?' loading="lazy"':""}>`);
 return `<span class="aer"><span style="width:${cols*256}px;left:calc(50% - ${((fx-x0)*256).toFixed(0)}px);top:calc(50% - ${((fy-y0)*256).toFixed(0)}px)">${t.join("")}</span>${pin?'<i class="pin"></i>':""}</span>`}
