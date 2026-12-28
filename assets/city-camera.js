// One controller for every way the 3D map moves. Wheel, buttons and keys feed the same spring,
// so speed never jumps; journeys use MapLibre's own flyTo, with a length that fits the distance.
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const turn = d => ((d + 540) % 360) - 180;

// how far the camera leans at each zoom: a gentle look down on the whole city, closer to the horizon near the street
export const lean = z => 40 + 24 * smooth(10, 16.2, z);

const ZOOM_K = 8.8;       // spring rate for zoom, per second. Critically damped: no overshoot
const TURN_K = 12;
const PIXEL = 0.0032;     // zoom levels per wheel pixel: one mouse notch (100 px) is about a third of a level
const PINCH = 0.011;      // trackpad pinches arrive as small ctrl+wheel steps
const LEAD = 1.7;         // the target may run this many levels ahead, so a fast spin cannot throw the camera

export function camera(map, { calm = false, keys = null, wheel = true } = {}) {
  const cv = map.getCanvas(), s = { z: 0, vz: 0, zt: null, tilt: 0, auto: true, at: null, px: null, vx: 0, vy: 0, vb: 0, bt: null, pt: null, b: 0, p: 0, vbt: 0, vpt: 0 };
  const held = new Set(); let raf = 0, last = 0, flying = 0, mine = false;

  // critically damped step: exact for any frame length, so 30 and 144 fps move alike
  const spring = (x, v, to, k, dt) => { const e = Math.exp(-k * dt), d = x - to, q = (v + k * d) * dt; return [to + (d + q) * e, (v - k * q) * e]; };

  const wake = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } };
  const quiet = () => s.zt === null && s.bt === null && !held.size && Math.hypot(s.vx, s.vy) < 4 && Math.abs(s.vb) < 0.6;
  const rest = () => { s.zt = s.bt = s.pt = null; s.vz = s.vx = s.vy = s.vb = s.vbt = s.vpt = 0; };
  const apply = o => { mine = true; map.easeTo({ ...o, duration: 0, animate: false, essential: true }); mine = false; };

  function tick(t) {
    raf = 0; const dt = clamp((t - last) / 1000, 0.001, 0.05); last = t;
    if (flying) return;
    // zoom and tilt together, around the point under the cursor
    if (s.zt !== null) {
      [s.z, s.vz] = calm ? [s.zt, 0] : spring(s.z, s.vz, s.zt, ZOOM_K, dt);
      const done = Math.abs(s.zt - s.z) < 0.0008 && Math.abs(s.vz) < 0.004; if (done) s.z = s.zt;
      const o = { zoom: s.z }; if (s.auto) o.pitch = clamp(lean(s.z) + s.tilt, 0, 76);
      if (s.at) o.around = s.at; apply(o); if (done) { s.zt = null; s.vz = 0; }
    }
    // turning by middle-drag
    if (s.bt !== null) {
      [s.b, s.vbt] = calm ? [s.bt, 0] : spring(s.b, s.vbt, s.bt, TURN_K, dt); [s.p, s.vpt] = calm ? [s.pt, 0] : spring(s.p, s.vpt, s.pt, TURN_K, dt);
      const done = Math.abs(s.b - s.bt) < 0.02 && Math.abs(s.p - s.pt) < 0.02; apply({ bearing: s.b, pitch: s.p }); if (done) { s.bt = s.pt = null; s.vbt = s.vpt = 0; }
    }
    // keys: reach full speed and stop over about a fifth of a second
    let x = 0, y = 0, r = 0; for (const k of held) { const d = KEYS[k]; x += d[0]; y += d[1]; r += d[2] || 0; }
    const n = Math.hypot(x, y) || 1, a = calm ? 1 : 1 - Math.exp(-dt * 9), V = 780;
    s.vx += (x / n * V - s.vx) * a; s.vy += (y / n * V - s.vy) * a; s.vb += (r * 75 - s.vb) * a;
    if (Math.hypot(s.vx, s.vy) >= 4) { mine = true; map.panBy([s.vx * dt, s.vy * dt], { duration: 0, animate: false }); mine = false; }
    if (Math.abs(s.vb) >= 0.6) apply({ bearing: map.getBearing() + s.vb * dt });
    if (!quiet()) raf = requestAnimationFrame(tick); else s.vx = s.vy = s.vb = 0;
  }

  // zoom by dz levels, holding still whatever is at px
  function zoomBy(dz, px) {
    halt();
    if (s.zt === null) { s.z = map.getZoom(); s.vz = 0; s.zt = s.z; const p = map.getPitch(); s.auto = p > 12; s.tilt = p - lean(s.z); s.px = null; }
    // a new anchor only when the pointer has really moved, so the ground does not slide during a long scroll
    if (px && (!s.px || Math.hypot(px.x - s.px.x, px.y - s.px.y) > 6)) { s.px = px; s.at = ground(px); }
    if (!px) { s.px = null; s.at = null; }
    s.zt = clamp(clamp(s.zt + dz, s.z - LEAD, s.z + LEAD), map.getMinZoom(), map.getMaxZoom()); wake();
  }
  // the place under a screen point; points near or above the horizon have none that is useful
  function ground(px) {
    const h = cv.clientHeight, p = map.getPitch(), top = p > 50 ? h * (0.12 + 0.018 * (p - 50)) : 0;
    return map.unproject([px.x, Math.max(px.y, top)]);
  }

  function halt() { if (flying) { flying = 0; map.stop(); } }
  function stop() { halt(); rest(); cancelAnimationFrame(raf); raf = 0; }

  // ---- journeys ----
  function fly(o) {
    const vel = flying ? 0.9 : Math.min(0.9, Math.abs(s.vz) / 3 + Math.hypot(s.vx, s.vy) / 1200); // keep moving when a new journey starts mid-flight
    rest(); cancelAnimationFrame(raf); raf = 0; map.stop();
    if (calm) { flying = 0; map.jumpTo(o); return 0; }
    const c = map.getCenter(), z0 = map.getZoom(), z1 = o.zoom ?? z0, to = o.center ? [o.center.lng ?? o.center[0], o.center.lat ?? o.center[1]] : [c.lng, c.lat];
    const m = Math.hypot((to[0] - c.lng) * 80560, (to[1] - c.lat) * 111132), scr = m / (56590 / 2 ** Math.min(z0, z1) * cv.clientWidth), dt = Math.abs(turn((o.bearing ?? map.getBearing()) - map.getBearing()));
    const T = clamp(850 + 430 * Math.abs(z1 - z0) + 1150 * Math.log2(1 + scr) + 5 * dt, 900, 5600);
    // ease: starts at the speed the camera already has, ends at rest
    const ease = k => { const h = k * k * k * (k * (6 * k - 15) + 10); return vel ? h + vel * k * (1 - k) ** 3 : h; };
    const id = ++fly.n; flying = id;
    const end = () => { if (flying === id) flying = 0; };
    map.flyTo({ curve: 1.25, easing: ease, duration: T, essential: true, ...o });
    map.once("moveend", end); return T;
  }
  fly.n = 0;

  // ---- input ----
  const KEYS = keys || {};
  let away = 0; // when the page itself was last scrolling
  const outside = e => { if (!cv.contains(e.target)) away = performance.now(); };
  function onWheel(e) {
    const now = performance.now(), px = e.deltaY * (e.deltaMode === 1 ? 34 : e.deltaMode === 2 ? 400 : 1);
    if (!e.ctrlKey) {
      if (now - away < 260) { away = now; return; }                                     // the page is mid-scroll: let it pass over the map
      if (px > 0 && s.zt === null && map.getZoom() <= map.getMinZoom() + 0.02) return;  // fully zoomed out: hand the wheel back to the page
    }
    e.preventDefault(); e.stopPropagation();
    if (Math.abs(e.deltaY) < Math.abs(e.deltaX)) return;
    const r = cv.getBoundingClientRect();
    onuse(); zoomBy(-clamp(px, -240, 240) * (e.ctrlKey ? PINCH : PIXEL), { x: e.clientX - r.left, y: e.clientY - r.top });
  }
  let onuse = () => {};
  if (wheel) { map.scrollZoom.disable(); map.doubleClickZoom.disable(); cv.addEventListener("wheel", onWheel, { passive: false }); addEventListener("wheel", outside, { passive: true });
    map.on("dblclick", e => { onuse(); zoomBy(e.originalEvent.shiftKey ? -1.2 : 1.2, e.point); }); }
  map.zoomIn = () => { onuse(); zoomBy(0.9); return map; }; map.zoomOut = () => { onuse(); zoomBy(-0.9); return map; };

  // a hand on the map wins at once
  const grab = e => { if (e.button === 1) { e.preventDefault(); return; } if (flying || !quiet()) { stop(); onuse(); } };
  cv.addEventListener("mousedown", grab); cv.addEventListener("touchstart", grab, { passive: true });
  cv.addEventListener("pointerdown", e => { if (e.button === 1) { stop(); onuse(); s.b = s.bt = map.getBearing(); s.p = s.pt = map.getPitch(); cv.setPointerCapture(e.pointerId); } });
  cv.addEventListener("pointermove", e => { if (!(e.buttons & 4)) return; if (s.bt === null) { s.b = s.bt = map.getBearing(); s.p = s.pt = map.getPitch(); } s.bt += e.movementX * 0.4; s.pt = clamp(s.pt - e.movementY * 0.32, 0, 76); wake(); });
  map.on("movestart", e => { if (!mine && !flying && e.originalEvent) rest(); });

  if (keys) {
    map.keyboard.disable();
    const typing = e => e.target.closest?.("input:not([type=checkbox]),select,textarea,[role=dialog]");
    addEventListener("keydown", e => {
      if (e.ctrlKey || e.metaKey || e.altKey || typing(e) || !cv.offsetParent) return;
      const own = e.target === cv, arrow = own && { ArrowUp: "KeyW", ArrowDown: "KeyS", ArrowLeft: "KeyA", ArrowRight: "KeyD" }[e.code];
      if (own && /^(Equal|Minus|NumpadAdd|NumpadSubtract)$/.test(e.code)) { e.preventDefault(); onuse(); zoomBy(/Add|Equal/.test(e.code) ? 0.6 : -0.6); return; }
      if (arrow && e.shiftKey) { e.preventDefault(); onuse(); halt(); if (s.bt === null) { s.b = s.bt = map.getBearing(); s.p = s.pt = map.getPitch(); } if (arrow === "KeyA") s.bt -= 12; if (arrow === "KeyD") s.bt += 12; if (arrow === "KeyW") s.pt = clamp(s.pt + 8, 0, 76); if (arrow === "KeyS") s.pt = clamp(s.pt - 8, 0, 76); wake(); return; }
      const k = arrow || (KEYS[e.code] && e.code); if (!k) return; if (arrow) e.preventDefault(); if (e.repeat) return;
      onuse(); halt(); held.add(k); arrows[e.code] = k; wake();
    });
    const arrows = {}; addEventListener("keyup", e => { const k = arrows[e.code]; if (k) held.delete(k); }); addEventListener("blur", () => held.clear());
  }
  return { fly, zoomBy, stop, get flying() { return !!flying; }, get busy() { return !!flying || !quiet(); }, set onuse(f) { onuse = f; } };
}
