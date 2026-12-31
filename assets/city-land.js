// What stands between the buildings: ground cover, trees and water. Used by city.js, which owns the camera view, the
// light, the shadow map and the downloads. Data: tools/city3d/README.md
const C = 40075016.685578488, K = Math.cos(43.7 * Math.PI / 180), MM = 1 / (C * K);
// distance haze, shared by everything that stands on the ground. Warmer toward the sun
export const HAZE = `uniform vec3 haze,hazeS;uniform vec2 fog;uniform vec3 sun;
vec3 air(vec3 v){return mix(haze,hazeS,pow(max(dot(-v.xy,normalize(sun.xy)),0.)*(1.-abs(v.z)),3.));}
float mist(float d){return clamp(1.-exp(-pow(max(d-fog.x,0.)*fog.y,1.35)),0.,.86);}`;
const NOISE = `float hs(vec2 x){return fract(sin(dot(x,vec2(127.1,311.7)))*43758.5453);}
float vn(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1.,0.)),f.x),mix(hs(i+vec2(0.,1.)),hs(i+1.),f.x),f.y);}`;
// how many trees are still drawn at a distance: all of them near by, then fewer and wider, until the ground colour takes over
const KEEP = `uniform float reach;float keep(float d){return clamp(pow(reach/d,1.6),0.,1.)*smoothstep(8.,5.,d/reach);}`;

const GVS = `#version 300 es
precision highp float;layout(location=0) in vec2 p;uniform mat4 m;uniform vec4 r;uniform vec2 uv0,uv1;out vec2 uv;out vec2 w;void main(){vec2 t=p*.5+.5;uv=uv0+t*uv1;w=r.xy+vec2(t.x,-t.y)*r.zw;gl_Position=m*vec4(t,0.,1.);}`;
const GFS = `#version 300 es
precision highp float;in vec2 uv;in vec2 w;uniform sampler2D tx;uniform vec3 eye,lawn,dry,pave,wood;uniform float a;uniform vec2 org;uniform vec4 ed;out vec4 o;
${NOISE}${KEEP}${HAZE}
void main(){vec4 c=texture(tx,uv);if(c.a<.01)discard;vec3 q=c.rgb/c.a;float d=distance(eye,vec3(w,0.)),px=fwidth(w.x)+fwidth(w.y);vec2 g=w+org;
 float n=vn(g*.055)*.6+vn(g*.21)*.4-.5,f=vn(g*.9)-.5;float near=1.-smoothstep(1.,5.,px);n*=1.-smoothstep(8.,30.,px);
 float gr=q.x+q.y,wd=q.z;vec3 L=mix(lawn,dry,clamp(q.y/max(gr,.01)*.72+n*.35,0.,1.));
 vec3 b=mix(pave*(1.+n*.05+f*.03*near),L*(1.+n*.14+f*.08*near),smoothstep(.12,.72,gr+wd*.8));
 b=mix(b,mix(wood*(1.+n*.22),L*.86,keep(d)*.72),smoothstep(.1,.85,wd));
 vec4 e=max(vec4(uv,1.-uv),1.-ed);float t=smoothstep(.35,.75,c.a)*a*smoothstep(0.,.09,min(min(e.x,e.y),min(e.z,e.w))+(vn(g*.012)-.5)*.03);o=vec4(b*t,t);}`;
