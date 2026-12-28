// Toronto's buildings as one WebGL layer inside MapLibre. Real shapes from the City's 2026 3D model, in three levels
// of detail that dissolve into each other: a = tall and large buildings, always in memory; b = every building, plain;
// c = every building with its roof. The map underneath keeps the streets, water, parks, transit and labels.
const C = 40075016.685578488, K = Math.cos(43.7 * Math.PI / 180), MM = 1 / (C * K); // one metre in the map's 0..1 square
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), sm = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const mX = lng => lng / 360 + 0.5, mY = lat => 0.5 - Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360)) / (2 * Math.PI);

// light and air for the three times of day. sun: [compass bearing, height] in degrees
export const AIR = {
  day: { sun: [222, 42], sunC: [1.02, 0.96, 0.86], sky: [0.72, 0.77, 0.83], gnd: [0.62, 0.6, 0.56], haze: [0.875, 0.906, 0.922], glass: [0.6, 0.74, 0.86], shade: 0.36, lit: 0, gain: 1 },
  dusk: { sun: [262, 21], sunC: [1.12, 0.72, 0.48], sky: [0.66, 0.6, 0.7], gnd: [0.56, 0.48, 0.48], haze: [0.87, 0.71, 0.61], glass: [0.8, 0.64, 0.62], shade: 0.27, lit: 0.45, gain: 0.95 },
  night: { sun: [205, 48], sunC: [0.17, 0.2, 0.29], sky: [0.17, 0.2, 0.28], gnd: [0.14, 0.14, 0.16], haze: [0.1, 0.135, 0.2], glass: [0.12, 0.16, 0.24], shade: 0.3, lit: 1, gain: 0.95 },
};

