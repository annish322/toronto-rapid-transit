// Toronto as one WebGL scene inside MapLibre: the City's real building shapes, its mapped trees and its ground cover.
// Buildings come in three levels of detail that dissolve into each other: a = tall and large buildings, always in memory;
// b = every building, plain; c = every building with its roof. city-land.js draws ground, trees and water. The map keeps
// the streets, transit and labels.
import { land, HAZE } from "./city-land.js?v=20270101a";
import { marker } from "./city-mark.js?v=20270101a";
import { table } from "./city-styles.js?v=20270101a";
const C = 40075016.685578488, K = Math.cos(43.7 * Math.PI / 180), MM = 1 / (C * K); // one metre in the map's 0..1 square
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), sm = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const mX = lng => lng / 360 + 0.5, mY = lat => 0.5 - Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360)) / (2 * Math.PI);

// light and air for the three times of day. sun: [compass bearing, height] in degrees. day is a warm late afternoon.
// land: lawn, dry grass, paving, woodland floor. water: at the shore, off shore, open lake
export const AIR = {
  day: { sun: [222, 34], sunC: [1.2, 0.99, 0.75], sky: [0.7, 0.755, 0.85], gnd: [0.7, 0.65, 0.58], haze: [0.83, 0.865, 0.885], hazeS: [0.94, 0.89, 0.81], glass: [0.56, 0.69, 0.8], shade: 0.4, lit: 0, gain: 1, land: [[0.545, 0.605, 0.415], [0.665, 0.645, 0.49], [0.715, 0.692, 0.65], [0.38, 0.455, 0.3]], water: [[0.47, 0.61, 0.62], [0.35, 0.52, 0.6], [0.25, 0.42, 0.55]] },
  dusk: { sun: [240, 15], sunC: [1.25, 0.76, 0.5], sky: [0.68, 0.62, 0.76], gnd: [0.54, 0.45, 0.46], haze: [0.8, 0.69, 0.66], hazeS: [0.97, 0.74, 0.55], glass: [0.7, 0.58, 0.62], shade: 0.3, lit: 0.5, gain: 0.95, land: [[0.5, 0.51, 0.4], [0.6, 0.54, 0.45], [0.68, 0.6, 0.57], [0.34, 0.37, 0.29]], water: [[0.55, 0.53, 0.58], [0.44, 0.46, 0.56], [0.32, 0.36, 0.5]] },
  night: { sun: [205, 48], sunC: [0.17, 0.2, 0.29], sky: [0.17, 0.2, 0.28], gnd: [0.14, 0.14, 0.16], haze: [0.1, 0.135, 0.2], hazeS: [0.12, 0.15, 0.21], glass: [0.12, 0.16, 0.24], shade: 0.3, lit: 1, gain: 0.95, land: [[0.095, 0.135, 0.11], [0.125, 0.135, 0.12], [0.125, 0.14, 0.17], [0.07, 0.105, 0.09]], water: [[0.07, 0.15, 0.2], [0.05, 0.125, 0.19], [0.04, 0.1, 0.17]] },
};