const WVS = `#version 300 es
precision highp float;layout(location=0) in vec2 p;uniform mat4 m;uniform vec4 r;uniform vec2 sz;out vec2 uv,w,g;void main(){uv=p/sz;g=p*r.z;w=r.xy+vec2(p.x,-p.y)*r.z;gl_Position=m*vec4(p,0.,1.);}`;
const WFS = `#version 300 es
precision highp float;in vec2 uv,w,g;uniform sampler2D tx;uniform vec3 eye,sunC,sky,w0,w1,w2;uniform float lit,far;out vec4 o;
${NOISE}${HAZE}
void main(){vec2 b=min(uv,1.-uv);float s=texture(tx,uv).r,rim=min(b.x,b.y);s=s*s*4000.;if(far>.2)s=mix(4000.,s,smoothstep(.05,far,rim)); // open water where the mapped part ends, like the map around it
 vec3 v=eye-vec3(w,0.);float d=length(v);v/=d;float px=(fwidth(g.x)+fwidth(g.y))*.5;
 vec3 c=mix(w0,w1,smoothstep(10.,260.,s));c=mix(c,w2,smoothstep(200.,2600.,s));
 float big=vn(g*vec2(.0011,.0023)+3.)+.5*vn(g*vec2(.0042,.0071));c*=1.+(big-.75)*.1;
 // small waves tilt the surface; they flatten out as they become smaller than a pixel
 float k1=1.-smoothstep(2.,9.,px),k2=1.-smoothstep(8.,34.,px);vec2 e=vec2(.8,0.);vec2 G=g*mat2(.86,.5,-.5,.86)+3.*vec2(vn(g*.013),vn(g*.017+9.));
 vec2 dn=vec2(vn(G*vec2(.16,.4)+e)-vn(G*vec2(.16,.4)-e),vn(G*vec2(.16,.4)+e.yx)-vn(G*vec2(.16,.4)-e.yx))*k1*.055+vec2(vn(G*vec2(.035,.08)+e)-vn(G*vec2(.035,.08)-e),vn(G*vec2(.035,.08)+e.yx)-vn(G*vec2(.035,.08)-e.yx))*k2*.075;
 vec3 n=normalize(vec3(dn,1.));float fr=.03+.62*pow(1.-max(dot(n,v),0.),3.2);c=mix(c,mix(sky,air(v),.55),fr);
 float gl=pow(max(dot(reflect(-sun,n),v),0.),mix(26.,140.,k1));c+=sunC*gl*.2*(1.-lit);
 c=mix(c,air(v),mist(d));o=vec4(c,1.)*smoothstep(0.,far*.5,rim);}`;
const TVS = `#version 300 es
precision highp float;layout(location=0) in vec3 p;layout(location=1) in vec2 a0;layout(location=2) in vec4 t0;
uniform mat4 m,sm;uniform vec4 r;uniform vec3 eye;uniform float shade;uniform vec3 sunD;out vec3 n,q,w,sc;out float s;flat out vec4 k;
${KEEP}
void main(){vec2 a=a0*65535.;vec4 t=floor(t0*255.+.5);vec2 at=r.xy+vec2(a.x,-a.y)*r.z;float h=t.x/3.,kd=t.y,rk=t.z/255.,e=t.w/255.,d=distance(eye,vec3(at,0.)),K_=keep(d),g=1.-smoothstep(K_*.86-.02,K_+.0001,rk);
 // distant trees stand for the ones left out, so the canopy keeps its mass
 float wide=min(1.75,inversesqrt(max(K_,.05)));bool con=kd==1.||kd==4.;float e2=fract(e*7.31),R=h*(con?.2:kd==5.?.42:.36)*(.84+.36*e)*wide,V=con?h*.47:h*.4,c=con?h*.52:h*.6;
 if(shade>0.){R*=.92;V*=.92;}float y=p.z,u=(y+1.)*.5;vec2 x=p.xy;float cs=cos(e*6.28),sn=sin(e*6.28);x=mat2(cs,sn,-sn,cs)*x;vec3 z,N;
 if(length(p)<.6){z=vec3(x*h*.05,(p.z+.5)*h*.5);N=vec3(x,0.);u=0.;}
 else if(con){float w_=(1.-u)*1.25;vec2 l=normalize(x+1e-4);z=vec3((abs(p.z)>.98?x*0.:l*min(length(x)*1.6,1.)*w_)*R,c+p.z*V);N=vec3(l,.45);}
 else{float b=1.+.2*sin(p.x*4.6+e*20.)*sin(p.y*4.2+e*9.)+.15*sin(p.z*5.+p.x*3.+e*14.);z=vec3(x*R*b*(1.+.12*(e2-.5)*y),c+p.z*V*b);N=vec3(x/R,p.z/V);}
 z*=g;w=vec3(at,0.)+z;n=normalize(N);q=p*3.+e*17.;k=vec4(kd,e,e2,length(p)<.6?1.:0.);// the shadow is looked up a little toward the sun, so a crown does not darken itself
 sc=(sm*vec4(vec3(at,c*g)+vec3(z.xy,z.z-c*g)*.55+sunD*R*.8,1.)).xyz*.5+.5;s=mix(.5,1.,smoothstep(0.,.8,u));gl_Position=g<=0.?vec4(2.,2.,2.,1.):m*vec4(w,1.);}`;
