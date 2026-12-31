// lng, lat -> MTM zone 10 metres (NAD83 and WGS 84 differ by about a metre here)
const a=6378137,f=1/298.257222101,e2=f*(2-f),ep=e2/(1-e2),k0=.9999,L0=-79.5*Math.PI/180;
export function mtm(lng,lat){const p=lat*Math.PI/180,s=Math.sin(p),c=Math.cos(p),t=(s/c)**2,C=ep*c*c,A=c*(lng*Math.PI/180-L0),N=a/Math.sqrt(1-e2*s*s),e4=e2*e2,e6=e4*e2;
 const M=a*((1-e2/4-3*e4/64-5*e6/256)*p-(3*e2/8+3*e4/32+45*e6/1024)*Math.sin(2*p)+(15*e4/256+45*e6/1024)*Math.sin(4*p)-35*e6/3072*Math.sin(6*p));
 return[304800+k0*N*(A+(1-t+C)*A**3/6+(5-18*t+t*t+72*C-58*ep)*A**5/120),k0*(M+N*Math.tan(p)*(A*A/2+(5-t+9*C+4*C*C)*A**4/24+(61-58*t+t*t+600*C-330*ep)*A**6/720))]}
export const LC={X0:293500,Y1:4826700+17536*1.75,R:1.75,W:24192,H:17536};
