// What the 3D map knows about a point, beyond the building's shape: its address, zoning and heritage status, the walk
// to nearby stations, the footprint of each station, and the year scenarios of Future Toronto. Loaded when first needed.
const GIS = "https://gis.toronto.ca/arcgis/rest/services/", esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
const get = async (f, base, v) => { const r = await fetch(new URL(f + "?v=" + v, base)); if (!r.ok) throw new Error(f + " " + r.status); return r.json(); };

// ---- station footprints: data/footprints.json, made by tools/footprints.mjs, keyed by the station's page address ----
let FP = null;
export const footprints = (base, v) => FP || (FP = get("data/footprints.json", base, v).then(d => d.st).catch(e => { FP = null; throw e; }));
const inside = (x, y, r) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if ((r[i + 1] > y) !== (r[j + 1] > y) && x < (r[j] - r[i]) * (y - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c; };
// the TTC station whose building holds this point, or null
// the station a chosen building belongs to: its middle, or at least 40% of its floor plan, is inside a mapped station building
export function stationAt(F, ll, spread) {
  const pts = spread ? spread() : [], hit = (s, p) => { const x = Math.round((p[0] - s.c[0]) * 1e6), y = Math.round((p[1] - s.c[1]) * 1e6); return s.s.some(q => inside(x, y, q.r)); };
  for (const k in F) { const s = F[k]; if (Math.abs(ll[0] - s.c[0]) > .008 || Math.abs(ll[1] - s.c[1]) > .008) continue; if (hit(s, ll) || pts.length && pts.filter(p => hit(s, p)).length >= pts.length * .4) return s.n; }
  return null;
}
// what the outline shows, in words
export function shown(f) {
  const n = (k, a, b) => k === 1 ? "1 " + a : k + " " + (b || a + "s"), a = [f.s.length && n(f.s.length, "station building"), f.p.length && n(f.p.length, "platform"), f.e.length && n(f.e.length, "entrance") + (f.e.length === 1 ? ", marked by a post" : ", each marked by a post")].filter(Boolean);
  return `Outlined in red: ${a.length > 1 ? a.slice(0, -1).join(", ") + " and " + a.at(-1) : a[0]}.${f.u.length ? " Dashed: platforms below the street." : f.f.some(x => /^underground/i.test(x)) ? " The platforms are underground and are not mapped." : ""} <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a>`;
}

// ---- outside Toronto: data/around.json, made by tools/city3d/8-data.mjs ----
// The municipality a point is in, and where its building heights come from: the City of Mississauga's own model, or a laser
// survey from the air with its year. A few buildings are newer than the survey; their height is estimated from OpenStreetMap
let AR = null;
export const around = (base, v) => AR || (AR = get("data/around.json", base, v).then(d => ({ ...d, m: d.m.map(([n, R]) => [n, R.map(r => { let x = 0, y = 0; const o = []; for (let i = 0; i < r.length; i += 2) o.push(x += r[i], y += r[i + 1]); return o; })]) })).catch(e => { AR = null; throw e; }));
export function outside(A, ll, h) {
  const x = (ll[0] + 79.4) * 1e4, y = (ll[1] - 43.7) * 1e4, m = A.m.find(m => m[1].some(r => inside(x, y, r)))?.[0] || "", k = Math.floor((ll[0] / 360 + .5) * 8192) + "-" + Math.floor((.5 - Math.log(Math.tan(Math.PI / 4 + ll[1] * Math.PI / 360)) / 2 / Math.PI) * 8192), s = A.y[k], est = A.est.some(e => Math.abs(e[2] - h) < 2 && metres(e, ll) < 60);
  return { m, est, by: est ? "Estimated from the height or number of storeys mapped in OpenStreetMap. The building is newer than the survey of this area, so its height has not been measured and its shape is simplified." : m === "Mississauga" ? "Height of its highest point above the ground, from the City of Mississauga’s 3D model, updated from laser surveys of 2021 and 2024." : "Height of its highest point above the ground, measured from the air by laser" + (s ? `, ${s.length > 1 ? `${s[0]} to ${s[1]}` : s[0]}` : "") + ". Natural Resources Canada, CanElevation." };
}

// ---- what the city files say about a building: use, year and how its walls were drawn, each with its source ----
// The order of the names is fixed by tools/city3d/arch/4-classify.mjs
const USE = ["", "House", "Semi-detached house", "Townhouse or row house", "Apartments or condominiums", "Offices", "Shops or services", "Industrial", "Institution or public building", "Place of worship", "Hotel", "Mixed use", "Parking", "Other"];
const BY = ["", "OpenStreetMap", "City of Toronto building permits", "City of Toronto apartment building registry", "City of Mississauga"], YBY = { 2: "City of Toronto apartment building registry", 3: "City of Mississauga", 4: "OpenStreetMap", 5: "Wikidata" };
// does it stand today? tools/city3d/status decides, from the laser survey of 2023, OpenStreetMap and the City's active permits
const STATUS = { 1: ["Under construction", "The shape and height are the planned ones, from the City’s 3D model. How far it has risen is not recorded here."],
  2: ["Finished since the 2023 laser survey", "The shape and height are the planned ones, from the City’s 3D model, not a measurement."],
  3: ["Height estimated", "It is newer than the survey or model this area is drawn from. Its height is worked out from OpenStreetMap, mostly from the number of storeys."],
  5: ["Added from a laser survey", "The city’s building data lacks it or shows it much too low. Its outline is from OpenStreetMap and its height was measured from the air."],
  4: ["Not confirmed", "This shape comes from a City planning model. No other record we checked shows whether it stands."] };
export function facts(f) {
  const use = f.useBy > 0 && f.useBy < 5 && f.use < 13 && USE[f.use], rows = [use && [f.use < 3 ? "Type" : "Use", use, BY[f.useBy]], f.year && (f.yearBy === 1 ? ["New-building permit at this address", f.year, "City of Toronto building permits"] : YBY[f.yearBy] && ["Built", f.year, YBY[f.yearBy]])].filter(Boolean);
  const s = STATUS[f.status];
  return `${s ? `<p><b>Status:</b> ${s[0]}. ${s[1]}</p>` : ""}${rows.map(r => `<p><b>${r[0]}:</b> ${r[1]} <small>(${r[2]})</small></p>`).join("")}<p class="nt">${f.status === 1 ? "Drawn as a bare frame because it is not finished." : [(s ? "N" : "The shape is measured, but n") + "o record of this building’s materials was found. Its colours and windows are a general look for its likely use, size and age.", "Wall material from OpenStreetMap. The window pattern is generalized.", "Wall colour from OpenStreetMap. The window pattern is generalized.", "Materials and window pattern follow a photograph of this building, simplified."][f.look]}</p>`;
}

// ---- address, zoning and heritage, asked of the City's own map service when a building is chosen ----
// The point is sent to the City of Toronto and nowhere else. Zoning is what the rules allow, not what is inside today
export const ZONE = { 0: "Residential", 1: "Parks and open space", 2: "Utility and transportation", 4: "Employment", 5: "Institutional", 6: "Commercial, residential and employment", 101: "Residential apartment", 201: "Commercial", 202: "Commercial and residential" };
const ask = async (l, ll, d, f, n) => { const r = await fetch(`${GIS}${l}/query?` + new URLSearchParams({ f: "json", geometry: ll.map(x => x.toFixed(6)).join(), geometryType: "esriGeometryPoint", inSR: "4326", spatialRel: "esriSpatialRelIntersects", distance: d, units: "esriSRUnit_Meter", outFields: f, returnGeometry: "false", resultRecordCount: n }), { signal: AbortSignal.timeout(9000) }); if (!r.ok) throw new Error("gis " + r.status); const j = await r.json(); if (j.error) throw new Error("gis"); return j.features.map(x => x.attributes); };
const K = Math.cos(43.7 * Math.PI / 180) * 111320, metres = (a, b) => Math.hypot((a[0] - b[0]) * K, (a[1] - b[1]) * 111132);
// has: does the building's outline hold a point? An address inside it beats a nearer one next door
export async function lookup(ll, has) {
  const [ad, zn, he] = await Promise.allSettled([ask("cot_geospatial27/MapServer/101", ll, 90, "ADDRESS_FULL,PLACE_NAME,GENERAL_USE,LONGITUDE,LATITUDE", 60), ask("cot_geospatial11/MapServer/3", ll, 0, "ZN_LU_CATEGORY,ZN_ZONE,ZN_STRING", 1), ask("cot_geospatial11/MapServer/56", ll, 45, "ADDRESS,STATUS,DETAILS,LONGITUDE,LATITUDE", 5)]);
  if ([ad, zn, he].every(x => x.status === "rejected")) throw new Error("gis");
  const A = (ad.value || []).filter(a => a.ADDRESS_FULL).map(a => ({ n: a.ADDRESS_FULL, p: a.PLACE_NAME, u: a.GENERAL_USE, ll: [a.LONGITUDE, a.LATITUDE] })).map(a => ({ ...a, in: has(a.ll), m: metres(a.ll, ll) })).sort((a, b) => b.in - a.in || a.m - b.m), z = zn.value?.[0], h = (he.value || []).find(x => has([x.LONGITUDE, x.LATITUDE]));
  const a = A[0] && (A[0].in || A[0].m < 35) ? A[0] : null, use = a?.in && a.u && !/unknown/i.test(a.u) ? a.u : "";
  return { address: a?.n || "", exact: !!a?.in, place: A.find(x => x.in && x.p)?.p || "", use, zone: z ? ZONE[z.ZN_LU_CATEGORY] || "" : "", code: z?.ZN_STRING || z?.ZN_ZONE || "", heritage: h ? { s: h.STATUS || "", d: h.DETAILS || "" } : null };
}
export const zoneTiles = only => GIS + "cot_geospatial11/MapServer/export?bbox={bbox-epsg-3857}&bboxSR=3857&imageSR=3857&size=512,512&format=png32&transparent=true&layers=show:3&f=image" + (only ? "&layerDefs=" + encodeURIComponent(JSON.stringify({ 3: `ZN_LU_CATEGORY IN (${only.join()})` })) : "");
// the City's own key for those colours
let LG = null; export const zoneKey = only => (LG || (LG = fetch(GIS + "cot_geospatial11/MapServer/legend?f=json").then(r => r.json()).then(j => j.layers.find(l => l.layerId === 3).legend).catch(e => { LG = null; throw e; }))).then(l => l.filter(x => !only || only.includes(+x.values[0])).map(x => [ZONE[x.values[0]] || x.label, "data:image/png;base64," + x.imageData]));

// ---- walking distance from a point to the nearest stations, on the City's pedestrian network ----
export function walks(net, ll, max = 2000) { const { W, N, D } = net, s = W.snap(N, ...W.grid(...ll), 300); if (!s) return null; const d = W.reach(N, W.ends(N, s), max); return D.ST.filter(x => x[3] < 2).map(x => ({ n: x[0], m: Math.min(...x[4].map(e => W.to(N, d, e, [s]))) })).filter(x => x.m <= max).sort((a, b) => a.m - b.m).slice(0, 3); }

// ---- Future Toronto: what each year shows ----
// The City publishes no completion dates, so a year is a stated assumption, not a forecast. stages: 3 permit issued, 1 approved, 0 under review.
// firm: transit works with a date on their owner's own schedule. open: lines under construction, assumed open. plan: lines in design or only proposed
export const YEARS = [
  { y: 2026, t: "What stands today", stages: [], why: "The buildings and lines that exist now." },
  { y: 2030, t: "If every permitted project is finished", stages: [3], lines: ["build"], why: "Adds approved projects where the City has already issued a building permit. No new line has an official opening date by 2030, so lines under construction stay dashed." },
  { y: 2035, t: "If every approved project is finished", stages: [3, 1], open: true, lines: ["build"], why: "Adds the rest of the approved projects and assumes the lines under construction now are open." },
  { y: 2040, t: "If every active proposal is finished", stages: [3, 1, 0], open: true, lines: ["build", "design", "study"], why: "Adds projects still under review, and shows lines that are only in design or proposed." },
];
export const FIRM = [[2027, "King station: elevators", "king-access"], [2027, "Islington station: elevators", "islington-access"], [2028, "Old Mill station: elevators", "old-mill-access"]];
export { esc, metres, get };