const TFS = `#version 300 es
precision highp float;precision highp sampler2DShadow;in vec3 n,q,w,sc;in float s;flat in vec4 k;uniform vec3 eye,sunC,sky,gnd;uniform float gain,al,shOn;uniform sampler2DShadow sh;out vec4 o;
${NOISE}${HAZE}
void main(){float S=1.;if(shOn>0.){vec2 b=abs(sc.xy-.5);S=mix(1.,texture(sh,vec3(sc.xy,min(sc.z,1.)-.0012)),shOn*(1.-smoothstep(.44,.49,max(b.x,b.y))));}vec3 v=eye-w;float d=length(v);v/=d;vec3 N=normalize(n);float px=fwidth(w.x)+fwidth(w.y),nr=1.-smoothstep(.25,1.6,px);
 float t=(vn(q.xy*2.6+q.z)+vn(q.yz*3.1)-1.)*.7+(vn(q.xy*7.+q.z*5.)+vn(q.yz*8.)-1.)*.6;N=normalize(N+vec3(t,-t,t)*.32*nr);float e=k.y,f=k.z;if(nr>0.&&k.w<.5){float ed=dot(N,v);if(ed<.42*nr*vn(q.xy*5.+q.z*4.))discard;}
 vec3 c=mix(vec3(.325,.41,.265),vec3(.43,.485,.31),e);c=mix(c,vec3(.275,.375,.28),step(.7,f)*.8);
 if(k.x==1.)c=mix(vec3(.23,.325,.25),vec3(.3,.385,.29),e);else if(k.x==2.)c=mix(vec3(.45,.51,.31),vec3(.5,.54,.35),e);else if(k.x==3.)c=mix(vec3(.4,.27,.26),vec3(.46,.33,.28),e);else if(k.x==4.)c=vec3(.37,.48,.46);else if(k.x==5.)c=mix(vec3(.41,.49,.33),vec3(.48,.52,.36),e);
 if(k.w>.5)c=vec3(.36,.3,.25);float dl=clamp(dot(N,sun)*.62+.38,0.,1.);dl*=dl*.4+.6;
 vec3 L=c*(mix(gnd,sky,N.z*.5+.5)*.86*mix(.72,1.,s)+sunC*vec3(.92,1.,.98)*dl*s*S*.8)*(1.+t*.34*nr);L+=c*sunC*pow(max(dot(-v,sun),0.),3.)*.25*s*S;
 L=L*(1.+L*.1)/(1.+L*.42);
 o=vec4(mix(L*gain,air(v),mist(d))*al,al);}`;
const SFS = `#version 300 es
precision mediump float;out vec4 o;void main(){o=vec4(1.);}`;

