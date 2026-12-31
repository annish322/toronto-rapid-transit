// fetches and unpacks one file of the city model, off the main thread. Format: tools/city3d/README.md
const R = 20037508.342789244, K = Math.cos(43.7 * Math.PI / 180), going = new Map();
const UNIT = 65535; // wall length that marks a rooftop unit

// room for vertices whose number is only known at the end: x y z height | id | façade style, seed | place along the wall, length of the wall. E holds the lowest and highest point of each wall
let cap = 1 << 16, B = new ArrayBuffer(cap * 16), S = new Int16Array(B), U = new Uint16Array(B), O = new Uint8Array(B), E = new Uint16Array(cap * 2), vn = 0, tcap = 1 << 17, I = new Uint32Array(tcap), tn = 0;
function room(v, t) { if (vn + v > cap) { while (vn + v > cap) cap *= 2; const N = new ArrayBuffer(cap * 16); new Uint8Array(N).set(O); B = N; S = new Int16Array(B); U = new Uint16Array(B); O = new Uint8Array(B); const F = new Uint16Array(cap * 2); F.set(E); E = F; } if (tn + t > tcap) { while (tn + t > tcap) tcap *= 2; const N = new Uint32Array(tcap); N.set(I); I = N; } }

// a small house arrives as a box with its true floor area, mean height and highest point: give it the pitched roof those imply
function pitched(P, H, seed) {
  const z = P[2], e = Math.round(Math.max(H * 0.45, 2 * z - H)), p = i => [P[i * 3], P[i * 3 + 1]], mid = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  let [a, b, c, d] = [p(0), p(1), p(2), p(3)]; if (Math.hypot(b[0] - a[0], b[1] - a[1]) < Math.hypot(c[0] - b[0], c[1] - b[1])) [a, b, c, d] = [b, c, d, a];
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]), w = Math.hypot(c[0] - b[0], c[1] - b[1]), hip = seed % 5 < 2 ? Math.min(0.42, w / l * 0.5) : 0, r = mid(mid(a, d, 0.5), mid(b, c, 0.5), hip), s = mid(mid(a, d, 0.5), mid(b, c, 0.5), 1 - hip);
  const V = []; for (const q of [a, b, c, d]) V.push(q[0], q[1], e); for (const q of [a, b, c, d]) V.push(q[0], q[1], 0); V.push(r[0], r[1], H, s[0], s[1], H);
  return [V.map(Math.round), [0, 1, 9, 0, 9, 8, 2, 3, 8, 2, 8, 9, 3, 0, 8, 1, 2, 9, 4, 5, 1, 4, 1, 0, 5, 6, 2, 5, 2, 1, 6, 7, 3, 6, 3, 2, 7, 4, 0, 7, 0, 3]];
}

