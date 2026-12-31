// lng, lat -> Canada Atlas Lambert metres (EPSG:3979), the grid of the national height model
const a=6378137,f=1/298.257222101,e=Math.sqrt(f*(2-f)),r=Math.PI/180;
const m=p=>Math.cos(p)/Math.sqrt(1-(e*Math.sin(p))**2),t=p=>Math.tan(Math.PI/4-p/2)/((1-e*Math.sin(p))/(1+e*Math.sin(p)))**(e/2);
const p1=49*r,p2=77*r,p0=49*r,l0=-95*r,n=(Math.log(m(p1))-Math.log(m(p2)))/(Math.log(t(p1))-Math.log(t(p2))),F=m(p1)/(n*t(p1)**n),R0=a*F*t(p0)**n;
export function lcc(lng,lat){const q=a*F*t(lat*r)**n,g=n*(lng*r-l0);return[q*Math.sin(g),R0-q*Math.cos(g)]}
export const mX=l=>l/360+.5,mY=l=>.5-Math.log(Math.tan(Math.PI/4+l*Math.PI/360))/2/Math.PI,ll=(X,Y)=>[(X-.5)*360,Math.atan(Math.sinh(Math.PI*(1-2*Y)))*180/Math.PI];
// the square of the height model that holds a zoom 13 map square, with a margin in metres
export function win(x,y,pad=30){let a=1e9,b=1e9,c=-1e9,d=-1e9;for(let i=0;i<=4;i++)for(let j=0;j<=4;j++){const[u,v]=lcc(...ll((x+i/4)/8192,(y+j/4)/8192));a=Math.min(a,u);b=Math.min(b,v);c=Math.max(c,u);d=Math.max(d,v)}return[Math.floor(a-pad),Math.floor(b-pad),Math.ceil(c+pad),Math.ceil(d+pad)]}