// crowns: a ball of triangles in three finenesses, with a trunk for the near one
function crowns() {
  const t = (1 + Math.sqrt(5)) / 2, un = v => { const l = Math.hypot(...v); return v.map(x => x / l); }, V = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(un);
  const F = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]], P = [], I = [], L = [];
  const add = (v, f) => { const a = I.length, b = P.length / 3; v.forEach(p => P.push(...p)); f.forEach(x => I.push(...x.map(i => i + b))); L.push([a, I.length - a]); };
  { const W = [...V], G = [], M = new Map(), mid = (a, b) => { const k = Math.min(a, b) + "," + Math.max(a, b); if (!M.has(k)) { M.set(k, W.length); W.push(un([0, 1, 2].map(i => W[a][i] + W[b][i]))); } return M.get(k); }; for (const [a, b, c] of F) { const x = mid(a, b), y = mid(b, c), z = mid(c, a); G.push([a, x, z], [b, y, x], [c, z, y], [x, y, z]); }
    const n = W.length; for (let i = 0; i < 4; i++) { const g = i * Math.PI / 2; W.push([Math.cos(g) * 0.3, Math.sin(g) * 0.3, -0.5], [Math.cos(g) * 0.3, Math.sin(g) * 0.3, 0.5]); } for (let i = 0; i < 4; i++) { const a = n + i * 2, b = n + (i * 2 + 2) % 8; G.push([a, b, a + 1], [b, b + 1, a + 1]); } add(W, G); }
  add(V, F);
  { const W = [[0, 0, 1]], G = []; for (let i = 0; i < 5; i++) { const g = i * Math.PI * 0.4; W.push([Math.cos(g) * 0.97, Math.sin(g) * 0.97, 0.05]); } W.push([0, 0, -1]); for (let i = 0; i < 5; i++) { const a = 1 + i, b = 1 + (i + 1) % 5; G.push([0, a, b], [6, b, a]); } add(W, G); }
  return { P: new Float32Array(P), I: new Uint16Array(I), L };
}