// split a building into walls and roofs. Every wall knows its length, so windows can be spaced evenly and stay clear of the corners;
// curved walls are measured along the curve
function build(P, T, H, id, kind, seed, units) {
  const nt = T.length / 3, N = new Float32Array(nt * 3), done = new Uint8Array(nt), edges = new Map(), nv = P.length / 3; room(T.length + 48, T.length + 120);
  const vert = (v, u) => { const q = vn * 8; S[q] = P[v * 3]; S[q + 1] = P[v * 3 + 1]; S[q + 2] = P[v * 3 + 2]; U[q + 3] = H; U[q + 4] = id; O[vn * 16 + 10] = kind; O[vn * 16 + 11] = seed; S[q + 6] = u; U[q + 7] = 0; E[vn * 2] = 0; E[vn * 2 + 1] = H; return vn++; };
  for (let t = 0; t < nt; t++) { const a = T[t * 3] * 3, b = T[t * 3 + 1] * 3, c = T[t * 3 + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], wx = P[c] - P[a], wy = P[c + 1] - P[a + 1], wz = P[c + 2] - P[a + 2]; let x = uy * wz - uz * wy, y = uz * wx - ux * wz, z = ux * wy - uy * wx; const l = Math.hypot(x, y, z) || 1; N[t * 3] = x / l; N[t * 3 + 1] = y / l; N[t * 3 + 2] = z / l; }
  const wall = t => Math.abs(N[t * 3 + 2]) < 0.35 && Math.hypot(N[t * 3], N[t * 3 + 1]) > 0.5;
  for (let t = 0; t < nt; t++) if (wall(t)) for (let j = 0; j < 3; j++) { const a = T[t * 3 + j], b = T[t * 3 + (j + 1) % 3], k = a < b ? a * nv + b : b * nv + a, e = edges.get(k); e ? e.push(t) : edges.set(k, [t]); }
  const roof = new Map();
  for (let t = 0; t < nt; t++) if (!wall(t)) { done[t] = 1; for (let j = 0; j < 3; j++) { const v = T[t * 3 + j]; let q = roof.get(v); if (q === undefined) roof.set(v, q = vert(v, 0)); I[tn++] = q; } }
  for (let r = 0; r < nt; r++) {
    if (done[r]) continue; done[r] = 1; const at = new Map(), first = vn, Q = [[r, 1, -1, 0]]; let lo = 1e9, hi = -1e9;
    while (Q.length) {
      const [t, sg, sv, su] = Q.pop(), l = Math.hypot(N[t * 3], N[t * 3 + 1]), tx = -N[t * 3 + 1] / l * sg, ty = N[t * 3] / l * sg, s = sv < 0 ? T[t * 3] : sv;
      const u = [0, 1, 2].map(j => { const v = T[t * 3 + j]; return su + (P[v * 3] - P[s * 3]) * tx + (P[v * 3 + 1] - P[s * 3 + 1]) * ty; });
      for (let j = 0; j < 3; j++) { const v = T[t * 3 + j]; let q = at.get(v); if (q === undefined || Math.abs(S[q * 8 + 6] - u[j]) > 6) { q = vert(v, Math.max(-32000, Math.min(32000, Math.round(u[j])))); at.set(v, q); } I[tn++] = q; if (u[j] < lo) lo = u[j]; if (u[j] > hi) hi = u[j]; }
      for (let j = 0; j < 3; j++) { const a = T[t * 3 + j], b = T[t * 3 + (j + 1) % 3], e = edges.get(a < b ? a * nv + b : b * nv + a); for (const o of e) { if (done[o]) continue; const d = (N[o * 3] * N[t * 3] + N[o * 3 + 1] * N[t * 3 + 1]) * sg; if (Math.abs(d) < 0.8) continue; done[o] = 1; Q.push([o, d > 0 ? 1 : -1, a, u[j]]); } }
    }
    const L = Math.min(UNIT - 1, Math.round(hi - lo)), base = Math.round(lo); let zb = 65535, zt = 0; for (let q = first; q < vn; q++) { const z = Math.max(0, S[q * 8 + 2]); if (z < zb) zb = z; if (z > zt) zt = z; } for (let q = first; q < vn; q++) { E[q * 2] = zb; E[q * 2 + 1] = zt; U[q * 8 + 6] = Math.max(0, S[q * 8 + 6] - base); U[q * 8 + 7] = Math.max(1, L); }
  }
  // plant and stair heads on large flat roofs, set well inside the widest pieces of the roof
  if (units) { const top = []; for (let t = 0; t < nt; t++) if (Math.abs(N[t * 3 + 2]) > 0.98) { const a = T[t * 3] * 3, b = T[t * 3 + 1] * 3, c = T[t * 3 + 2] * 3, A = Math.hypot(P[b] - P[a], P[b + 1] - P[a + 1]), Bq = Math.hypot(P[c] - P[b], P[c + 1] - P[b + 1]), C = Math.hypot(P[a] - P[c], P[a + 1] - P[c + 1]), ar = Math.abs((P[b] - P[a]) * (P[c + 1] - P[a + 1]) - (P[c] - P[a]) * (P[b + 1] - P[a + 1])) / 2, r = 2 * ar / (A + Bq + C); if (r > 38 && P[a + 2] > H * 0.55) { const m = A >= Bq && A >= C ? [a, b] : Bq >= C ? [b, c] : [c, a], s = A + Bq + C; top.push([r, (P[a] * Bq + P[b] * C + P[c] * A) / s, (P[a + 1] * Bq + P[b + 1] * C + P[c + 1] * A) / s, P[a + 2], Math.atan2(P[m[1] + 1] - P[m[0] + 1], P[m[1]] - P[m[0]])]); } }
    top.sort((a, b) => b[0] - a[0]); top.slice(0, kind > 39 && kind < 44 ? 3 : 2).forEach(([r, x, y, z, g], n) => { const f = (seed * (n + 3) * 37 % 97) / 97, L = Math.min(r * 0.62, 26 + 46 * f), W = Math.min(r * 0.5, 18 + 24 * (1 - f)), h = 14 + Math.round(16 * f), c = Math.cos(g), s = Math.sin(g), b = vn, q = P; const V = []; for (const e of [z + h, z - 2]) for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) V.push(x + i * L * c - j * W * s, y + i * L * s + j * W * c, e); P = V.map(Math.round); for (let i = 0; i < 8; i++) { vert(i, 0); U[(vn - 1) * 8 + 7] = UNIT; } P = q; for (const i of [0, 1, 2, 0, 2, 3, 4, 5, 1, 4, 1, 0, 5, 6, 2, 5, 2, 1, 6, 7, 3, 6, 3, 2, 7, 4, 0, 7, 0, 3]) I[tn++] = b + i; }); }
}

