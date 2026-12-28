// fetches and unpacks one file of the city model, off the main thread. Format: tools/city3d/README.md
const R = 20037508.342789244, K = Math.cos(43.7 * Math.PI / 180), going = new Map();
function unpack(b, z, tx, ty) {
  let i = 0; const u = () => { let r = 0, s = 1, c; do { c = b[i++]; r += (c & 127) * s; s *= 128; } while (c & 128); return r; };
  const n = u(), len = [u(), u(), u(), u(), u(), u()]; let o = i; const S = len.map(l => { const s = { i: o }; o += l; return s; });
  const U = s => { let r = 0, m = 1, c; do { c = b[s.i++]; r += (c & 127) * m; m *= 128; } while (c & 128); return r; }, Z = s => { const v = U(s); return v & 1 ? -(v + 1) / 2 : v / 2; };
  const cell = new Uint8Array(n), kind = new Uint8Array(n), H = new Uint16Array(n), nv = new Uint32Array(n), nt = new Uint32Array(n); let V = 0, T = 0;
  for (let k = 0; k < n; k++) { cell[k] = U(S[0]); kind[k] = U(S[0]); H[k] = Math.min(65535, U(S[0])); V += nv[k] = U(S[0]); T += nt[k] = U(S[0]); }
  const vb = new ArrayBuffer(V * 12), s16 = new Int16Array(vb), u16 = new Uint16Array(vb), u8 = new Uint8Array(vb), ib = new Uint32Array(T * 3), at = new Uint32Array(n + 1), box = new Int16Array(n * 4);
  const half = R / 2 ** z * K * 10, lim = v => Math.max(-32767, Math.min(32767, v)); let px = 0, py = 0, v = 0, t = 0; const parts = [];
  for (let k = 0; k < n; k++) {
    px += Z(S[1]); py += Z(S[1]); const ox = px - half, oy = half - py, seed = (Math.imul(px * 73856093 ^ py * 19349663, 2654435761) >>> 24); let a = 0, c = 0, d = 0, x0 = 32767, x1 = -32767, y0 = 32767, y1 = -32767; const v0 = v;
    for (let j = 0; j < nv[k]; j++, v++) { a += Z(S[2]); c += Z(S[3]); d += Z(S[4]); const x = lim(ox + a), y = lim(oy + c), q = v * 6; s16[q] = x; s16[q + 1] = y; s16[q + 2] = d; u16[q + 3] = H[k]; u16[q + 4] = k; u8[v * 12 + 10] = kind[k]; u8[v * 12 + 11] = seed; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    box.set([x0, y0, x1, y1], k * 4); at[k] = t; let p = 0;
    if (!parts.length || parts[parts.length - 1].cell !== cell[k]) parts.push({ cell: cell[k], first: t, count: 0, h: 0 });
    for (let j = nt[k] * 3; j--;) { p += Z(S[5]); ib[t++] = v0 + p; } const P = parts[parts.length - 1]; P.count = t - P.first; P.h = Math.max(P.h, H[k] / 10);
  }
  at[n] = t; return { z, x: tx, y: ty, vb, ib: ib.buffer, at: at.buffer, box: box.buffer, H: H.buffer, parts, n };
}
onmessage = async ({ data: q }) => {
  if (q.drop) { going.get(q.drop)?.abort(); return; }
  const ac = new AbortController(); going.set(q.id, ac);
  try {
    const r = await fetch(q.url, { signal: ac.signal }); if (!r.ok) throw new Error(r.status);
    const b = new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
    let out; if (q.all) { let i = 0; const u = () => { let v = 0, s = 1, c; do { c = b[i++]; v += (c & 127) * s; s *= 128; } while (c & 128); return v; }; const P = Array.from({ length: u() }, () => [u(), u(), u()]); out = P.map(([x, y, l]) => { const t = unpack(b.subarray(i, i + l), 13, x, y); i += l; return t; }); }
    else out = [unpack(b, q.z, q.x, q.y)];
    postMessage({ id: q.id, out }, out.flatMap(t => [t.vb, t.ib, t.at, t.box, t.H]));
  } catch (e) { postMessage({ id: q.id, err: e.name === "AbortError" ? "gone" : String(e.message) }); }
  going.delete(q.id);
};
