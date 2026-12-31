// The red outline of a selected station: its buildings, surface platforms, platforms below ground and entrances.
// Lines keep the same width on screen at any distance. The part behind a building is drawn faintly, so a selection
// never disappears. Shapes come from data/footprints.json; city.js finds how tall the building on each shape is.
const VS = `#version 300 es
precision highp float;layout(location=0) in vec3 a;layout(location=1) in vec3 b;layout(location=2) in vec2 k;uniform mat4 m;uniform vec3 eye;uniform vec2 px;uniform float w;out float run;flat out float dash;
void main(){vec3 A=a+(eye-a)*.004,B=b+(eye-b)*.004;vec4 p=m*vec4(A,1.),q=m*vec4(B,1.);
 if(p.w<.001&&q.w<.001){gl_Position=vec4(2.,2.,2.,1.);return;}if(p.w<.001)p=mix(p,q,(.001-p.w)/(q.w-p.w));if(q.w<.001)q=mix(q,p,(.001-q.w)/(p.w-q.w));
 vec2 d=(q.xy/q.w-p.xy/p.w)*px;float l=length(d);d=l>.001?d/l:vec2(1.,0.);vec2 n=vec2(-d.y,d.x);float e=float(gl_VertexID>>1),s=float(gl_VertexID&1)*2.-1.,h=w*k.x*.5;vec4 c=e<.5?p:q;
 c.xy+=(n*s*h+d*(e*2.-1.)*h*.5)/px*c.w;gl_Position=c;run=e*distance(a,b);dash=k.y;}`;
const FS = `#version 300 es
precision highp float;in float run;flat in float dash;uniform vec4 c;out vec4 o;void main(){if(dash>0.&&mod(run,dash)>dash*.6)discard;o=vec4(c.rgb*c.a,c.a);}`;
export function marker(gl, prog) {
  const P = prog(VS, FS), vao = gl.createVertexArray(), vb = gl.createBuffer(); let n = 0;
  gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); [[3, 0], [3, 12], [2, 24]].forEach(([k, o], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, k, gl.FLOAT, false, 32, o); gl.vertexAttribDivisor(i, 1); }); gl.bindVertexArray(null);
  return {
    get on() { return n > 0; },
    // f: {s: [{r, top}], p: [r], u: [r], e: [[x, y]]} in metres from the station. top: height of the building there, 0 when none stands on it
    set(f) {
      const L = [], seg = (r, z, w, dash = 0) => { for (let i = 1; i < r.length; i++) L.push(...r[i - 1], z, ...r[i], z, w, dash); };
      if (f) {
        for (const { r, top } of f.s) { seg(r, 0.4, 1); if (top > 2) { seg(r, top + 0.4, 1); r.slice(1).forEach((p, i) => { const a = r[i], b = r[i + 2] || r[1], t = Math.atan2(p[1] - a[1], p[0] - a[0]) - Math.atan2(b[1] - p[1], b[0] - p[0]); if (Math.abs(Math.sin(t)) > 0.55 && Math.hypot(p[0] - a[0], p[1] - a[1]) > 5) L.push(...p, 0.4, ...p, top + 0.4, 0.6, 0); }); } }
        for (const r of f.p) seg(r, 0.6, 1);
        for (const r of f.u) seg(r, 0.4, 0.75, 6);
        for (const [x, y] of f.e) { const c = Array.from({ length: 13 }, (_, i) => [x + 4 * Math.cos(i * Math.PI / 6), y + 4 * Math.sin(i * Math.PI / 6)]); seg(c, 0.5, 0.9); L.push(x, y, 0.5, x, y, 11, 1.3, 0); }
      }
      n = L.length / 8; gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(L), gl.DYNAMIC_DRAW);
    },
    draw(m, eye, w, h, width, night) {
      if (!n) return; const u = P.u; gl.useProgram(P.p); gl.bindVertexArray(vao); gl.uniformMatrix4fv(u.m, false, m); gl.uniform3fv(u.eye, eye); gl.uniform2f(u.px, w / 2, h / 2);
      gl.disable(gl.CULL_FACE); gl.disable(gl.STENCIL_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.enable(gl.DEPTH_TEST); gl.depthMask(false);
      const pass = (f, k, c) => { gl.depthFunc(f); gl.uniform1f(u.w, k); gl.uniform4f(u.c, ...c); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); };
      pass(gl.GREATER, width, [0.85, 0.14, 0.11, 0.34]); pass(gl.LEQUAL, width + 2.2, night ? [0.06, 0.07, 0.1, 0.7] : [1, 1, 1, 0.8]); pass(gl.LEQUAL, width, [0.85, 0.14, 0.11, 1]);
      gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.bindVertexArray(null);
    },
  };
}
