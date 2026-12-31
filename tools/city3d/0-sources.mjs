// Turns the City's downloads into the small files that 3-pack.mjs and 5-ground.mjs read.
// node 0-sources.mjs <folder>    The folder holds tp/, st/ and hr/ as described in README.md; results land in it too
import fs from "fs";
const IN = process.argv[2] || ".", path = f => IN + "/" + f, first = (d, end) => path(d) + "/" + fs.readdirSync(path(d)).find(f => f.toLowerCase().endsWith(end));

{ // trees mapped from aerial photos: place (lng, lat) and height
  const b = fs.readFileSync(first("tp/x", ".shp")), n = (b.length - 100) / 28, at = new Float64Array(n * 2); for (let i = 0; i < n; i++) { at[i * 2] = b.readDoubleLE(100 + i * 28 + 12); at[i * 2 + 1] = b.readDoubleLE(100 + i * 28 + 20); } fs.writeFileSync(path("tp.f64"), Buffer.from(at.buffer));
  const f = fs.openSync(first("tp/x", ".dbf")), h = Buffer.alloc(64); fs.readSync(f, h, 0, 64, 0); const head = h.readUInt16LE(8), row = h.readUInt16LE(10), col = 1 + 11 + 200 + 38, o = new Float32Array(h.readUInt32LE(4)), B = Buffer.alloc(row * 20000);
  for (let i = 0; i < o.length; i += 20000) { const m = Math.min(20000, o.length - i); fs.readSync(f, B, 0, m * row, head + i * row); for (let j = 0; j < m; j++) o[i + j] = parseFloat(B.toString("latin1", j * row + col, j * row + col + 38)) || 0; }
  fs.writeFileSync(path("tp.h"), Buffer.from(o.buffer)); console.log("aerial trees", n);
}
{ // street trees: lng, lat, trunk size in cm, species
  const out = []; for (const l of fs.readFileSync(first("st", ".csv"), "utf8").split("\n").slice(1)) { const m = /\[\[(-?[\d.]+), (-?[\d.]+)\]\]/.exec(l); if (!m) continue; const q = []; let c = "", quoted = false; for (const ch of l) { if (ch === '"') quoted = !quoted; else if (ch === "," && !quoted) { q.push(c); c = ""; } else c += ch; } out.push([+m[1], +m[2], +q[8] || 0, q[7]]); }
  fs.writeFileSync(path("st.json"), JSON.stringify(out)); console.log("street trees", out.length);
}
{ // Heritage Register: one point for each property
  const b = fs.readFileSync(first("hr/x", ".shp")), o = new Set(); for (let p = 100; p < b.length;) { const t = b.readInt32LE(p + 8), q = t === 1 || t === 11 || t === 21 ? p + 12 : t === 8 ? p + 48 : 0; if (q) o.add(+b.readDoubleLE(q).toFixed(5) + "," + +b.readDoubleLE(q + 8).toFixed(5)); p += 8 + b.readInt32BE(p + 4) * 2; }
  fs.writeFileSync("heritage.json", JSON.stringify([...o].map(s => s.split(",").map(Number)))); console.log("heritage", o.size);
}
{ // OpenStreetMap water and land use, as OpenFreeMap tiles
  fs.mkdirSync(path("mvt"), { recursive: true }); const X = l => Math.floor((l / 360 + 0.5) * 16384), Y = l => Math.floor((0.5 - Math.log(Math.tan(Math.PI / 4 + l * Math.PI / 360)) / 2 / Math.PI) * 16384), T = []; for (let x = X(-79.76); x <= X(-79.02); x++) for (let y = Y(43.89); y <= Y(43.5); y++) if (!fs.existsSync(path(`mvt/${x}-${y}.pbf`))) T.push([x, y]);
  if (T.length) { const u = (await (await fetch("https://tiles.openfreemap.org/planet")).json()).tiles[0]; await Promise.all(Array.from({ length: 8 }, async () => { for (let t; t = T.pop();) { const [x, y] = t, r = await fetch(u.replace("{z}", 14).replace("{x}", x).replace("{y}", y)); if (!r.ok) throw new Error(x + "-" + y + " " + r.status); fs.writeFileSync(path(`mvt/${x}-${y}.pbf`), Buffer.from(await r.arrayBuffer())); } })); }
  console.log("map tiles", fs.readdirSync(path("mvt")).length);
}