const VS = `#version 300 es
precision highp float;layout(location=0) in vec3 p;layout(location=1) in float h;layout(location=2) in float id;layout(location=3) in vec2 k;
uniform mat4 m,sm;uniform vec3 off;out vec3 w,q;out vec4 sc;flat out vec3 b;flat out float bid;
void main(){q=p*.1;w=q+off;b=vec3(h*.1,k);bid=id;sc=sm*vec4(w,1.);gl_Position=m*vec4(p,1.);}`;
const FS = `#version 300 es
precision highp float;precision highp sampler2DShadow;in vec3 w,q;in vec4 sc;flat in vec3 b;flat in float bid;out vec4 o;
uniform vec3 eye,sun,sunC,sky,gnd,haze,glassC;uniform float al,lit,gain,shOn,sel,near,texel;uniform vec2 fade,fog;uniform float rim;uniform sampler2DShadow sh;
float hs(vec2 x){return fract(sin(dot(x,vec2(127.1,311.7)))*43758.5453);}
float bay(vec2 f){ivec2 i=ivec2(f)&7;int x=i.x^i.y,r=0;r=((x&1)<<5)|((i.y&1)<<4)|((x&2)<<2)|((i.y&2)<<1)|((x&4)>>1)|((i.y&4)>>2);return(float(r)+.5)/64.;}
// share of a repeating strip that is window, averaged over the pixel: far walls settle to an even tone instead of shimmering
float I(float x,float a){return floor(x)*a+min(fract(x),a);}
float strip(float x,float a,float f){f=max(f,.001);return clamp((I(x+f*.5,a)-I(x-f*.5,a))/f,0.,1.);}
float shade(vec3 n){if(shOn<=0.)return 1.;vec3 c=sc.xyz/sc.w*.5+.5;vec2 e=abs(c.xy-.5);float edge=1.-smoothstep(.43,.495,max(e.x,e.y));if(edge<=0.||c.z>1.)return 1.;
 float z=c.z-texel*.9,s=0.;s+=texture(sh,vec3(c.xy+vec2(-.7,-.3)*texel,z));s+=texture(sh,vec3(c.xy+vec2(.3,-.7)*texel,z));s+=texture(sh,vec3(c.xy+vec2(.7,.3)*texel,z));s+=texture(sh,vec3(c.xy+vec2(-.3,.7)*texel,z));return mix(1.,s*.25,edge*shOn);}
void main(){
 if(fade.x<1.){float t=bay(gl_FragCoord.xy);if(fade.y>0.?t>=fade.x:t<fade.x)discard;}
 vec3 v=eye-w;float d=length(v);v/=d;if(rim>0.&&b.y<.5&&bay(gl_FragCoord.xy+3.)<smoothstep(rim*.62,rim*.97,d))discard; // small houses thin out before the last tile ends
 vec3 n=normalize(cross(dFdx(w),dFdy(w)));if(dot(n,v)<0.)n=-n;
 float H=b.x,kd=b.y,s=b.z/255.,s2=fract(s*17.31),s3=fract(s*53.7);bool roof=n.z>.35;vec3 c;float gl=0.,win=0.,spec=0.;vec2 cell=vec2(0.);
 if(roof){
  if(kd<.5)c=mix(mix(vec3(.36,.35,.35),vec3(.44,.39,.35),s),vec3(.3,.29,.3),step(.72,s2));
  else c=mix(vec3(.62,.61,.59),vec3(.74,.735,.72),s)*mix(1.,.8,step(.8,s2));
  if(kd==5.)c=vec3(.88,.885,.89);if(kd==6.)c=vec3(.42,.47,.43)*mix(1.,1.25,s);if(kd==4.)c=vec3(.7,.69,.67);if(kd==12.)c=vec3(.38,.27,.24);
 }else{
  vec2 t=normalize(vec2(-n.y,n.x)+1e-5);float u=dot(q.xy,t),z=q.z,fu=fwidth(u),fz=fwidth(z),wu=.5,wz=.5,pu=3.,pz=3.3;vec3 wall;
  if(kd<.5){wall=s<.42?mix(vec3(.52,.33,.27),vec3(.6,.42,.34),s2):s<.68?vec3(.68,.6,.5):s<.86?vec3(.77,.755,.725):vec3(.52,.5,.48);pu=3.6;pz=3.;wu=.3;wz=.42;}
  else if(kd<1.5){wall=mix(vec3(.63,.605,.57),vec3(.72,.71,.69),s2);if(s>.75)wall=vec3(.56,.41,.34);pu=5.;pz=4.2;wu=.42;wz=.38;}
  else if(kd<2.5){wall=s<.34?mix(vec3(.55,.38,.31),vec3(.63,.48,.4),s2):s<.7?mix(vec3(.72,.69,.64),vec3(.8,.785,.76),s2):vec3(.6,.6,.6);pu=3.4;pz=3.1;wu=.52;wz=.52;}
  else if(kd<3.5){if(s<.58){gl=1.;wall=mix(vec3(.5,.55,.59),vec3(.62,.655,.67),s2);pu=1.6;pz=3.6;wu=.86;wz=.8;}else{wall=mix(vec3(.72,.7,.66),vec3(.84,.83,.81),s2);if(s3>.75)wall=vec3(.6,.53,.47);pu=4.4;pz=2.95;wu=.66;wz=.62;}}
  else if(kd==4.){wall=vec3(.72,.705,.68);pu=1e4;wu=0.;}
  else if(kd==5.){wall=vec3(.78,.775,.76);pu=9.;pz=7.;wu=.3;wz=.3;}
  else if(kd==6.){wall=mix(vec3(.74,.69,.59),vec3(.68,.62,.53),s2);pu=4.2;pz=5.;wu=.34;wz=.52;}
  else if(kd==7.){gl=1.;wall=vec3(.72,.55,.26);pu=1.5;pz=3.6;wu=.92;wz=.86;}
  else if(kd==8.){gl=.6;wall=vec3(.13,.125,.12);pu=1.5;pz=3.65;wu=.7;wz=.6;}
  else if(kd==9.){wall=vec3(.9,.895,.88);pu=3.;pz=3.9;wu=.5;wz=.55;}
  else if(kd==10.){wall=vec3(.5,.28,.24);pu=2.4;pz=3.9;wu=.5;wz=.5;}
  else if(kd==11.){wall=vec3(.45,.46,.48);pu=6.;pz=6.;wu=.5;wz=.5;}
  else{wall=vec3(.5,.31,.26);pu=3.4;pz=4.;wu=.36;wz=.5;}
  float a=strip(u/pu,wu,fu/pu),e=strip(z/pz-.18,wz,fz/pz);win=a*e*smoothstep(.0,.4,H-z-.5)*step(2.2,H);cell=floor(vec2(u/pu,z/pz-.18));
  // glass mirrors the sky it faces; a little variation from pane to pane, only where panes are visible
  vec3 r=reflect(-v,n);float up=clamp(r.z*.9+.35,0.,1.),fr=.35+.65*pow(1.-clamp(dot(n,v),0.,1.),3.),sharp=1.-smoothstep(.25,.9,max(fu/pu,fz/pz));
  vec3 g=mix(haze*.72,glassC,up)*mix(.62,1.05,fr);g*=1.+(hs(cell+s*91.)-.5)*.28*sharp;if(gl<.5)g=mix(vec3(.27,.3,.33),g,.5);if(kd==7.)g=mix(vec3(.6,.49,.27),g*vec3(1.15,1.,.72),.55);if(kd==8.)g*=.5;else if(gl>.5)g*=mix(vec3(.88,.98,1.02),vec3(.98,1.02,.98),s3);
  g*=mix(1.,.4,lit);c=mix(wall,g,win);spec=win*gl;
 }
 float dl=max(dot(n,sun),0.),S=dl>0.?shade(n):0.;
 vec3 amb=mix(gnd,sky,n.z*.5+.5)*.9;float ao=roof?1.:mix(.66,1.,smoothstep(0.,clamp(H*.45,3.,22.),q.z));
 vec3 L=c*(amb*ao+sunC*dl*S*.86);
 L+=spec*sunC*pow(max(dot(reflect(-sun,n),v),0.),60.)*S*.35;
 if(lit>0.&&!roof&&win>0.){float on=step(1.-(gl>.5?.36:.3),hs(cell*1.7+s*37.)),far=smoothstep(.3,1.1,max(fwidth(q.z)/3.3,.0));on=mix(on,.32,far);L+=win*on*lit*mix(vec3(.98,.72,.38),vec3(.86,.88,.86),step(.7,hs(cell+3.1)))*(gl>.5?.62:.78)*mix(1.,2.1,far);}
 if(sel>=0.&&abs(bid-sel)<.5)L=mix(L,vec3(.85,.14,.1)*(.45+.75*dl*S+.3*n.z),.78);
 float f=clamp(1.-exp(-pow(max(d-fog.x,0.)*fog.y,1.35)),0.,.86);o=vec4(mix(L*gain,haze,f)*al,al);}`;