const VS = `#version 300 es
precision highp float;layout(location=0) in vec3 p;layout(location=1) in float h;layout(location=2) in float id;layout(location=3) in vec2 k;layout(location=4) in vec2 f;layout(location=5) in vec2 e;
uniform mat4 m,sm;uniform vec3 off;flat out vec2 zz;out vec3 w,q;out vec4 sc;flat out vec3 b;flat out float bid;out vec2 uw;
void main(){zz=e*.1;q=p*.1;uw=f*.1;w=q+off;b=vec3(h*.1,k);bid=id;sc=sm*vec4(w,1.);gl_Position=m*vec4(p,1.);}`;
const FS = `#version 300 es
precision highp float;precision highp sampler2DShadow;in vec3 w,q;in vec4 sc;in vec2 uw;flat in vec3 b;flat in float bid;flat in vec2 zz;out vec4 o;uniform highp sampler2D st;
#define T(i) texelFetch(st,ivec2(i,int(kd)),0)
uniform vec3 eye,sunC,sky,gnd,glassC;uniform float al,lit,gain,shOn,near,texel,tint;uniform vec4 sel;uniform vec2 fade;uniform float rim;uniform sampler2DShadow sh;
${HAZE}
float hs(vec2 x){return fract(sin(dot(x,vec2(127.1,311.7)))*43758.5453);}
float vn(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1.,0.)),f.x),mix(hs(i+vec2(0.,1.)),hs(i+1.),f.x),f.y);}
float bay(vec2 f){ivec2 i=ivec2(f)&7;int x=i.x^i.y,r=0;r=((x&1)<<5)|((i.y&1)<<4)|((x&2)<<2)|((i.y&2)<<1)|((x&4)>>1)|((i.y&4)>>2);return(float(r)+.5)/64.;}
// share of a repeating strip that is window, averaged over the pixel: far walls settle to an even tone instead of shimmering
float I(float x,float a){return floor(x)*a+min(fract(x),a);}
float strip(float x,float a,float f){f=max(f,.001);return clamp((I(x+f*.5,a)-I(x-f*.5,a))/f,0.,1.);}
float shade(vec3 n){if(shOn<=0.)return 1.;vec3 c=sc.xyz/sc.w*.5+.5;vec2 e=abs(c.xy-.5);float edge=1.-smoothstep(.43,.495,max(e.x,e.y));if(edge<=0.||c.z>1.)return 1.;
 float z=c.z-texel*.9,s=0.;for(int i=0;i<6;i++){float a=float(i)*2.4+bay(gl_FragCoord.xy)*6.28,r=.35+float(i)*.27;s+=texture(sh,vec3(c.xy+vec2(cos(a),sin(a))*r*texel,z));}return mix(1.,s/6.,edge*shOn);}
void main(){
 #ifdef CUT
 if(fade.x<1.){float t=bay(gl_FragCoord.xy);if(fade.y>0.?t>=fade.x:t<fade.x)discard;}
 #endif
 float kd=floor(b.y+.5);bool house=kd<31.5; // the façade style, see city-styles.js
 vec3 v=eye-w;float d=length(v);v/=d;
 #ifdef CUT
 if(rim>0.&&house&&bay(gl_FragCoord.xy+3.)<smoothstep(rim*.62,rim*.97,d))discard; // small houses thin out before the last tile ends
 #endif
 vec3 n=normalize(cross(dFdx(w),dFdy(w)));if(dot(n,v)<0.)n=-n;
 float H=b.x,s=b.z/255.,s2=fract(s*17.31),s3=fract(s*53.7),px=(fwidth(w.x)+fwidth(w.y)+fwidth(w.z))*.6;bool roof=n.z>.35,unit=uw.y>6500.;vec3 c;float gl=0.,win=0.,spec=0.,deep=0.;vec2 cell=vec2(0.);
 
 #ifdef LOW
 float mot=0.;
 #else
 float mot=(vn(q.xy*.13+s*40.)*.6+vn(q.xy*.45+q.z*.4)*.4-.5)*(1.-smoothstep(.8,4.,px)); // weathering
 #endif

 if(unit)c=mix(vec3(.6,.61,.6),vec3(.73,.72,.69),s2);
 else if(roof){
  if(house){c=s2<.34?mix(vec3(.43,.39,.36),vec3(.5,.45,.4),s):s2<.62?mix(vec3(.41,.4,.41),vec3(.49,.48,.47),s):s2<.86?mix(vec3(.5,.42,.36),vec3(.57,.48,.41),s):vec3(.5,.36,.31);if(n.z>.985)c=mix(vec3(.56,.55,.52),vec3(.66,.64,.6),s);c*=1.-.09*strip(q.z*3.2,.3,fwidth(q.z)*3.2)*(1.-smoothstep(.05,.3,px));}
  else{c=s2<.42?mix(vec3(.72,.71,.68),vec3(.79,.775,.74),s):s2<.8?mix(vec3(.63,.6,.55),vec3(.71,.67,.61),s):mix(vec3(.5,.5,.49),vec3(.57,.56,.54),s);if(kd>37.5&&kd<43.5)c=mix(vec3(.7,.7,.68),vec3(.79,.78,.75),s);}
  float rf=T(5).a;if(rf>.5)c=rf<1.5?vec3(.86,.86,.85):rf<2.5?vec3(.42,.52,.46):rf<3.5?mix(vec3(.33,.33,.34),vec3(.44,.42,.41),s):vec3(.38,.28,.25);if(kd==160.)c=vec3(.7,.685,.65);if(kd>95.5&&kd<148.5&&H>45.&&n.z<.93)c=mix(T(2).rgb*1.05,T(1).rgb,.5);c*=1.+mot*.16;
 }else{
  // the wall: colours, glass and rhythm from the style, then bays that fit the wall's own length. No two buildings of a style are quite alike
  vec4 t0=T(0),t1=T(1),t2=T(2),t3=T(3),t4=T(4),t5=T(5);float u=uw.x,W=uw.y,z=q.z,fu=fwidth(u),fz=fwidth(z),lo=zz.x,hi=max(zz.y,lo+.1),pu=t0.a*mix(.9,1.16,s),pz=t1.a,wu=t3.x*mix(.95,1.03,s3),wz=t3.y,gf=t3.z,cap=t3.w*mix(.75,1.4,s3),bal=t4.x,pn=t4.y,sg=t4.z,cor=t4.w;gl=t2.a;
  vec3 wall=mix(t0.rgb,t1.rgb,s2)*mix(.95,1.05,s);if(gl<.7)wall=min(mix(vec3(dot(wall,vec3(.3,.55,.15))),wall,.76)*.98+.015,vec3(.79,.775,.75));bool big=H>28.,modern=(kd>107.5&&kd<118.5)||(kd>139.5&&kd<143.5)||kd==147.;
  // a low block at the foot of a tower is its podium; a short block on top holds the machinery
  bool pod=H>45.&&hi<H*.36&&lo<6.,mech=big&&kd>63.5&&kd<159.5&&hi-lo<8.5&&lo>H*.6&&hi>H-9.;
  if(pod){bal=0.;pn=0.;if(modern){wall=mix(wall,s3<.4?vec3(.7,.66,.59):s3<.7?vec3(.44,.45,.46):vec3(.62,.5,.42),.62);pz=4.2;pu=3.1;wu=.82;wz=.7;gf=5.5;sg=0.;}else gf=max(gf,4.4);}
  if(hi-lo<2.2||lo>gf*.6)gf=lo>gf*.6?-1.:0.;if(house||kd<63.5)gf=W>7.&&H>4.2?min(gf,H*.8):min(gf,0.);
  float g0=t3.z,top=hi-z,Ht=pod?hi:H,body=Ht-g0-cap;if(body<2.){g0=0.;body=max(Ht-cap,.5);gf=0.;}wall*=1.+mot*.14;
  if(cor>2.5)wall*=1.-.09*strip(z*4.,.22,fz*4.)*(1.-smoothstep(.04,.22,px));else if(cor>1.5)wall*=1.-.08*strip(u*1.6,.35,fu*1.6)*(1.-smoothstep(.12,.5,px));
  // storeys and bays: whole numbers of both, kept clear of the corners
  float nf=max(1.,floor(body/pz+.3)),ph=body/nf,mg=min(.7,W*.12)*(gl>.85?.3:1.),nb=max(1.,floor((W-2.*mg)/pu+.45)),pw=max(W-2.*mg,.1)/nb,x=(u-mg)/pw,y=(z-g0)/ph,fx=fu/pw,fy=fz/ph;
  float in_=clamp((min(x,nb-x))/max(fx,.001)+.5,0.,1.)*clamp((min(y,nf-y))/max(fy,.001)+.5,0.,1.)*clamp((top-cap*.8)/max(fz,.01)+.5,0.,1.)*step(1.5,W)*step(2.2,H),sharp=1.-smoothstep(.22,.8,max(fx,fy));if(mech)in_=0.;
  float a=strip(x-(1.-wu)*.5,wu,fx),e=strip(y-(1.-wz)*.55,wz,fy);if(pn>.5&&nb>pn)a*=1.-strip(x/pn-floor(s*pn)/pn,1./pn,fx/pn);win=a*e*in_;cell=vec2(floor(x),floor(y));vec2 wi=vec2((fract(x)-(1.-wu)*.5)/wu,(fract(y)-(1.-wz)*.55)/max(wz,.01));
  // balconies: 1 a recessed bay in three, 2 every other bay with glass guards, 3 glass guards all round, 4 long bands with solid guards. A slab edge, a guard, and shade behind
  float guard=0.,solid=bal<1.5||bal>3.5?1.:0.;if(bal>.5&&W>7.&&big){float gp=bal<1.5?3.:bal<2.5?2.:bal<3.5?1.:5.,ga=bal<1.5?.36:bal<2.5?.52:bal<3.5?1.:.64,A=(bal>2.5&&bal<3.5?1.:strip(x/gp-.08,ga,fx/gp))*in_,sl=strip(y,bal>2.5?.1:.085,fy),gd=strip(y-.085,.3,fy);win=mix(win,.66*(1.-sl)*(1.-gd),A);deep=A*(1.-sl)*(1.-gd);guard=A*gd;wall=mix(wall,t5.rgb,A*sl*.85);}
  // shop fronts and lobbies
  if(gf>0.&&z<gf+.4){float sx=strip(u/4.4-.09,.82,fu/4.4),sz=clamp((z-.5)/max(fz,.01)+.5,0.,1.)*clamp((gf*.74-z)/max(fz,.01)+.5,0.,1.),q_=sx*sz*step(5.,W)*step(kd<63.5?.15:0.,s3);win=max(win,q_);deep*=1.-q_;if(q_>0.){cell=vec2(floor(u/4.4),-1.);wi=vec2(.5,.4);}wall*=1.-.16*clamp((z-gf*.76)/max(fz,.01)+.5,0.,1.)*clamp((gf*.98-z)/max(fz,.01)+.5,0.,1.);}
  if(cor>1.5&&cor<2.5&&W>12.&&s3>.35){float dk=strip(u/7.5-.27,.46,fu/7.5)*clamp((3.7-z)/max(fz,.01)+.5,0.,1.);wall=mix(wall,vec3(.52,.53,.53),dk*.8);}
  if(mech){wall=mix(wall,vec3(.56,.57,.57),.55);float lv=strip(u/.9,.5,fu/.9)*clamp((min(top,z-lo)-.8)/max(fz,.01)+.5,0.,1.);wall*=1.-.2*lv;}
  // the top edge of each wall: a pale coping, or a cornice with its shadow on older masonry
  if(cor>.5&&cor<1.5){wall*=1.+.13*(1.-smoothstep(.5,.5+max(fz,.05),top));wall*=1.-.24*smoothstep(.5,.55,top)*(1.-smoothstep(.95,1.+max(fz,.05),top));}else wall=mix(wall,wall*1.07+.02,(1.-smoothstep(.55,.55+max(fz,.05),top))*step(.1,cap));
  // glass mirrors the sky it faces and, lower down, a soft line of the city opposite. Panes sit at slightly different angles
  vec3 r=reflect(-v,n);float ja=(hs(cell+s*91.)-.5)*sharp;r.z+=ja*.05*gl;
 #ifdef LOW
  float hz=.15;
 #else
  float hz=.05+.2*vn(vec2(atan(r.y,r.x)*5.+s*20.,s*9.+z*.02));
 #endif
  hz+=.2*(1.-smoothstep(6.,70.,z));
  float up=smoothstep(hz-.12,hz+.5,r.z),F=gl*(.62+.38*pow(1.-clamp(dot(n,v),0.,1.),3.));
  vec3 tn=mix(vec3(dot(t2.rgb,vec3(.3,.5,.2))),t2.rgb,.72),g=mix(vec3(.5,.53,.545)*(sky/.73),mix(glassC,air(-r),.32),up);g=mix(g,g*vec3(1.18,1.,.8),max(dot(normalize(n.xy),normalize(sun.xy)),0.)*.55*(1.-lit));
  g=mix(tn*mix(.66,.9,gl)*(.3+.7*sky/.76),g*mix(vec3(1.),tn*1.75,.5),F)*(1.+ja*mix(.24,.09,gl));
  // walls of glass: the solid bands between storeys shine too, less than the panes
  wall=mix(wall,g*mix(vec3(.8),wall*1.35,.7),sg*.62);
  // set back in the wall: shade under the head and down one side, a light frame, a mullion
  if(sharp>0.&&win>0.){float hd=smoothstep(.8,.98,wi.y),sd=smoothstep(.86,1.,wi.x);g*=1.-(gl>.7?.16:.42)*max(hd,sd*.6)*sharp;float fr_=max(step(wi.x,.07),max(step(.93,wi.x),step(abs(wi.x-.5),.03)*step(1.9,pw*wu)));if(gl<.5&&cell.y>=0.)g=mix(g,wall*1.12,fr_*.6*sharp);}
  g*=mix(1.,.4,lit);g=mix(g,g*.62,deep);c=mix(wall,g,win);c=mix(c,solid>.5?wall*.95:mix(g,vec3(.84,.86,.86)*sky/.76,.42),guard*(solid>.5?.85:.75));spec=max(win*(1.-deep),sg*.5)*gl;
 }
 float dl=max(dot(n,sun),0.),S=dl>0.?shade(n):0.;
 vec3 amb=mix(gnd,sky,n.z*.5+.5)*.88;float ao=roof?1.:mix(.7,1.,smoothstep(0.,clamp(H*.4,2.5,18.),q.z));
 vec3 L=c*(amb*ao+sunC*dl*S*(roof?.62:.78));
 L+=spec*sunC*pow(max(dot(reflect(-sun,n),v),0.),70.)*S*.45;
 // a soft shoulder, so sunlit pale walls keep their colour
 L=mix(L,(L*(1.+L*.18))/(1.+L*.3),.85)*1.06;
 if(lit>0.&&!roof&&win>0.&&kd!=170.){bool work=kd>127.5&&kd<148.5||kd>73.5&&kd<83.5||kd==44.||kd==45.;float on=step(work?.62:.68,hs((work?vec2(floor(cell.x/5.),cell.y):cell)*1.7+s*37.)),far=smoothstep(.3,1.1,max(fwidth(q.z)/3.3,.0));on=mix(on,.32,far);L+=win*on*lit*mix(vec3(.98,.72,.38),vec3(.86,.88,.86),work?.8:step(.78,hs(cell+3.1)))*(gl>.5?.62:.78)*mix(1.,2.1,far);}
 // one colour for each range of heights, when the height layer is on. The steps are in HEIGHTS below
 if(tint>0.){vec3 t=H<10.?vec3(.86,.85,.82):H<25.?vec3(.93,.80,.55):H<50.?vec3(.93,.62,.36):H<100.?vec3(.82,.36,.32):H<200.?vec3(.55,.20,.42):vec3(.27,.13,.42);L=mix(L,t*(.5+.55*dl*S+.12*n.z)*mix(1.,.55,lit),.86);}
 if(any(lessThan(abs(vec4(bid)-sel),vec4(.5))))L=mix(L,vec3(.85,.14,.1)*(.45+.75*dl*S+.3*n.z),.78);
 o=vec4(mix(L*gain,air(v),mist(d))*al,al);}`;