function unpack(b, z, tx, ty) {
  let i = 0; const u = () => { let r = 0, s = 1, c; do { c = b[i++]; r += (c & 127) * s; s *= 128; } while (c & 128); return r; };
  const n = u(), len = [u(), u(), u(), u(), u(), u()]; let o = i; const Q = len.map(l => { const s = { i: o }; o += l; return s; });
  const G = s => { let r = 0, m = 1, c; do { c = b[s.i++]; r += (c & 127) * m; m *= 128; } while (c & 128); return r; }, Z = s => { const v = G(s); return v & 1 ? -(v + 1) / 2 : v / 2; };
  const cell = new Uint8Array(n), kind = new Uint8Array(n), ev = new Uint8Array(n), year = new Uint8Array(n), use = new Uint8Array(n), H = new Uint16Array(n), nv = new Uint32Array(n), nt = new Uint32Array(n);
  for (let k = 0; k < n; k++) { cell[k] = G(Q[0]); kind[k] = G(Q[0]); H[k] = Math.min(65535, G(Q[0])); nv[k] = G(Q[0]); nt[k] = G(Q[0]); ev[k] = G(Q[0]); year[k] = G(Q[0]); use[k] = G(Q[0]); }
  const at = new Uint32Array(n + 1), box = new Int16Array(n * 4), half = R / 2 ** z * K * 10, lim = v => Math.max(-32767, Math.min(32767, v)); let px = 0, py = 0; const parts = []; vn = tn = 0;
  for (let k = 0; k < n; k++) {
    px += Z(Q[1]); py += Z(Q[1]); const ox = px - half, oy = half - py, seed = (Math.imul(px * 73856093 ^ py * 19349663, 2654435761) >>> 24); let a = 0, c = 0, d = 0, x0 = 32767, x1 = -32767, y0 = 32767, y1 = -32767, P = new Array(nv[k] * 3), T = new Array(nt[k] * 3), p = 0;
    for (let j = 0; j < nv[k]; j++) { a += Z(Q[2]); c += Z(Q[3]); d += Z(Q[4]); const x = P[j * 3] = lim(ox + a), y = P[j * 3 + 1] = lim(oy + c); P[j * 3 + 2] = d; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    for (let j = 0; j < T.length; j++) { p += Z(Q[5]); T[j] = p; }
    box.set([x0, y0, x1, y1], k * 4); const t0 = at[k] = tn, m = kind[k];
    if (z === 13 && m < 32 && nv[k] === 8 && nt[k] === 10 && H[k] - P[2] > 6) [P, T] = pitched(P, H[k], seed);
    build(P, T, H[k], k, kind[k], seed, z === 15 && m > 31 && m < 160 && m !== 53 && (x1 - x0) * (y1 - y0) > 30000);
    if (!parts.length || parts[parts.length - 1].cell !== cell[k]) parts.push({ cell: cell[k], first: t0, count: 0, h: 0 }); const E = parts[parts.length - 1]; E.count = tn - E.first; E.h = Math.max(E.h, H[k] / 10);
  }
  at[n] = tn; return { z, x: tx, y: ty, vb: B.slice(0, vn * 16), eb: E.slice(0, vn * 2).buffer, kind: kind.buffer, ev: ev.buffer, year: year.buffer, use: use.buffer, ib: I.slice(0, tn).buffer, at: at.buffer, box: box.buffer, H: H.buffer, parts, n };
}

// ground cover: one byte per cell -> lawn, dry grass, tree cover, known, four bits each
function ground(b, w, h) { const o = new Uint16Array(w * h); for (let i = 0; i < o.length; i++) { const v = b[i]; o[i] = v === 255 ? 0 : (v % 6) * 3 << 12 | (Math.floor(v / 6) % 6) * 3 << 8 | Math.floor(v / 36) * 3 << 4 | 15; } return { px: o.buffer, w, h }; }
// trees: 64 cells, tallest first in each. x and y in the cell, height, kind, and the rank that decides how far away the tree is still drawn
function trees(b) {
  const D = new DataView(b.buffer, b.byteOffset), at = new Uint32Array(65); for (let c = 0; c < 64; c++) at[c + 1] = at[c] + D.getUint16(c * 2, true); const n = at[64], o = new ArrayBuffer(n * 16), P = new Uint16Array(o), C = new Uint8Array(o);
  for (let c = 0; c < 64; c++) { const m = at[c + 1] - at[c]; for (let i = at[c], j = 0; i < at[c + 1]; i++, j++) { const hi = b[128 + 2 * n + i], x = b[128 + i] | (hi & 15) << 8, y = b[128 + n + i] | (hi >> 4) << 8; P[i * 4] = (c & 7) * 4096 + x; P[i * 4 + 1] = (c >> 3) * 4096 + y; C[i * 8 + 4] = b[128 + 3 * n + i]; C[i * 8 + 5] = b[128 + 4 * n + i]; C[i * 8 + 6] = Math.floor(j / m * 255); C[i * 8 + 7] = (x * 31 + y * 17) & 255; } }
  // the same trees once more in rank order, so a far tile is one draw of its first few
  const L = new BigUint64Array(o), B = new Uint32Array(257); for (let i = 0; i < n; i++) B[C[i * 8 + 6] + 1]++; for (let i = 0; i < 256; i++) B[i + 1] += B[i]; for (let i = 0; i < n; i++) L[n + B[C[i * 8 + 6]]++] = L[i];
  return { vb: o, at: at.buffer };
}
function water(b) {
  let i = 0; const u = () => { let v = 0, s = 1, c; do { c = b[i++]; v += (c & 127) * s; s *= 128; } while (c & 128); return v; }, z = () => { const v = u(); return v & 1 ? -(v + 1) / 2 : v / 2; };
  const x = u(), y = u(), w = u(), h = u(), n = u(), V = new Float32Array(u() * 2), T = new Uint32Array(u()); let p = 0, q = 0; for (let k = 0; k < V.length; k += 2) { V[k] = p += z(); V[k + 1] = q += z(); } p = 0; for (let k = 0; k < T.length; k++) T[k] = p += z();
  return { x, y, w, h, n, vb: V.buffer, ib: T.buffer, shore: b.slice(i, i + w * n * h * n).buffer };
}
onmessage = async ({ data: q }) => {
  if (q.drop) { going.get(q.drop)?.abort(); return; }
  const ac = new AbortController(); going.set(q.id, ac);
  try {
    const r = await fetch(q.url, { signal: ac.signal }); if (!r.ok) throw new Error(r.status);
    const b = new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
    let out; if (q.all) { let i = 0; const u = () => { let v = 0, s = 1, c; do { c = b[i++]; v += (c & 127) * s; s *= 128; } while (c & 128); return v; }; const P = Array.from({ length: u() }, () => [u(), u(), u()]); out = P.map(([x, y, l]) => { const t = unpack(b.subarray(i, i + l), 13, x, y); i += l; return t; }); }
    else if (q.as) out = [{ as: q.as, x: q.x, y: q.y, z: q.z, ...(q.as === "ground" ? ground(b, q.w, q.h) : q.as === "trees" ? trees(b) : water(b)) }];
    else out = [unpack(b, q.z, q.x, q.y)];
    postMessage({ id: q.id, out }, out.flatMap(t => [t.vb, t.eb, t.kind, t.ev, t.year, t.use, t.ib, t.at, t.box, t.H, t.px, t.shore].filter(Boolean)));
  } catch (e) { postMessage({ id: q.id, err: e.name === "AbortError" ? "gone" : String(e.message) }); }
  going.delete(q.id);
};