const DVS = `#version 300 es
precision highp float;layout(location=0) in vec3 p;uniform mat4 m;void main(){gl_Position=m*vec4(p,1.);}`;
const DFS = `#version 300 es
precision mediump float;void main(){}`;
// the ground catches shadows too
const GVS = `#version 300 es
precision highp float;layout(location=0) in vec2 p;uniform mat4 m,sm;uniform vec4 r;out vec4 sc;void main(){vec2 w=r.xy+p*r.z;sc=sm*vec4(w,0.,1.);gl_Position=m*vec4(w*10.,0.,1.);}`;
const GFS = `#version 300 es
precision highp float;precision highp sampler2DShadow;in vec4 sc;uniform sampler2DShadow sh;uniform float a,texel;out vec4 o;
void main(){vec3 c=sc.xyz*.5+.5;vec2 e=abs(c.xy-.5);float g=1.-smoothstep(.4,.495,max(e.x,e.y)),s=0.;for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)s+=texture(sh,vec3(c.xy+vec2(i,j)*texel,c.z-texel*.3));o=vec4(0.,0.,.012,1.)*a*g*(1.-s/9.);}`;
const PVS = `#version 300 es
precision highp float;layout(location=0) in vec3 p;layout(location=2) in float id;uniform mat4 m;flat out float i;void main(){i=id;gl_Position=m*vec4(p,1.);}`;
const PFS = `#version 300 es
precision highp float;flat in float i;uniform float t;out vec4 o;void main(){o=vec4(mod(i,256.),floor(i/256.),mod(t,256.),floor(t/256.)+1.)/255.;}`;

const mul = (a, b) => { const o = new Float64Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };

export function city(map, base, { phone = false, version = "", air = "day", index = null } = {}) {
  let gl, P = {}, dead = false, A = AIR[air], minZ = 0, al = 1, q = phone ? 1 : 2, why = "";
  const at = f => new URL("city/" + f + "?v=" + version, base).href;
  const worker = new Worker(new URL("assets/city-worker.js?v=" + version, base)); let rid = 0; const ask = new Map();
  const N = new Map(), hasB = new Map(), hasC = new Set(), ready = [], fails = new Map(); let topReady = false, ahead = null, sel = null, selV = 0, bytes = 0, frame = 0, shadow = null, listeners = [], stats = {};
  const LIM = () => (phone ? 110 : 300) * 1048576;

  worker.onmessage = ({ data }) => { const r = ask.get(data.id); ask.delete(data.id); if (!r) return; if (data.err) { if (data.err !== "gone") { fails.set(r.key, { n: (fails.get(r.key)?.n || 0) + 1, t: performance.now() }); if (r.all) setTimeout(load0, 3000); say(); } return; }
    fails.delete(r.key); data.out.forEach(t => ready.push([r.all ? "a/" + t.x + "-" + t.y : r.key, t])); map.triggerRepaint(); };
  const say = () => listeners.forEach(f => f({ busy: ask.size + ready.length, failed: [...fails.values()].filter(f => f.n > 2).length, top: topReady }));
  const req = (key, o) => { const id = ++rid; ask.set(id, { key, ...o }); worker.postMessage({ id, ...o }); };
  let tries = 0; function load0() { if (!dead && !topReady && tries++ < 6) req("a", { url: at("a.bin"), all: true }); }
  const ix = Promise.resolve(index || fetch(at("index.json")).then(r => { if (!r.ok) throw new Error("city " + r.status); return r.json(); })).then(j => { j.b.forEach(b => hasB.set(b[0] + "-" + b[1], b[2])); j.c.forEach(c => hasC.add(c[0] + "-" + c[1])); map.triggerRepaint(); });
  load0();

  const prog = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); gl.attachShader(p, x); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); const u = {}; for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i--;) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); } return { p, u }; };

  function upload(key, t) {
    const vao = gl.createVertexArray(), vb = gl.createBuffer(), ib = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, t.vb, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, t.ib, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.SHORT, false, 12, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 1, gl.UNSIGNED_SHORT, false, 12, 6); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 1, gl.UNSIGNED_SHORT, false, 12, 8); gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 2, gl.UNSIGNED_BYTE, false, 12, 10); gl.bindVertexArray(null);
    const s = 1 / 2 ** t.z, size = t.vb.byteLength + t.ib.byteLength, n = { key, l: key[0], z: t.z, x: t.x, y: t.y, cx: (t.x + 0.5) * s, cy: (t.y + 0.5) * s, vao, vb, ib, size, parts: t.parts.map(p => ({ ...p, f: 0, to: 0 })), used: frame, no: ++upload.n,
      V: new Int16Array(t.vb), I: new Uint32Array(t.ib), at: new Uint32Array(t.at), box: new Int16Array(t.box), H: new Uint16Array(t.H), sel: -1, sv: -1, h: Math.max(...t.parts.map(p => p.h), 1) };
    N.set(key, n); bytes += size; if (n.l === "a") topReady = true; return n;
  }
  upload.n = 0;
  const drop = n => { gl.deleteVertexArray(n.vao); gl.deleteBuffer(n.vb); gl.deleteBuffer(n.ib); bytes -= n.size; N.delete(n.key); };

  // the building over a point, highest first
  function find(ll, only) {
    const X = mX(ll[0]), Y = mY(ll[1]); let best = null;
    for (const n of only || N.values()) { const x = (X - n.cx) / MM * 10, y = (n.cy - Y) / MM * 10, half = 0.5 / 2 ** n.z / MM * 10 + 3000; if (Math.abs(x) > half || Math.abs(y) > half) continue;
      for (let k = 0; k < n.H.length; k++) { const b = k * 4; if (x < n.box[b] || x > n.box[b + 2] || y < n.box[b + 1] || y > n.box[b + 3] || !over(n, k, x, y)) continue; const g = (n.l === "c" ? 2e6 : n.l === "b" ? 1e6 : 0) + n.H[k]; if (!best || g > best.g) best = { g, n, id: k, h: n.H[k] / 10 }; } }
    return best;
  }
  function over(n, k, x, y) { const { V, I } = n; for (let t = n.at[k]; t < n.at[k + 1]; t += 3) { const a = I[t] * 6, b = I[t + 1] * 6, c = I[t + 2] * 6, d1 = (V[b] - V[a]) * (y - V[a + 1]) - (V[b + 1] - V[a + 1]) * (x - V[a]), d2 = (V[c] - V[b]) * (y - V[b + 1]) - (V[c + 1] - V[b + 1]) * (x - V[b]), d3 = (V[a] - V[c]) * (y - V[c + 1]) - (V[a + 1] - V[c + 1]) * (x - V[c]); if ((d1 > 0 && d2 > 0 && d3 > 0) || (d1 < 0 && d2 < 0 && d3 < 0)) return true; } return false; }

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
    const reachC = view.px * [0.55, 0.95, 1.35][q], reachB = view.rim, want = [], show = new Map(), on = view.z >= minZ;
    if (on) for (const [k, h] of hasB) {
      const [bx, by] = k.split("-").map(Number), x = ((bx + 0.5) / 8192 - view.X) / MM, y = (view.Y - (by + 0.5) / 8192) / MM; if (!sees(x, y, RB * 1.08, h)) continue;
      const a = N.get("a/" + k), d = away(x, y, RB); let b = null;
      if (d < reachB) { b = N.get("b/" + k); if (!b) want.push([d, "b/" + k, { url: at("13/" + k + ".bin"), z: 13, x: bx, y: by }]); else b.used = frame; }
      if (!b) { if (a) show.set(a, null); const o = N.get("b/" + k); if (o && !a) show.set(o, null); }
      else { const cells = new Set(); show.set(b, cells); }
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
    for (const [id, r] of ask) if (!r.all && !keys.has(r.key)) { worker.postMessage({ drop: id }); ask.delete(id); }
    const busy = new Set([...ask.values()].map(r => r.key)); for (const r of ready) busy.add(r[0]);
    for (const [, k, o] of want) { if (ask.size >= 8) break; if (busy.has(k)) continue; const f = fails.get(k); if (f && (f.n > 4 || t - f.t < 700 * 2 ** f.n)) continue; busy.add(k); req(k, o); }
    if (fails.size) { clearTimeout(fetchMore.t); fetchMore.t = setTimeout(() => map.triggerRepaint(), 1500); }
    if (bytes > LIM()) for (const n of [...N.values()].filter(n => n.l !== "a" && !n.live && frame - n.used > 30).sort((a, b) => a.used - b.used)) { if (bytes < LIM() * 0.85) break; drop(n); }
  }

  // ---- sun and shadows ----
  const sunDir = () => { const [a, e] = A.sun.map(x => x * Math.PI / 180); return [Math.sin(a) * Math.cos(e), Math.cos(a) * Math.cos(e), Math.sin(e)]; };
  function shadows() {
    const S = q === 2 ? 2048 : 1024, k = sm(12.9, 13.9, view.z); if (q === 0 || k === 0 || view.z < minZ) { shadow && (shadow.on = 0); return; }
    if (!shadow || shadow.S !== S) { if (shadow) { gl.deleteTexture(shadow.tx); gl.deleteFramebuffer(shadow.fb); } const tx = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tx); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, S, S); for (const [a, b] of [[gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b); const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, tx, 0); gl.drawBuffers([gl.NONE]); shadow = { S, tx, fb, r: 0, t: 0 }; }
    // the lit square covers what is in front of the camera; it is redrawn only when the view leaves it
    const r = clamp(view.D * 1.25, 420, 5200), f = r * 0.35 * Math.sin(view.p), X = view.X + Math.sin(view.b) * f * MM, Y = view.Y - Math.cos(view.b) * f * MM, s = shadow, moved = s.r ? Math.hypot(X - s.X, Y - s.Y) / MM / s.r : 9, set = [...N.values()].filter(n => n.live).map(n => n.no + ":" + n.parts.map(p => p.f > 0.5 ? 1 : 0).join("")).join(), now = performance.now();
    if (moved > 0.16 || r / s.r > 1.22 || r / s.r < 0.72 || s.air !== A || (set !== s.set && now - s.t > 160)) {
      const d = sunDir(), rt = [d[1], -d[0], 0], l = Math.hypot(rt[0], rt[1]); rt[0] /= l; rt[1] /= l; const up = [d[1] * rt[2] - d[2] * rt[1], d[2] * rt[0] - d[0] * rt[2], d[0] * rt[1] - d[1] * rt[0]], R = r * 1.05, Zr = R * 2 + 1400;
      Object.assign(s, { X, Y, r, set, t: now, air: A, texel: 1 / S, m: [rt[0] / R, up[0] / R, -d[0] / Zr, 0, rt[1] / R, up[1] / R, -d[1] / Zr, 0, rt[2] / R, up[2] / R, -d[2] / Zr, 0, 0, 0, 0, 1] });
      gl.bindFramebuffer(gl.FRAMEBUFFER, s.fb); gl.viewport(0, 0, S, S); gl.disable(gl.SCISSOR_TEST); gl.disable(gl.STENCIL_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.depthRange(0, 1); gl.clearDepth(1); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.6, 3); gl.useProgram(P.d.p);
      for (const n of N.values()) { if (!n.live) continue; const x = (n.cx - X) / MM, y = (Y - n.cy) / MM, rr = 0.5 / 2 ** n.z / MM; if (Math.abs(x) > rr + r * 1.5 || Math.abs(y) > rr + r * 1.5) continue; gl.uniformMatrix4fv(P.d.u.m, false, Float32Array.from(mul(s.m, [0.1, 0, 0, 0, 0, 0.1, 0, 0, 0, 0, 0.1, 0, x, y, 0, 1]))); gl.bindVertexArray(n.vao); draw(n, p => p.f > 0.5); }
      gl.bindVertexArray(null); gl.disable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(0, 0); stats.shadows = (stats.shadows || 0) + 1;
    } else if (set !== s.set) map.triggerRepaint();
    s.on = k;
  }
  // neighbouring parts share a draw call
  function draw(n, ok) { let a = -1, c = 0; for (const p of n.parts) { if (ok(p)) { if (a < 0) { a = p.first; c = p.count; } else c += p.count; } else if (a >= 0) { gl.drawElements(gl.TRIANGLES, c, gl.UNSIGNED_INT, a * 4); stats.calls++; stats.tris += c / 3; a = -1; } } if (a >= 0) { gl.drawElements(gl.TRIANGLES, c, gl.UNSIGNED_INT, a * 4); stats.calls++; stats.tris += c / 3; } }

  let last = 0, slow = 0, fast = 0;
  function pace(dt) { // give up some reach before giving up smoothness
    if (!map.isMoving() || dt > 200) return; if (dt > 24) slow++; else { slow = Math.max(0, slow - 0.34); fast++; } if (slow > 22 && q > 0) { q--; slow = 0; fast = 0; why = "slow frames"; map.setPixelRatio(Math.max(1, Math.min(devicePixelRatio, q ? 1.5 : 1))); } }

  const layer = {
    id: "city", type: "custom", renderingMode: "3d",
    onAdd(_, g) { gl = g; P = { c: prog(VS, FS), d: prog(DVS, DFS), g: prog(GVS, GFS), p: prog(PVS, PFS) }; const v = gl.createVertexArray(), b = gl.createBuffer(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null); P.quad = v; },
    onRemove() { dead = true; worker.terminate(); for (const n of [...N.values()]) drop(n); },
    prerender(_, args) {
      const t = performance.now(), dt = Math.min(100, t - last); pace(t - last); last = t; frame++; stats.calls = stats.tris = 0; look(args);
      let room = 5e6, came = false; while (ready.length && room > 0) { const [k, d] = ready.shift(); if (N.has(k)) continue; upload(k, d).fresh = true; room -= d.vb.byteLength + d.ib.byteLength; came = true; }
      const m = choose(dt / 1000); shadows(); stats.calls0 = stats.calls; stats.tris0 = stats.tris; stats.calls = stats.tris = 0; if (m || ready.length) map.triggerRepaint(); if (came || m !== layer.m) say(); layer.m = m;
    },
    render(_, args) {
      if (!view || view.z < minZ) return; look(args); const s = shadow, on = s && s.on ? s.on : 0, dir = sunDir(); let S = null;
      gl.disable(gl.CULL_FACE); gl.disable(gl.STENCIL_TEST); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
      if (on) { // view metres -> light
        S = Float32Array.from(mul(s.m, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, (view.X - s.X) / MM, (s.Y - view.Y) / MM, 0, 1])); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, s.tx); gl.bindSampler?.(0, null);
        gl.useProgram(P.g.p); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.uniformMatrix4fv(P.g.u.m, false, Float32Array.from(view.near)); gl.uniformMatrix4fv(P.g.u.sm, false, S); gl.uniform4f(P.g.u.r, (s.X - view.X) / MM, (view.Y - s.Y) / MM, s.r * 1.5, 0); gl.uniform1f(P.g.u.a, A.shade * on); gl.uniform1f(P.g.u.texel, s.texel); gl.uniform1i(P.g.u.sh, 0); gl.bindVertexArray(P.quad); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      const u = P.c.u; gl.useProgram(P.c.p); if (al < 1) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); } else gl.disable(gl.BLEND); gl.uniform1f(u.al, al); gl.depthMask(true); gl.uniform3fv(u.eye, view.eye); gl.uniform3fv(u.sun, dir); for (const k of ["sunC", "sky", "gnd", "haze"]) gl.uniform3fv(u[k], A[k]); gl.uniform3fv(u.glassC, A.glass); gl.uniform1f(u.lit, A.lit); gl.uniform1f(u.gain, A.gain); gl.uniform1f(u.shOn, on); gl.uniform1f(u.texel, on ? s.texel : 0); gl.uniform1i(u.sh, 0); gl.uniform2f(u.fog, view.D * 1.7, 0.16 / view.D); gl.uniformMatrix4fv(u.sm, false, S || new Float32Array(16)); if (!on) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, s ? s.tx : null); }
      const list = [...N.values()].filter(n => n.live).map(n => { const o = offs(n); return [Math.hypot(o[0] - view.eye[0], o[1] - view.eye[1]), n, o]; }).sort((a, b) => a[0] - b[0]);
      for (const [, n, o] of list) { gl.uniformMatrix4fv(u.m, false, Float32Array.from(mul(view.M, [MM / 10, 0, 0, 0, 0, -MM / 10, 0, 0, 0, 0, MM / 10, 0, n.cx, n.cy, 0, 1]))); gl.uniform3fv(u.off, o); gl.uniform1f(u.rim, n.l === "b" ? view.rim : 0);
        if (n.sv !== selV) { n.sv = selV; const f = sel && find(sel, [n]); n.sel = f ? f.id : -1; } gl.uniform1f(u.sel, n.sel); gl.bindVertexArray(n.vao); gl.uniform2f(u.fade, 1, 1); draw(n, p => p.f >= 1);
        for (const p of n.parts) if (p.f > 0 && p.f < 1) { gl.uniform2f(u.fade, p.to ? p.f : 1 - p.f, p.to ? 1 : -1); draw(n, r => r === p); } }
      gl.bindVertexArray(null); stats.nodes = list.length;
    },
  };

  // could this tile cover a point on the screen?
  function under(n, x, y) { const m = view.near, [a, b] = offs(n), r = 0.5 / 2 ** n.z / MM * 1.15; let X0 = 9, X1 = -9, Y0 = 9, Y1 = -9; for (let i = 0; i < 8; i++) { const c = (a + (i & 1 ? r : -r)) * 10, e = (b + (i & 2 ? r : -r)) * 10, g = i & 4 ? n.h * 10 : 0, W = m[3] * c + m[7] * e + m[11] * g + m[15]; if (W <= 0) return true; const X = (m[0] * c + m[4] * e + m[8] * g + m[12]) / W, Y = (m[1] * c + m[5] * e + m[9] * g + m[13]) / W; X0 = Math.min(X0, X); X1 = Math.max(X1, X); Y0 = Math.min(Y0, Y); Y1 = Math.max(Y1, Y); } return x >= X0 && x <= X1 && y >= Y0 && y <= Y1; }
  // what is under a point on the screen: one pixel, drawn with ids
  function pick(pt) {
    if (!view || !P.p || view.z < Math.max(minZ, 11.5)) return null; if (!pick.fb) { pick.fb = gl.createFramebuffer(); const t = gl.createTexture(), d = gl.createRenderbuffer(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, 1, 1); gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, 1, 1); gl.bindFramebuffer(gl.FRAMEBUFFER, pick.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d); }
    const cv = map.getCanvas(), W = cv.clientWidth, H = cv.clientHeight, x = pt.x / W * 2 - 1, y = 1 - pt.y / H * 2, T = [W, 0, 0, 0, 0, H, 0, 0, 0, 0, 1, 0, -x * W, -y * H, 0, 1]; const keep = gl.getParameter(gl.FRAMEBUFFER_BINDING), vp = gl.getParameter(gl.VIEWPORT);
    gl.bindFramebuffer(gl.FRAMEBUFFER, pick.fb); gl.viewport(0, 0, 1, 1); gl.disable(gl.SCISSOR_TEST); gl.disable(gl.STENCIL_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.colorMask(true, true, true, true); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.depthRange(0, 1); gl.clearColor(0, 0, 0, 0); gl.clearDepth(1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.useProgram(P.p.p); const by = [];
    for (const n of N.values()) if (n.live && under(n, x, y)) { const m = mul(T, mul(view.M, [MM / 10, 0, 0, 0, 0, -MM / 10, 0, 0, 0, 0, MM / 10, 0, n.cx, n.cy, 0, 1])); gl.uniformMatrix4fv(P.p.u.m, false, Float32Array.from(m)); gl.uniform1f(P.p.u.t, by.length); by.push(n); gl.bindVertexArray(n.vao); draw(n, p => p.f > 0.5); }
    gl.bindVertexArray(null); const o = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, o); gl.bindFramebuffer(gl.FRAMEBUFFER, keep); gl.viewport(...vp); map.painter?.context?.setDirty?.(); if (!o[3]) return null;
    const n = by[o[2] + (o[3] - 1) * 256], id = o[0] + o[1] * 256; if (!n) return null; const b = id * 4, X = n.cx + (n.box[b] + n.box[b + 2]) / 20 * MM, Y = n.cy - (n.box[b + 1] + n.box[b + 3]) / 20 * MM;
    return { h: Math.round(n.H[id] / 10), ll: [(X - 0.5) * 360, Math.atan(Math.sinh(Math.PI * (1 - 2 * Y))) * 180 / Math.PI], has: l => over(n, id, (mX(l[0]) - n.cx) / MM * 10, (n.cy - mY(l[1])) / MM * 10), inner: insideOf(n, id) };
  }
  // a point surely on this building, to keep it selected across levels of detail
  function insideOf(n, k) { let best = 0, r = null; for (let t = n.at[k]; t < n.at[k + 1]; t += 3) { const a = n.I[t] * 6, b = n.I[t + 1] * 6, c = n.I[t + 2] * 6, V = n.V, s = Math.abs((V[b] - V[a]) * (V[c + 1] - V[a + 1]) - (V[c] - V[a]) * (V[b + 1] - V[a + 1])); if (s > best) { best = s; r = [(V[a] + V[b] + V[c]) / 3, (V[a + 1] + V[b + 1] + V[c + 1]) / 3]; } } if (!r) return null; const X = n.cx + r[0] / 10 * MM, Y = n.cy - r[1] / 10 * MM; return [(X - 0.5) * 360, Math.atan(Math.sinh(Math.PI * (1 - 2 * Y))) * 180 / Math.PI]; }

  return { layer, pick, find: ll => find(ll), select(ll) { sel = ll; selV++; map.triggerRepaint(); }, light(k) { A = AIR[k]; map.triggerRepaint(); }, alpha(v) { al = v; map.triggerRepaint(); },
    tallest(ll, r) { let h = 0; const X = mX(ll[0]), Y = mY(ll[1]); for (const n of N.values()) if (n.l !== "a") for (let k = 0; k < n.H.length; k++) if (n.H[k] > h * 10) { const b = k * 4, x = (n.cx - X) / MM + (n.box[b] + n.box[b + 2]) / 20, y = (Y - n.cy) / MM + (n.box[b + 1] + n.box[b + 3]) / 20; if (Math.hypot(x, y) <= r) h = n.H[k] / 10; } return Math.round(h); },
    floor(z) { minZ = z; map.triggerRepaint(); },
    ahead(ll, z, ms) { ahead = { X: mX(ll[0]), Y: mY(ll[1]), z, until: performance.now() + ms + 800 }; map.triggerRepaint(); }, onload(f) { listeners.push(f); }, index: ix,
    retry() { fails.clear(); tries = 0; load0(); map.triggerRepaint(); }, get stats() { return { ...stats, mb: +(bytes / 1048576).toFixed(1), quality: q, why, waiting: ask.size + ready.length, loaded: N.size, failed: fails.size }; }, set quality(v) { q = v; map.triggerRepaint(); } };
}