export function land(gl, prog, mul, quad) {
  const g = prog(GVS, GFS), w = prog(WVS, WFS), t = prog(TVS, TFS), s = prog(TVS, SFS), M = crowns(), vb = gl.createBuffer(), ib = gl.createBuffer(), G = new Map(), T = new Map(); const W = new Map(), over = new Map(); let bytes = 0, rim = {};
  gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, M.P, gl.STATIC_DRAW);
  const tex = (f, type, inner, fmt, x, y, px, mip) => { const q = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, q); for (const [k, v] of [[gl.UNPACK_ALIGNMENT, 1], [gl.UNPACK_FLIP_Y_WEBGL, false], [gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false]]) gl.pixelStorei(k, v); gl.texImage2D(gl.TEXTURE_2D, 0, inner, x, y, 0, fmt, type, px); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); if (mip) gl.generateMipmap(gl.TEXTURE_2D); const an = gl.getExtension("EXT_texture_filter_anisotropic"); if (an && mip) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 4); return q; };
  function add(key, d, box) {
    if (d.as === "ground") { const n = { tx: tex(0, gl.UNSIGNED_SHORT_4_4_4_4, gl.RGBA4, gl.RGBA, d.w, d.h, new Uint16Array(d.px), true), f: 0, used: 0, size: d.px.byteLength * 1.33, x: d.x, y: d.y, w: box ? box[2] : 1, h: box ? box[3] : 1 }; bytes += n.size; if (box) over.set(key, n); else G.set(key, n); }
    else if (d.as === "trees") { const b = gl.createBuffer(), v = [0, 1, 2].map(() => gl.createVertexArray()); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d.vb, gl.STATIC_DRAW); const n = { b, v: v[0], at: new Uint32Array(d.at), size: d.vb.byteLength, used: 0, x: d.x, y: d.y }; v.slice(1).forEach(q => gl.deleteVertexArray(q));
      gl.bindVertexArray(n.v); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 12, 0); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); if (!add.ib) { gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, M.I, gl.STATIC_DRAW); add.ib = 1; } for (const i of [1, 2]) { gl.enableVertexAttribArray(i); gl.vertexAttribDivisor(i, 1); } gl.bindVertexArray(null); bytes += n.size; T.set(key, n); }
    else { const v = gl.createVertexArray(), a = gl.createBuffer(), i = gl.createBuffer(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, a); gl.bufferData(gl.ARRAY_BUFFER, d.vb, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, i); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, d.ib, gl.STATIC_DRAW); gl.bindVertexArray(null); W.set(key, { v, n: d.ib.byteLength / 4, x: d.x, y: d.y, w: d.w, h: d.h, tx: tex(0, gl.UNSIGNED_BYTE, gl.R8, gl.RED, d.w * d.n, d.h * d.n, new Uint8Array(d.shore)) }); }
  }
  const drop = (m, k) => { const n = m.get(k); if (n.tx) gl.deleteTexture(n.tx); if (n.b) { gl.deleteBuffer(n.b); gl.deleteVertexArray(n.v); } bytes -= n.size; m.delete(k); };
  const air = (u, A, V, dir) => { gl.uniform3fv(u.haze, A.haze); gl.uniform3fv(u.hazeS, A.hazeS); gl.uniform2f(u.fog, V.D * 1.7, 0.16 / V.D); gl.uniform3fv(u.sun, dir); gl.uniform3fv(u.eye, V.eye); };
  const flat = () => { gl.disable(gl.CULL_FACE); gl.disable(gl.STENCIL_TEST); gl.disable(gl.DEPTH_TEST); gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.activeTexture(gl.TEXTURE0); gl.bindSampler?.(0, null); };
  return {
    G, T, add, drop, rim(o) { rim = o || {}; }, over: k => over.has(k), lake: k => W.has(k), get bytes() { return bytes; },
    ground(V, A, dir, reach, dt) { // the whole city first, sharper squares over it
      let busy = false; flat(); gl.useProgram(g.p); const u = g.u; air(u, A, V, dir); gl.uniform1i(u.tx, 0); gl.uniform1f(u.reach, reach); for (const [k, i] of [["lawn", 0], ["dry", 1], ["pave", 2], ["wood", 3]]) gl.uniform3fv(u[k], A.land[i]); gl.uniform2f(u.org, (V.X - 0.2785) / MM, (0.3635 - V.Y) / MM); gl.bindVertexArray(quad);
      const one = (n, a) => { const s = 1 / 8192, e = rim[n.x + "-" + n.y] | 0; gl.uniform4f(u.ed, n.w > 1 ? 0 : e & 1, n.w > 1 ? 0 : e >> 1 & 1, n.w > 1 ? 0 : e >> 2 & 1, n.w > 1 ? 0 : e >> 3 & 1); gl.bindTexture(gl.TEXTURE_2D, n.tx); gl.uniformMatrix4fv(u.m, false, Float32Array.from(mul(V.M, [n.w * s, 0, 0, 0, 0, n.h * s, 0, 0, 0, 0, 1, 0, n.x * s, n.y * s, 0, 1]))); gl.uniform4f(u.r, (n.x * s - V.X) / MM, (V.Y - n.y * s) / MM, n.w * s / MM, n.h * s / MM); gl.uniform2f(u.uv0, 0, 0); gl.uniform2f(u.uv1, 1, 1); gl.uniform1f(u.a, a); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
      for (const n of over.values()) one(n, 1); for (const n of G.values()) if (n.on || n.f > 0) { const to = n.on ? 1 : 0; if (n.f !== to) { n.f = Math.max(0, Math.min(1, n.f + (to ? dt : -dt) * 2.4)); busy = true; } if (n.f > 0) one(n, n.f * n.f * (3 - 2 * n.f)); } gl.bindVertexArray(null); return busy; },
    water(V, A, dir) { if (!W.size) return; flat(); gl.useProgram(w.p); const u = w.u, s = 1 / 16384 / 4096; air(u, A, V, dir); gl.uniform1i(u.tx, 0); for (const k of ["sunC", "sky"]) gl.uniform3fv(u[k], A[k]); ["w0", "w1", "w2"].forEach((k, i) => gl.uniform3fv(u[k], A.water[i])); gl.uniform1f(u.lit, A.lit); for (const q of W.values()) { gl.bindTexture(gl.TEXTURE_2D, q.tx); gl.uniformMatrix4fv(u.m, false, Float32Array.from(mul(V.M, [s, 0, 0, 0, 0, s, 0, 0, 0, 0, 1, 0, q.x / 16384, q.y / 16384, 0, 1]))); gl.uniform4f(u.r, (q.x / 16384 - V.X) / MM, (V.Y - q.y / 16384) / MM, s / MM, 0); gl.uniform2f(u.sz, q.w * 4096, q.h * 4096); gl.uniform1f(u.far, q.w > 32 ? .14 : .3); gl.bindVertexArray(q.v); gl.drawElements(gl.TRIANGLES, q.n, gl.UNSIGNED_INT, 0); } gl.bindVertexArray(null); },
    // sees(x, y, radius, height): is that square of ground, in metres from the middle of the view, on screen?
    trees(V, A, dir, reach, sees, sh, S, al, stats, only) {
      const P = only ? s : t, u = P.u, cell = 1 / 8192 / 8 / MM, sc = V.px / 1000; gl.useProgram(P.p); gl.uniform1f(u.reach, reach); gl.uniform3fv(u.eye, V.eye); gl.uniformMatrix4fv(u.m, false, only ? only.m : Float32Array.from(mul(V.near, [10, 0, 0, 0, 0, 10, 0, 0, 0, 0, 10, 0, 0, 0, 0, 1]))); gl.uniform1f(u.shade, only ? 1 : 0); gl.uniform3fv(u.sunD, dir);
      if (!only) { gl.uniform1i(u.sh, 0); gl.uniform1f(u.shOn, sh); air(u, A, V, dir); for (const k of ["sunC", "sky", "gnd"]) gl.uniform3fv(u[k], A[k]); gl.uniform1f(u.gain, A.gain); gl.uniform1f(u.al, al); gl.uniformMatrix4fv(u.sm, false, S || new Float32Array(16)); }
      for (const n of T.values()) { if (!n.on) continue; const ox = (n.x / 8192 - V.X) / MM, oy = (V.Y - n.y / 8192) / MM; if (!sees(ox + cell * 4, oy - cell * 4, cell * 4.1, 35)) { if (!only) continue; } let set = 0;
        if (!only) { const dt = Math.hypot(Math.max(0, Math.abs(ox + cell * 4 - V.eye[0]) - cell * 4), Math.max(0, Math.abs(oy - cell * 4 - V.eye[1]) - cell * 4), V.eye[2]); if (dt > Math.max(reach * 1.3, 1500 * sc)) { const k = Math.min(1, (reach / dt) ** 1.6), cnt = Math.min(n.at[64], Math.ceil(n.at[64] * k) + 8), L = M.L[2], o = n.at[64] * 8; if (dt > reach * 8) continue; gl.bindVertexArray(n.v); gl.bindBuffer(gl.ARRAY_BUFFER, n.b); gl.uniform4f(u.r, ox, oy, 8 * cell / 32768, 0); gl.vertexAttribPointer(1, 2, gl.UNSIGNED_SHORT, true, 8, o); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 8, o + 4); gl.drawElementsInstanced(gl.TRIANGLES, L[1], gl.UNSIGNED_SHORT, L[0] * 2, cnt); if (stats) { stats.calls++; stats.tris += L[1] / 3 * cnt; stats.trees = (stats.trees || 0) + cnt; } continue; } }
        for (let c = 0; c < 64; c++) { const m = n.at[c + 1] - n.at[c]; if (!m) continue; const x = ox + ((c & 7) + 0.5) * cell, y = oy - ((c >> 3) + 0.5) * cell; if (only ? Math.hypot(x - only.x, y - only.y) > only.r : !sees(x, y, cell * 0.52, 35)) continue;
          const d = Math.hypot(Math.max(0, Math.abs(x - V.eye[0]) - cell / 2), Math.max(0, Math.abs(y - V.eye[1]) - cell / 2), V.eye[2]), k = Math.min(1, (reach / Math.max(1, d)) ** 1.6); if (d > reach * 8) continue; const L = M.L[only ? 2 : d < 420 * sc ? 0 : d < 1500 * sc ? 1 : 2], cnt = Math.min(m, Math.ceil(m * k) + 1);
          if (!set) { set = 1; gl.bindVertexArray(n.v); gl.bindBuffer(gl.ARRAY_BUFFER, n.b); gl.uniform4f(u.r, ox, oy, 8 * cell / 32768, 0); } const o = n.at[c] * 8; gl.vertexAttribPointer(1, 2, gl.UNSIGNED_SHORT, true, 8, o); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 8, o + 4); gl.drawElementsInstanced(gl.TRIANGLES, L[1], gl.UNSIGNED_SHORT, L[0] * 2, cnt); if (stats) { stats.calls++; stats.tris += L[1] / 3 * cnt; stats.trees = (stats.trees || 0) + cnt; } } }
      gl.bindVertexArray(null);
    },
  };
}