export const HEIGHTS = [["Under 10 m", "#dbd9d1"], ["10 to 25 m", "#edcc8c"], ["25 to 50 m", "#ed9e5c"], ["50 to 100 m", "#d15c52"], ["100 to 200 m", "#8c336b"], ["200 m or more", "#45216b"]];
const DVS = `#version 300 es
precision highp float;layout(location=0) in vec3 p;uniform mat4 m;void main(){gl_Position=m*vec4(p,1.);}`;
const DFS = `#version 300 es
precision mediump float;void main(){}`;
// the ground catches shadows too
const GVS = `#version 300 es
precision highp float;layout(location=0) in vec2 p;uniform mat4 m,sm;uniform vec4 r;out vec4 sc;out vec2 w;void main(){w=r.xy+p*r.z;sc=sm*vec4(w,0.,1.);gl_Position=m*vec4(w*10.,0.,1.);}`;
const GFS = `#version 300 es
precision highp float;precision highp sampler2DShadow;in vec4 sc;in vec2 w;uniform sampler2DShadow sh;uniform vec3 eye,dark;uniform float a,texel;out vec4 o;
${HAZE}
void main(){float s=0.;if(a>0.){vec3 c=sc.xyz*.5+.5;vec2 e=abs(c.xy-.5);float g=1.-smoothstep(.4,.495,max(e.x,e.y));if(g>0.){for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)s+=texture(sh,vec3(c.xy+vec2(i,j)*texel,c.z-texel*.3));s=a*g*(1.-s/9.);}}
 vec3 v=eye-vec3(w,0.);float d=length(v),f=mist(d);v/=d;s*=1.-f;float A=1.-(1.-s)*(1.-f);o=vec4(air(v)*f+dark*s,A);}`;
const PVS = `#version 300 es
precision highp float;layout(location=0) in vec3 p;layout(location=2) in float id;uniform mat4 m;flat out float i;void main(){i=id;gl_Position=m*vec4(p,1.);}`;
const PFS = `#version 300 es
precision highp float;flat in float i;uniform float t;out vec4 o;void main(){o=vec4(mod(i,256.),floor(i/256.),mod(t,256.),floor(t/256.)+1.)/255.;}`;

const mul = (a, b) => { const o = new Float64Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };

export function city(map, base, { phone = false, version = "", air = "day", index = null } = {}) {
  let G = null, ST = null, gl, P = {}, dead = false, A = AIR[air], minZ = 0, al = 1, tint = 0, K_ = null, mk = null, q = phone ? 1 : 2, why = "";
  const at = f => new URL("city/" + f + "?v=" + version, base).href;
  const worker = new Worker(new URL("assets/city-worker.js?v=" + version, base)); let rid = 0; const ask = new Map();
  const N = new Map(), hasB = new Map(), hasC = new Set(), ready = [], fails = new Map(); let box = null, areas = [], rim = null, reach = 0, topReady = false, ahead = null, sel = null, selV = 0, bytes = 0, frame = 0, shadow = null, listeners = [], stats = {};
  const LIM = () => (phone ? 110 : 300) * 1048576;

  worker.onmessage = ({ data }) => { const r = ask.get(data.id); ask.delete(data.id); if (!r) return; if (data.err) { if (data.err !== "gone") { fails.set(r.key, { n: (fails.get(r.key)?.n || 0) + 1, t: performance.now() }); if (r.key === "a") setTimeout(load0, 3000); say(); } return; }
    if (r.key.startsWith("ra/")) areas.find(a => "ra/" + a.n === r.key).top = true;
    fails.delete(r.key); data.out.forEach(t => ready.push([t.as ? r.key : r.all ? "a/" + t.x + "-" + t.y : r.key, t])); map.triggerRepaint(); };
  const say = () => listeners.forEach(f => f({ busy: ask.size + ready.length, failed: [...fails.values()].filter(f => f.n > 2).length, top: topReady }));
  const req = (key, o) => { const id = ++rid; ask.set(id, { key, ...o }); worker.postMessage({ id, ...o }); };
  let tries = 0; function load0() { if (!dead && !topReady && tries++ < 6) req("a", { url: at("a.bin"), all: true }); }
  const ix = Promise.resolve(index || fetch(at("index.json")).then(r => { if (!r.ok) throw new Error("city " + r.status); return r.json(); })).then(j => { j.b.forEach(b => hasB.set(b[0] + "-" + b[1], b[2])); j.c.forEach(c => hasC.add(c[0] + "-" + c[1])); box = j.g; areas = j.r || []; rim = j.e; if (G) G.rim(rim); req("g", { url: at("g.bin"), as: "ground", x: box[0], y: box[1], w: box[2] * box[4], h: box[3] * box[4] }); req("w", { url: at("w.bin"), as: "water" }); map.triggerRepaint(); });
  load0();

  const prog = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); gl.attachShader(p, x); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); const u = {}; for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i--;) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); } return { p, u }; };

  function upload(key, t) {
    const vao = gl.createVertexArray(), vb = gl.createBuffer(), eb = gl.createBuffer(), ib = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, eb); gl.bufferData(gl.ARRAY_BUFFER, t.eb, gl.STATIC_DRAW); gl.enableVertexAttribArray(5); gl.vertexAttribPointer(5, 2, gl.UNSIGNED_SHORT, false, 4, 0); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, t.vb, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, t.ib, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.SHORT, false, 16, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 1, gl.UNSIGNED_SHORT, false, 16, 6); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 1, gl.UNSIGNED_SHORT, false, 16, 8); gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 2, gl.UNSIGNED_BYTE, false, 16, 10); gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 2, gl.UNSIGNED_SHORT, false, 16, 12); gl.bindVertexArray(null);
    const s = 1 / 2 ** t.z, size = t.vb.byteLength + t.eb.byteLength + t.ib.byteLength, n = { key, l: key[0], z: t.z, x: t.x, y: t.y, cx: (t.x + 0.5) * s, cy: (t.y + 0.5) * s, vao, vb, eb, ib, size, parts: t.parts.map(p => ({ ...p, f: 0, to: 0 })), used: frame, no: ++upload.n,
      V: new Int16Array(t.vb), I: new Uint32Array(t.ib), at: new Uint32Array(t.at), box: new Int16Array(t.box), H: new Uint16Array(t.H), kind: new Uint8Array(t.kind), ev: new Uint8Array(t.ev), year: new Uint8Array(t.year), use: new Uint8Array(t.use), sel: [-9, -9, -9, -9], sv: -1, h: Math.max(...t.parts.map(p => p.h), 1) };
    N.set(key, n); bytes += size; if (n.l === "a") topReady = true; return n;
  }
  upload.n = 0;
  const drop = n => { gl.deleteVertexArray(n.vao); gl.deleteBuffer(n.vb); gl.deleteBuffer(n.eb); gl.deleteBuffer(n.ib); bytes -= n.size; N.delete(n.key); };

  // the building over a point, highest first
  function find(ll, only) {
    const X = mX(ll[0]), Y = mY(ll[1]); let best = null;
    for (const n of only || N.values()) { const x = (X - n.cx) / MM * 10, y = (n.cy - Y) / MM * 10, half = 0.5 / 2 ** n.z / MM * 10 + 3000; if (Math.abs(x) > half || Math.abs(y) > half) continue;
      for (let k = 0; k < n.H.length; k++) { const b = k * 4; if (x < n.box[b] || x > n.box[b + 2] || y < n.box[b + 1] || y > n.box[b + 3] || !over(n, k, x, y)) continue; const g = (n.l === "c" ? 2e6 : n.l === "b" ? 1e6 : 0) + n.H[k]; if (!best || g > best.g) best = { g, n, id: k, h: n.H[k] / 10 }; } }
    return best;
  }
  function over(n, k, x, y) { const { V, I } = n; for (let t = n.at[k]; t < n.at[k + 1]; t += 3) { const a = I[t] * 8, b = I[t + 1] * 8, c = I[t + 2] * 8, d1 = (V[b] - V[a]) * (y - V[a + 1]) - (V[b + 1] - V[a + 1]) * (x - V[a]), d2 = (V[c] - V[b]) * (y - V[b + 1]) - (V[c + 1] - V[b + 1]) * (x - V[b]), d3 = (V[a] - V[c]) * (y - V[c + 1]) - (V[a + 1] - V[c + 1]) * (x - V[c]); if ((d1 > 0 && d2 > 0 && d3 > 0) || (d1 < 0 && d2 < 0 && d3 < 0)) return true; } return false; }

  // ---- what to draw ----
  let view = null;
  function look(args) {
    const M = args.modelViewProjectionMatrix && args.defaultProjectionData ? args.defaultProjectionData.mainMatrix : args.defaultProjectionData.mainMatrix;
    const c = map.getCenter(), z = map.getZoom(), h = map.getCanvas().clientHeight, p = map.getPitch() * Math.PI / 180, b = map.getBearing() * Math.PI / 180, mpp = C * Math.cos(c.lat * Math.PI / 180) / (512 * 2 ** z), D = 1.5 * h * mpp;
    const X = mX(c.lng), Y = mY(c.lat), eye = [-Math.sin(b) * Math.sin(p) * D, -Math.cos(b) * Math.sin(p) * D, Math.cos(p) * D];
    // metres (tenths) around the centre of the view -> screen
    const near = mul(M, [MM / 10, 0, 0, 0, 0, -MM / 10, 0, 0, 0, 0, MM / 10, 0, X, Y, 0, 1]); view = { M, X, Y, eye, D, z, px: 1.5 * h, rim: 1.5 * h * [3, 4.6, 6.6][q], near, p, b }; return view;
  }
  const offs = n => [(n.cx - view.X) / MM, (view.Y - n.cy) / MM, 0];
  function sees(x, y, r, h) { const m = view.near; let L = 0, R = 0, T = 0, B = 0, F = 0; for (let i = 0; i < 8; i++) { const a = (x + (i & 1 ? r : -r)) * 10, c = (y + (i & 2 ? r : -r)) * 10, e = i & 4 ? h * 10 : 0, X = m[0] * a + m[4] * c + m[8] * e + m[12], Y = m[1] * a + m[5] * c + m[9] * e + m[13], W = m[3] * a + m[7] * c + m[11] * e + m[15]; if (X < -W) L++; if (X > W) R++; if (Y < -W) B++; if (Y > W) T++; if (W <= 0) F++; } return L < 8 && R < 8 && T < 8 && B < 8 && F < 8; }
  const away = (x, y, r) => Math.hypot(Math.max(0, Math.abs(x - view.eye[0]) - r), Math.max(0, Math.abs(y - view.eye[1]) - r), view.eye[2]);
  const RB = 0.5 / 8192 / MM, RC = 0.5 / 32768 / MM;

  function choose(dt) {
    // detail follows size on screen: how many metres one pixel covers at that distance
    const reachC = view.px * [0.42, 0.95, 1.35][q], reachB = view.rim, want = [], show = new Map(), on = view.z >= minZ; reach = view.px * [0.9, 1.5, 2.1][q]; for (const m of [G.G, G.T]) for (const n of m.values()) n.on = false;
    if (box && !G.over("g") && !ask.size && !ready.length) want.push([1e5, "g", { url: at("g.bin"), as: "ground", x: box[0], y: box[1], w: box[2] * box[4], h: box[3] * box[4] }]); if (box && !G.lake("w") && !ask.size && !ready.length) want.push([1e5, "w", { url: at("w.bin"), as: "water" }]);
    // the areas outside Toronto: their towers, ground overview and water come when the view gets near, after everything that is on screen
    if (on && topReady) for (const a of areas) { const [x0, y0, x1, y1] = a.b, c = v => v / 8192, dx = Math.max(c(x0) - view.X, 0, view.X - c(x1 + 1)), dy = Math.max(c(y0) - view.Y, 0, view.Y - c(y1 + 1)), d = Math.hypot(dx, dy) / MM, near = d < (phone ? 9e3 : 22e3); if (!near && d > view.eye[2] * 1.2) continue; const u = "r/" + a.n + "-"; // from high up only the ground of a far area can be seen
      if (!a.top && near) want.push([5e4 + d, "ra/" + a.n, { url: at(u + "a.bin"), all: true }]); if (a.g && !G.over("rg/" + a.n)) want.push([(d ? 5e4 : 4e3) + d, "rg/" + a.n, { url: at(u + "g.bin"), as: "ground", x: a.g[0], y: a.g[1], w: a.g[2] * a.g[4], h: a.g[3] * a.g[4] }]); if (a.w && !G.lake("rw/" + a.n)) want.push([5e4 + d, "rw/" + a.n, { url: at(u + "w.bin"), as: "water" }]); }
    if (on) for (const [k, h] of hasB) {
      const [bx, by] = k.split("-").map(Number), x = ((bx + 0.5) / 8192 - view.X) / MM, y = (view.Y - (by + 0.5) / 8192) / MM; if (!sees(x, y, RB * 1.08, h)) continue;
      const a = N.get("a/" + k), d = away(x, y, RB); let b = null;
      if (d < reachB) { b = N.get("b/" + k); if (!b) want.push([d, "b/" + k, { url: at("13/" + k + ".bin"), z: 13, x: bx, y: by }]); else b.used = frame; }
      if (!b) { if (a) show.set(a, null); const o = N.get("b/" + k); if (o && !a) show.set(o, null); }
      else { const cells = new Set(); show.set(b, cells); }
      { const t = G.T.get(k), l = G.G.get(k); if (d < reach * 8) { if (t) { t.on = true; t.used = frame; } else want.push([d * 1.1 + 200, "t/" + k, { url: at("t/" + k + ".bin"), as: "trees", x: bx, y: by }]); } if (d < view.px * [2, 3.4, 4.6][q]) { if (l) { l.on = true; l.used = frame; } else want.push([d * 0.9, "g/" + k, { url: at("g/" + k + ".bin"), as: "ground", x: bx, y: by, w: 1024, h: 1024 }]); } }
      if (d < reachC) for (let i = 0; i < 16; i++) { const cx = bx * 4 + (i & 3), cy = by * 4 + (i >> 2), ck = cx + "-" + cy; if (!hasC.has(ck)) continue; const X = ((cx + 0.5) / 32768 - view.X) / MM, Y = (view.Y - (cy + 0.5) / 32768) / MM, e = away(X, Y, RC); if (e > reachC || !sees(X, Y, RC * 1.25, h)) continue; const c = N.get("c/" + ck); if (c) { c.used = frame; show.set(c, null); if (b) show.get(b).add(i); } else want.push([e * 0.8, "c/" + ck, { url: at("15/" + ck + ".bin"), z: 15, x: cx, y: cy }]); }
    }
    // fades. A level leaves only as its replacement arrives, so the ground is never bare
    let moving = false; const v = dt / 0.42;
    for (const n of N.values()) { const s = show.has(n), cells = show.get(n); n.live = false; for (const p of n.parts) { p.to = s && !(cells && cells.has(p.cell)) ? 1 : 0; if (n.l === "a" && !s && !on) p.to = 0; const f = p.f; if (p.to !== f) p.f = clamp(f + (p.to > f ? v : -v), 0, 1); if (n.fresh && topFast) p.f = p.to; if (p.f !== f) moving = true; if (p.f > 0) n.live = true; } n.fresh = false; if (n.live) n.used = frame; }
    fetchMore(want); return moving;
  }
  let topFast = false;
  function fetchMore(want) {
    if (ahead && performance.now() < ahead.until) { const X = ahead.X * 32768, Y = ahead.Y * 32768, x0 = Math.floor(X), y0 = Math.floor(Y), bk = (x0 >> 2) + "-" + (y0 >> 2); if (hasB.has(bk) && !N.has("b/" + bk)) want.push([0, "b/" + bk, { url: at("13/" + bk + ".bin"), z: 13, x: x0 >> 2, y: y0 >> 2 }]); if (ahead.z > 14) for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const k = (x0 + i) + "-" + (y0 + j); if (hasC.has(k) && !N.has("c/" + k)) want.push([Math.abs(i) + Math.abs(j), "c/" + k, { url: at("15/" + k + ".bin"), z: 15, x: x0 + i, y: y0 + j }]); } }
    want.sort((a, b) => a[0] - b[0]); const keys = new Set(want.map(w => w[1])), t = performance.now();
    for (const [id, r] of ask) if (!r.all && r.key.length > 1 && !keys.has(r.key)) { worker.postMessage({ drop: id }); ask.delete(id); }
    const busy = new Set([...ask.values()].map(r => r.key)); for (const r of ready) busy.add(r[0]);
    for (const [, k, o] of want) { if (ask.size >= 8) break; if (busy.has(k)) continue; const f = fails.get(k); if (f && (f.n > 4 || t - f.t < 700 * 2 ** f.n)) continue; busy.add(k); req(k, o); }
    if (fails.size) { clearTimeout(fetchMore.t); fetchMore.t = setTimeout(() => map.triggerRepaint(), 1500); }
    for (const m of [G.G, G.T]) for (const [k, n] of m) if (!n.on && !n.f && frame - n.used > 900) G.drop(m, k);
    if (bytes + G.bytes > LIM()) for (const [used, out] of [...[...N.values()].filter(n => n.l !== "a" && !n.live && frame - n.used > 30).map(n => [n.used, () => drop(n)]), ...[G.G, G.T].flatMap(m => [...m].filter(([, n]) => !n.on && !n.f && frame - n.used > 30).map(([k, n]) => [n.used, () => G.drop(m, k)]))].sort((a, b) => a[0] - b[0])) { if (bytes + G.bytes < LIM() * 0.85) break; out(); }
  }

  // ---- sun and shadows ----
  const sunDir = () => { const [a, e] = A.sun.map(x => x * Math.PI / 180); return [Math.sin(a) * Math.cos(e), Math.cos(a) * Math.cos(e), Math.sin(e)]; };
  function shadows() {
    const S = q === 2 ? 2048 : 1024, k = sm(12.9, 13.9, view.z); if (q === 0 || k === 0 || view.z < minZ) { shadow && (shadow.on = 0); return; }
    if (!shadow || shadow.S !== S) { if (shadow) { gl.deleteTexture(shadow.tx); gl.deleteFramebuffer(shadow.fb); } const tx = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tx); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, S, S); for (const [a, b] of [[gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b); const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, tx, 0); gl.drawBuffers([gl.NONE]); shadow = { S, tx, fb, r: 0, t: 0 }; }
    // the lit square covers what is in front of the camera; it is redrawn only when the view leaves it
    const r = clamp(view.D * 1.25, 420, 5200), f = r * 0.35 * Math.sin(view.p), X = view.X + Math.sin(view.b) * f * MM, Y = view.Y - Math.cos(view.b) * f * MM, s = shadow, moved = s.r ? Math.hypot(X - s.X, Y - s.Y) / MM / s.r : 9, set = [...N.values()].filter(n => n.live).map(n => n.no + ":" + n.parts.map(p => p.f > 0.5 ? 1 : 0).join("")).join(), now = performance.now();
    if (moved > 0.16 || r / s.r > 1.22 || r / s.r < 0.72 || s.air !== A || (set !== s.set && now - s.t > (map.isMoving() ? 320 : 120))) {
      const d = sunDir(), rt = [d[1], -d[0], 0], l = Math.hypot(rt[0], rt[1]); rt[0] /= l; rt[1] /= l; const up = [d[1] * rt[2] - d[2] * rt[1], d[2] * rt[0] - d[0] * rt[2], d[0] * rt[1] - d[1] * rt[0]], R = r * 1.05, Zr = R * 2 + 1400;
      Object.assign(s, { X, Y, r, set, t: now, air: A, texel: 1 / S, m: [rt[0] / R, up[0] / R, -d[0] / Zr, 0, rt[1] / R, up[1] / R, -d[1] / Zr, 0, rt[2] / R, up[2] / R, -d[2] / Zr, 0, 0, 0, 0, 1] });
      gl.bindFramebuffer(gl.FRAMEBUFFER, s.fb); gl.viewport(0, 0, S, S); gl.disable(gl.SCISSOR_TEST); gl.disable(gl.STENCIL_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.depthRange(0, 1); gl.clearDepth(1); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.6, 3); gl.useProgram(P.d.p);
      for (const n of N.values()) { if (!n.live) continue; const x = (n.cx - X) / MM, y = (Y - n.cy) / MM, rr = 0.5 / 2 ** n.z / MM; if (Math.abs(x) > rr + r * 1.5 || Math.abs(y) > rr + r * 1.5) continue; gl.uniformMatrix4fv(P.d.u.m, false, Float32Array.from(mul(s.m, [0.1, 0, 0, 0, 0, 0.1, 0, 0, 0, 0, 0.1, 0, x, y, 0, 1]))); gl.bindVertexArray(n.vao); draw(n, p => p.f > 0.5); }
      if (r < 4200) { const ox = (X - view.X) / MM, oy = (view.Y - Y) / MM; G.trees(view, A, d, reach * 0.8, sees, 0, null, 1, stats, { m: Float32Array.from(mul(s.m, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -ox, -oy, 0, 1])), x: ox, y: oy, r: r * 1.35 }); }
      gl.bindVertexArray(null); gl.disable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(0, 0); stats.shadows = (stats.shadows || 0) + 1;
    } else if (set !== s.set) map.triggerRepaint();
    s.on = k;
  }
  // neighbouring parts share a draw call
  function draw(n, ok) { let a = -1, c = 0; for (const p of n.parts) { if (ok(p)) { if (a < 0) { a = p.first; c = p.count; } else c += p.count; } else if (a >= 0) { gl.drawElements(gl.TRIANGLES, c, gl.UNSIGNED_INT, a * 4); stats.calls++; stats.tris += c / 3; a = -1; } } if (a >= 0) { gl.drawElements(gl.TRIANGLES, c, gl.UNSIGNED_INT, a * 4); stats.calls++; stats.tris += c / 3; } }

  let last = 0, slow = 0, fast = 0, ups = 0, tick = 0, ratio = 0;
  // how long the graphics card needs for the buildings and trees, sampled now and then. null where the browser does not say
  let timer = null, probe = null, load = null;
  function timed(run) {
    if (probe && gl.getQueryParameter(probe, gl.QUERY_RESULT_AVAILABLE)) { if (!gl.getParameter(timer.GPU_DISJOINT_EXT)) { const ms = gl.getQueryParameter(probe, gl.QUERY_RESULT) / 1e6; load = load === null ? ms : load * 0.7 + ms * 0.3; } gl.deleteQuery(probe); probe = null; }
    const go = timer && !probe && frame % 5 === 0 && !gl.getQuery(timer.TIME_ELAPSED_EXT, gl.CURRENT_QUERY); if (go) { probe = gl.createQuery(); gl.beginQuery(timer.TIME_ELAPSED_EXT, probe); } run(); if (go) gl.endQuery(timer.TIME_ELAPSED_EXT);
  }
  function pace(dt) { // give up some reach before giving up smoothness, and take it back once the map runs smoothly for a while
    if (!map.isMoving() || dt > 200) return; ratio ||= map.getPixelRatio(); if (dt > 26 && (load === null || load > 8)) { slow++; fast = Math.max(0, fast - 8); } else { slow = Math.max(0, slow - 0.5); fast++; }
    const to = slow > 26 && q > 0 ? q - 1 : fast > 300 && (load === null || load < 5) && q < (phone ? 1 : 2) && ups < 2 ? q + 1 : q; if (to === q) return;
    if (to > q) ups++; why = to > q ? "smooth again" : "slow frames"; q = to; slow = fast = 0; map.setPixelRatio(Math.max(1, Math.min(ratio, [1, 1.5, 9][q]))); }

  const layer = {
    id: "city", type: "custom", renderingMode: "3d",
    onAdd(_, g) { gl = g; P = { c: prog(VS, FS), f: prog(VS, FS.replace("\n", "\n#define CUT\n")), l: prog(VS, FS.replace("\n", "\n#define CUT\n#define LOW\n")), n: prog(VS, FS.replace("\n", "\n#define LOW\n")), d: prog(DVS, DFS), g: prog(GVS, GFS), p: prog(PVS, PFS) }; const v = gl.createVertexArray(), b = gl.createBuffer(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null); P.quad = v; ST = gl.createTexture(); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, ST); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, 6, 256, 0, gl.RGBA, gl.FLOAT, table()); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST); gl.activeTexture(gl.TEXTURE0); G = land(gl, prog, mul, v); G.rim(rim); K_ = marker(gl, prog); if (mk) stand();
      timer = gl.getExtension("EXT_disjoint_timer_query_webgl2");
      // built-in and software graphics start lighter; pace() raises them if they cope
      const x = gl.getExtension("WEBGL_debug_renderer_info"), card = x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : ""; if (/swiftshader|llvmpipe|basic render/i.test(card)) q = 0; else if (/intel(?!.*arc)|mali|adreno|powervr|videocore/i.test(card)) q = 1; },
    onRemove() { dead = true; worker.terminate(); for (const n of [...N.values()]) drop(n); },
    prerender(_, args) {
      const t = performance.now(), dt = Math.min(100, t - last); pace(t - last); last = t; frame++; stats.calls = stats.tris = stats.trees = 0; look(args); tick = dt / 1000;
      let room = 5e6, came = false; while (ready.length && room > 0) { const [k, d] = ready.shift(); came = true; if (d.as) { const far = k.length === 1 || k[0] === "r", id = far ? k : k.slice(2); if (!(d.as === "ground" ? G.G : G.T).has(id)) G.add(id, d, k === "g" ? box : k.startsWith("rg/") ? areas.find(a => a.n === k.slice(3)).g : null); room -= (d.px || d.vb).byteLength; continue; } if (N.has(k)) continue; upload(k, d).fresh = true; room -= d.vb.byteLength + d.ib.byteLength; }
      const m = choose(dt / 1000); shadows(); stats.calls0 = stats.calls; stats.tris0 = stats.tris; stats.calls = stats.tris = 0; if (m || ready.length) map.triggerRepaint(); if (came && mk) stand(); if (came || m !== layer.m) say(); layer.m = m;
    },
    render(_, args) { if (view && view.z >= minZ) timed(() => layer.paint(args)); },
    paint(args) {
      look(args); const s = shadow, on = s && s.on ? s.on : 0, dir = sunDir(); let S = null;
      gl.disable(gl.CULL_FACE); gl.disable(gl.STENCIL_TEST); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
      if (on) S = Float32Array.from(mul(s.m, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, (view.X - s.X) / MM, (s.Y - view.Y) / MM, 0, 1])); // view metres -> light
      const air = u => { gl.uniform3fv(u.haze, A.haze); gl.uniform3fv(u.hazeS, A.hazeS); gl.uniform2f(u.fog, view.D * 1.7, 0.16 / view.D); gl.uniform3fv(u.sun, dir); gl.uniform3fv(u.eye, view.eye); };
      { // shadows and haze on the ground, one large square
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, on ? s.tx : null); gl.bindSampler?.(0, null); gl.useProgram(P.g.p); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); const u = P.g.u; air(u); gl.uniform3fv(u.dark, A.dark || [0.03, 0.04, 0.07]); gl.uniformMatrix4fv(u.m, false, Float32Array.from(view.near)); gl.uniformMatrix4fv(u.sm, false, S || new Float32Array(16)); gl.uniform4f(u.r, 0, 0, Math.min(60000, view.D * 30), 0); gl.uniform1f(u.a, A.shade * on * al); gl.uniform1f(u.texel, on ? s.texel : 0); gl.uniform1i(u.sh, 0); gl.bindVertexArray(P.quad); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      if (al < 1) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); } else gl.disable(gl.BLEND); gl.depthMask(true); if (!on) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, s ? s.tx : null); }
      const use = p => { const u = p.u; gl.useProgram(p.p); gl.uniform1f(u.al, al); air(u); for (const k of ["sunC", "sky", "gnd"]) gl.uniform3fv(u[k], A[k]); gl.uniform3fv(u.glassC, A.glass); gl.uniform1f(u.lit, A.lit); gl.uniform1f(u.gain, A.gain); gl.uniform1f(u.tint, tint); gl.uniform1f(u.shOn, on); gl.uniform1f(u.texel, on ? s.texel : 0); gl.uniform1i(u.sh, 0); gl.uniform1i(u.st, 1); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, ST); gl.activeTexture(gl.TEXTURE0); gl.uniformMatrix4fv(u.sm, false, S || new Float32Array(16)); return u; };
      const list = [...N.values()].filter(n => n.live).map(n => { const o = offs(n); return [Math.hypot(o[0] - view.eye[0], o[1] - view.eye[1]), n, o]; }).sort((a, b) => a[0] - b[0]);
      // whole tiles first, nearest first, so the card can skip what they hide. Only tiles that are fading pay for cutting pixels
      const cut = ([d, n]) => n.parts.some(p => p.f > 0 && p.f < 1) || (n.l === "b" && Math.hypot(d + RB * 1.5, view.eye[2]) > view.rim * 0.6);
      for (const c of [false, true]) { const some = list.filter(l => cut(l) === c); if (!some.length) continue; const u = use(q ? c ? P.f : P.c : c ? P.l : P.n);
      for (const [, n, o] of some) { gl.uniformMatrix4fv(u.m, false, Float32Array.from(mul(view.M, [MM / 10, 0, 0, 0, 0, -MM / 10, 0, 0, 0, 0, MM / 10, 0, n.cx, n.cy, 0, 1]))); gl.uniform3fv(u.off, o); gl.uniform1f(u.rim, n.l === "b" ? view.rim : 0);
        if (n.sv !== selV) { n.sv = selV; n.sel = (sel || []).flatMap(p => { const f = find(p, [n]); return f ? [f.id] : []; }).filter((x, i, a) => a.indexOf(x) === i).slice(0, 4); while (n.sel.length < 4) n.sel.push(-9); } gl.uniform4fv(u.sel, n.sel); gl.bindVertexArray(n.vao); gl.uniform2f(u.fade, 1, 1); draw(n, p => p.f >= 1);
        for (const p of n.parts) if (p.f > 0 && p.f < 1) { gl.uniform2f(u.fade, p.to ? p.f : 1 - p.f, p.to ? 1 : -1); draw(n, r => r === p); } } }
      G.trees(view, A, dir, reach, sees, on, S, al, stats); gl.bindVertexArray(null); stats.nodes = list.length;
    },
  };

  // ---- the outline of a selected station ----
  // f: a record from data/footprints.json. Its buildings are also coloured, but only those that are the station: a tower standing
  // over an entrance is larger than the mapped station, so it is left alone
  function mark(f) {
    if (!f) { mk = null; K_ && K_.set(null); map.triggerRepaint(); return; }
    const kx = Math.cos(f.c[1] * Math.PI / 180) * 0.11132, ky = 0.111132, un = r => { const o = []; for (let i = 0; i < r.length; i += 2) o.push([r[i] * kx, r[i + 1] * ky]); return o; }, ll = p => [f.c[0] + p[0] / kx / 1e6, f.c[1] + p[1] / ky / 1e6];
    mk = { c: f.c, s: f.s.map(x => { const r = un(x.r), xs = r.map(p => p[0]), ys = r.map(p => p[1]), b = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], pts = []; for (let i = 0; i < 7; i++) for (let j = 0; j < 7; j++) { const p = [b[0] + (b[2] - b[0]) * (i + 0.5) / 7, b[1] + (b[3] - b[1]) * (j + 0.5) / 7]; if (inside(p, r)) pts.push(ll(p)); } return { r, b, pts, top: 0 }; }), p: f.p.map(x => un(x.r)), u: f.u.map(x => un(x.r)), e: f.e.map(e => [e[0] * kx, e[1] * ky]) }; stand();
  }
  const inside = (p, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > p[1]) !== (r[j][1] > p[1]) && p[0] < (r[j][0] - r[i][0]) * (p[1] - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
  // how much of a building lies inside a mapped shape, from a grid of points on it
  function share(f, r, X0, Y0) { const b = f.id * 4, B = f.n.box, ox = (f.n.cx - X0) / MM, oy = (Y0 - f.n.cy) / MM; let on = 0, all = 0; for (let i = 0; i < 14; i++) for (let j = 0; j < 14; j++) { const x = B[b] + (B[b + 2] - B[b]) * (i + 0.5) / 14, y = B[b + 1] + (B[b + 3] - B[b + 1]) * (j + 0.5) / 14; if (!over(f.n, f.id, x, y)) continue; all++; if (inside([ox + x / 10, oy + y / 10], r)) on++; } return all ? on / all : 0; }
  // how tall is what stands on each shape? Asked again as finer models arrive
  function stand() {
    const pick = [], X0 = mX(mk.c[0]), Y0 = mY(mk.c[1]);
    for (const s of mk.s) { const hs = new Map(); for (const p of s.pts) { const f = find(p); if (!f) continue; const k = f.n.key + f.id; if (!hs.has(k)) hs.set(k, { c: 0, h: f.h, p, ok: share(f, s.r, X0, Y0) >= 0.4 }); hs.get(k).c++; }
      const l = [...hs.values()].filter(v => v.ok).sort((a, b) => b.c - a.c); s.top = l.length ? l[0].h : 0; pick.push(...l.slice(0, 4).map(v => v.p)); }
    sel = pick.length ? pick : null; selV++; if (K_) K_.set(mk); map.triggerRepaint();
  }
  const marks = { id: "city-mark", type: "custom", renderingMode: "3d", onAdd() {}, render(_, args) { if (!K_ || !K_.on || !mk || gl.isContextLost()) return; look(args); const X = mX(mk.c[0]), Y = mY(mk.c[1]), cv = map.getCanvas(); K_.draw(Float32Array.from(mul(view.M, [MM, 0, 0, 0, 0, -MM, 0, 0, 0, 0, MM, 0, X, Y, 0, 1])), [view.eye[0] - (X - view.X) / MM, view.eye[1] - (view.Y - Y) / MM, view.eye[2]], cv.clientWidth, cv.clientHeight, clamp(1.6 + (view.z - 12) * 0.45, 1.6, 3.4), A.lit > 0.6); } };

  // flat things under the streets
  const under2d = { id: "city-ground", type: "custom", renderingMode: "2d", onAdd() {}, render(_, args) { if (!G || !view || gl.isContextLost()) return; look(args); if (G.ground(view, A, sunDir(), reach || 1, tick)) map.triggerRepaint(); } };
  const lake = { id: "city-water", type: "custom", renderingMode: "2d", onAdd() {}, render(_, args) { if (!G || !view) return; look(args); G.water(view, A, sunDir()); } };

  // could this tile cover a point on the screen?
  function under(n, x, y) { const m = view.near, [a, b] = offs(n), r = 0.5 / 2 ** n.z / MM * 1.15; let X0 = 9, X1 = -9, Y0 = 9, Y1 = -9; for (let i = 0; i < 8; i++) { const c = (a + (i & 1 ? r : -r)) * 10, e = (b + (i & 2 ? r : -r)) * 10, g = i & 4 ? n.h * 10 : 0, W = m[3] * c + m[7] * e + m[11] * g + m[15]; if (W <= 0) return true; const X = (m[0] * c + m[4] * e + m[8] * g + m[12]) / W, Y = (m[1] * c + m[5] * e + m[9] * g + m[13]) / W; X0 = Math.min(X0, X); X1 = Math.max(X1, X); Y0 = Math.min(Y0, Y); Y1 = Math.max(Y1, Y); } return x >= X0 && x <= X1 && y >= Y0 && y <= Y1; }
  // what is under a point on the screen: one pixel, drawn with ids
  function pick(pt) {
    if (!view || !P.p || view.z < Math.max(minZ, 11.5)) return null; if (!pick.fb) { pick.fb = gl.createFramebuffer(); const t = gl.createTexture(), d = gl.createRenderbuffer(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, 1, 1); gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, 1, 1); gl.bindFramebuffer(gl.FRAMEBUFFER, pick.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d); }
    const cv = map.getCanvas(), W = cv.clientWidth, H = cv.clientHeight, x = pt.x / W * 2 - 1, y = 1 - pt.y / H * 2, T = [W, 0, 0, 0, 0, H, 0, 0, 0, 0, 1, 0, -x * W, -y * H, 0, 1]; const keep = gl.getParameter(gl.FRAMEBUFFER_BINDING), vp = gl.getParameter(gl.VIEWPORT);
    gl.bindFramebuffer(gl.FRAMEBUFFER, pick.fb); gl.viewport(0, 0, 1, 1); gl.disable(gl.SCISSOR_TEST); gl.disable(gl.STENCIL_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.colorMask(true, true, true, true); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.depthRange(0, 1); gl.clearColor(0, 0, 0, 0); gl.clearDepth(1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.useProgram(P.p.p); const by = [];
    for (const n of N.values()) if (n.live && under(n, x, y)) { const m = mul(T, mul(view.M, [MM / 10, 0, 0, 0, 0, -MM / 10, 0, 0, 0, 0, MM / 10, 0, n.cx, n.cy, 0, 1])); gl.uniformMatrix4fv(P.p.u.m, false, Float32Array.from(m)); gl.uniform1f(P.p.u.t, by.length); by.push(n); gl.bindVertexArray(n.vao); draw(n, p => p.f > 0.5); }
    gl.bindVertexArray(null); const o = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, o); gl.bindFramebuffer(gl.FRAMEBUFFER, keep); gl.viewport(...vp); map.painter?.context?.setDirty?.(); if (!o[3]) return null;
    const n = by[o[2] + (o[3] - 1) * 256], id = o[0] + o[1] * 256; if (!n) return null;
    return describe(n, id);
  }
  // one building: height, middle, a test for points on it, and a point surely on it
  function describe(n, id) { const b = id * 4, e = n.ev[id], X = n.cx + (n.box[b] + n.box[b + 2]) / 20 * MM, Y = n.cy - (n.box[b + 1] + n.box[b + 3]) / 20 * MM; return { h: Math.round(n.H[id] / 10), style: n.kind[id], use: n.use[id] & 15, status: n.use[id] >> 4, useBy: e & 7, look: e >> 3 & 3, year: n.year[id] ? 1800 + n.year[id] : 0, yearBy: e >> 5, ll: [(X - 0.5) * 360, Math.atan(Math.sinh(Math.PI * (1 - 2 * Y))) * 180 / Math.PI], has: l => over(n, id, (mX(l[0]) - n.cx) / MM * 10, (n.cy - mY(l[1])) / MM * 10), inner: insideOf(n, id),
    // points spread over the building's floor plan, to measure how much of it lies inside another shape
    spread: () => { const B = n.box, o = []; for (let i = 0; i < 14; i++) for (let j = 0; j < 14; j++) { const x = B[b] + (B[b + 2] - B[b]) * (i + 0.5) / 14, y = B[b + 1] + (B[b + 3] - B[b + 1]) * (j + 0.5) / 14; if (over(n, id, x, y)) o.push([(n.cx + x / 10 * MM - 0.5) * 360, Math.atan(Math.sinh(Math.PI * (1 - 2 * (n.cy - y / 10 * MM)))) * 180 / Math.PI]); } return o; } }; }
  // a point surely on this building, to keep it selected across levels of detail
  function insideOf(n, k) { let best = 0, r = null; for (let t = n.at[k]; t < n.at[k + 1]; t += 3) { const a = n.I[t] * 8, b = n.I[t + 1] * 8, c = n.I[t + 2] * 8, V = n.V, s = Math.abs((V[b] - V[a]) * (V[c + 1] - V[a + 1]) - (V[c] - V[a]) * (V[b + 1] - V[a + 1])); if (s > best) { best = s; r = [(V[a] + V[b] + V[c]) / 3, (V[a + 1] + V[b + 1] + V[c + 1]) / 3]; } } if (!r) return null; const X = n.cx + r[0] / 10 * MM, Y = n.cy - r[1] / 10 * MM; return [(X - 0.5) * 360, Math.atan(Math.sinh(Math.PI * (1 - 2 * Y))) * 180 / Math.PI]; }

  return { covers: ll => ix.then(() => hasB.has(Math.floor(mX(ll[0]) * 8192) + "-" + Math.floor(mY(ll[1]) * 8192))), layer, under: under2d, lake, marks, mark, pick, find: ll => find(ll), at(ll) { const f = find(ll); return f && describe(f.n, f.id); }, get marked() { return mk && mk.s.map(s => s.top); }, select(ll) { if (mk) mark(null); sel = ll && [ll]; selV++; map.triggerRepaint(); }, heights(v) { tint = v ? 1 : 0; map.triggerRepaint(); }, light(k) { A = AIR[k]; map.triggerRepaint(); }, alpha(v) { al = v; map.triggerRepaint(); },
    tallest(ll, r) { let h = 0; const X = mX(ll[0]), Y = mY(ll[1]); for (const n of N.values()) if (n.l !== "a") for (let k = 0; k < n.H.length; k++) if (n.H[k] > h * 10 && n.use[k] >> 4 !== 1) { const b = k * 4, x = (n.cx - X) / MM + (n.box[b] + n.box[b + 2]) / 20, y = (Y - n.cy) / MM + (n.box[b + 1] + n.box[b + 3]) / 20; if (Math.hypot(x, y) <= r) h = n.H[k] / 10; } return Math.round(h); },
    floor(z) { minZ = z; map.triggerRepaint(); },
    ahead(ll, z, ms) { ahead = { X: mX(ll[0]), Y: mY(ll[1]), z, until: performance.now() + ms + 800 }; map.triggerRepaint(); }, onload(f) { listeners.push(f); }, index: ix,
    retry() { fails.clear(); tries = 0; load0(); map.triggerRepaint(); }, get stats() { return { ...stats, mb: +((bytes + (G ? G.bytes : 0)) / 1048576).toFixed(1), quality: q, why, waiting: ask.size + ready.length, loaded: N.size, failed: fails.size }; }, set quality(v) { q = v; map.triggerRepaint(); } };
}
