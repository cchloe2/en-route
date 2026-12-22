// Carte interactive légère : fond de plan IGN en France, OpenStreetMap quand le trajet passe la frontière, déplacement, zoom, tracé et étiquettes.
const OSM = (z, x, y) => `https://tile.openstreetmap.org/${z}/${x}/${y}.png?`;
const IGN = (z, x, y) => `https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2&STYLE=normal&FORMAT=image/png&TILEMATRIXSET=PM&TILEMATRIX=${z}&TILEROW=${y}&TILECOL=${x}`;
const MIN = 5, MAX = 17, SIZE = 256;
const world = c => { const s = Math.sin(c.la * Math.PI / 180); return [(c.lo + 180) / 360 * SIZE, (.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * SIZE] };
const unworld = ([x, y]) => ({ lo: x / SIZE * 360 - 180, la: Math.atan(Math.sinh(Math.PI * (1 - 2 * y / SIZE))) * 180 / Math.PI });
const calm = () => matchMedia("(prefers-reduced-motion:reduce)").matches;

export class RoadMap {
  /** Change de fond : l'IGN ne détaille que la France. */
  world(on) {
    if (!!on === !!this.osm) return; this.osm = !!on; for (const i of this.tiles.values()) i.remove(); this.tiles.clear();
    const a = this.el.querySelector(".attr"); a.textContent = on ? "© OpenStreetMap" : "© IGN"; a.href = on ? "https://www.openstreetmap.org/copyright" : "https://geoservices.ign.fr/";
  }
  constructor(el, layout) {
    this.el = el; this.layout = layout; this.z = 6; this.c = world({ la: 46.6, lo: 2.4 }); this.tiles = new Map(); this.base = this.c;
    el.innerHTML = `<div class="tiles"></div><svg class="way" aria-hidden="true"></svg><div class="marks"></div>
      <div class="zoom"><button type="button" data-z="1" aria-label="Zoomer">+</button><button type="button" data-z="-1" aria-label="Dézoomer">−</button><button type="button" data-z="0" aria-label="Voir tout le trajet"><svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 7V3h4M13 3h4v4M17 13v4h-4M7 17H3v-4"/></svg></button></div>
      <a class="attr" href="https://geoservices.ign.fr/" target="_blank" rel="noopener">© IGN</a>`;
    [this.tl, this.svg, this.marks] = [".tiles", ".way", ".marks"].map(s => el.querySelector(s));
    this.bind();
    new ResizeObserver(() => { if (!el.clientWidth) return; if (this.box && !this.moved) this.fit(this.box, true); else this.draw(true) }).observe(el);
  }
  bind() {
    const el = this.el, P = new Map(); let gap = 0, dist = 0;
    el.tabIndex = 0;
    const at = e => { const r = el.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] };
    el.addEventListener("pointerdown", e => { if (e.target.closest("button,a") || e.button) return; el.setPointerCapture(e.pointerId); P.set(e.pointerId, at(e)); this.live = true; dist = 0; gap = 0; cancelAnimationFrame(this.af) });
    el.addEventListener("pointermove", e => {
      if (!P.has(e.pointerId)) return;
      const a = P.get(e.pointerId), b = at(e); P.set(e.pointerId, b);
      if (P.size === 1) { const k = 2 ** this.z; this.c = [this.c[0] - (b[0] - a[0]) / k, this.c[1] - (b[1] - a[1]) / k]; dist += Math.hypot(b[0] - a[0], b[1] - a[1]); if (dist > 3) { this.moved = true; this.draw() } }
      else { const [p, q] = [...P.values()], g = Math.hypot(p[0] - q[0], p[1] - q[1]); if (gap) this.zoomAt(this.z + Math.log2(g / gap), [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]); gap = g }
    });
    const up = e => { if (P.delete(e.pointerId)) { gap = 0; if (!P.size) this.draw(true) } };
    el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up);
    el.addEventListener("pointerleave", () => { if (!P.size) this.live = false });
    el.addEventListener("wheel", e => { // la molette défile la page tant qu'on n'a pas cliqué sur la carte
      if (!this.live && !e.ctrlKey) return; e.preventDefault();
      this.zoomAt(this.z - Math.sign(e.deltaY) * Math.min(.6, Math.abs(e.deltaY) / 220), at(e)); clearTimeout(this.wt); this.wt = setTimeout(() => this.draw(true), 120);
    }, { passive: false });
    el.addEventListener("dblclick", e => { if (!e.target.closest("button,a")) this.to(null, this.z + 1, at(e)) });
    el.addEventListener("click", e => { const b = e.target.closest("[data-z]"); if (!b) return; e.stopPropagation(); +b.dataset.z ? this.to(null, this.z + +b.dataset.z) : this.box && (this.moved = false, this.fit(this.box)) });
    el.addEventListener("keydown", e => {
      if (e.target !== el) return; const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (d) { const k = 90 / 2 ** this.z; this.c = [this.c[0] + d[0] * k, this.c[1] + d[1] * k]; this.moved = true; this.draw(true) } else if (e.key === "+") this.to(null, this.z + 1); else if (e.key === "-") this.to(null, this.z - 1); else return; e.preventDefault();
    });
  }
  zoomAt(z, [px, py]) {
    z = Math.max(MIN, Math.min(MAX, z)); const w = this.el.clientWidth / 2, h = this.el.clientHeight / 2, d = 1 / 2 ** this.z - 1 / 2 ** z;
    this.c = [this.c[0] + (px - w) * d, this.c[1] + (py - h) * d]; this.z = z; this.moved = true; this.draw();
  }
  to(c, z, at) { // déplacement animé
    z = Math.max(MIN, Math.min(MAX, z)); cancelAnimationFrame(this.af);
    if (!c && at) { const d = 1 / 2 ** this.z - 1 / 2 ** z; c = [this.c[0] + (at[0] - this.el.clientWidth / 2) * d, this.c[1] + (at[1] - this.el.clientHeight / 2) * d] }
    c = c || this.c; const a = this.c, z0 = this.z, t0 = performance.now(), end = () => { this.c = c; this.z = z; this.draw(true) };
    if (calm() || document.hidden) return end();
    const step = t => { const k = Math.min(1, Math.max(0, (t - t0) / 380)), e = 1 - (1 - k) ** 3; if (k >= 1) return end(); this.z = z0 + (z - z0) * e; this.c = [a[0] + (c[0] - a[0]) * e, a[1] + (c[1] - a[1]) * e]; this.draw(); this.af = requestAnimationFrame(step) };
    this.af = requestAnimationFrame(step);
  }
  fit(pts, now, max = 13) {
    this.box = pts; const W = this.el.clientWidth, H = this.el.clientHeight; if (!W || !H) return;
    const X = pts.map(world), x = X.map(p => p[0]), y = X.map(p => p[1]), mm = v => [v.reduce((a, b) => Math.min(a, b)), v.reduce((a, b) => Math.max(a, b))], [x0, x1] = mm(x), [y0, y1] = mm(y);
    const z = Math.min(max, Math.log2(Math.min((W - Math.min(140, W * .3)) / Math.max(1e-6, x1 - x0), (H - Math.min(130, H * .34)) / Math.max(1e-6, y1 - y0)))), c = [(x0 + x1) / 2, (y0 + y1) / 2];
    if (now) { cancelAnimationFrame(this.af); this.c = c; this.z = Math.max(MIN, z); this.draw(true) } else this.to(c, z);
  }
  /** lignes : [{ p: [{la, lo}], c: "classe" }] */
  lines(list) {
    const first = list[0]?.p[0]; this.base = first ? world(first) : this.c;
    this.svg.innerHTML = list.map(l => `<path class="${l.c}" d="M${l.p.map(p => { const [x, y] = world(p); return ((x - this.base[0]) * 4096).toFixed(2) + " " + ((y - this.base[1]) * 4096).toFixed(2) }).join("L")}"/>`).join("");
    this.drawIn();
  }
  /** le repère d'arrivée tombe à la fin du tracé, avec un petit rebond */
  drop() {
    const e = this.marks.querySelector(".from.to"); if (!e || !this.t0 || !e.animate) return;
    const at = this.t0 + 1350 - performance.now(); if (at < -700) return;
    e.animate([{ transform: "translateY(-46px)", opacity: 0 }, { transform: "translateY(0)", opacity: 1, offset: .55 }, { transform: "translateY(-9px)", offset: .75 }, { transform: "translateY(0)" }],
      { duration: 650, delay: at, easing: "cubic-bezier(.3,.6,.4,1)", fill: "backwards" });
  }
  /** un nouveau trajet se dessine du départ à l'arrivée ; un simple rafraîchissement reprend l'animation là où elle en était */
  drawIn() {
    const u = this.svg.querySelector(".u"); if (!u || !u.animate || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const e = u.getAttribute("d").split("L").pop().split(" ").map(Number), key = [this.base[0] * 4096, this.base[1] * 4096, e[0], e[1]].map(Math.round).join(), D = 1500; // départ et arrivée, à 10 km près
    if (key !== this.key) { this.key = key; this.t0 = performance.now(); this.drop() }
    const past = performance.now() - this.t0; if (past >= D + 600) return;
    const go = (p, from, len, o) => { p.setAttribute("pathLength", "1"); p.style.strokeDasharray = "1 1";
      p.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: Math.max(1, len), delay: from - past, easing: "linear", fill: "both", ...o })
        .finished.then(() => { p.style.strokeDasharray = ""; p.removeAttribute("pathLength") }, () => {}) };
    const R = [...this.svg.querySelectorAll(".r")], L = R.map(p => p.getTotalLength()), T = L.reduce((a, b) => a + b, 0) || 1, ease = t => 1 - (1 - t) ** 2.2; // départ franc, arrivée en douceur
    let acc = 0; R.forEach((p, i) => { const a = ease(acc / T) * D, b = ease((acc += L[i]) / T) * D; go(p, a, b - a) });
    go(u, 0, D, { easing: `linear(${Array.from({ length: 21 }, (_, i) => ease(i / 20).toFixed(3)).join(",")})` }); // même rythme que les tronçons
    for (const v of this.svg.querySelectorAll(".v")) v.animate([{ opacity: 0 }, { opacity: .75 }], { duration: 500, delay: D - past, fill: "backwards" });
  }
  px(c) { const [x, y] = world(c), k = 2 ** this.z; return [(x - this.c[0]) * k + this.el.clientWidth / 2, (y - this.c[1]) * k + this.el.clientHeight / 2] }
  bounds() { const k = 2 ** this.z, w = this.el.clientWidth / 2 / k, h = this.el.clientHeight / 2 / k, a = unworld([this.c[0] - w, this.c[1] + h]), b = unworld([this.c[0] + w, this.c[1] - h]); return { s: a.la, w: a.lo, n: b.la, e: b.lo } }
  draw(settled) {
    const W = this.el.clientWidth, H = this.el.clientHeight; if (!W || !H) return;
    const k = 2 ** this.z, iz = Math.max(MIN, Math.min(MAX, Math.round(this.z + (devicePixelRatio > 1.4 ? .6 : .1)))), n = 2 ** iz, s = k / n * SIZE, ox = W / 2 - this.c[0] * k, oy = H / 2 - this.c[1] * k;
    const want = new Set(), TILE = this.osm ? OSM : IGN;
    for (let y = Math.max(0, Math.floor(-oy / s)); y <= Math.min(n - 1, Math.floor((H - oy) / s)); y++) for (let x = Math.max(0, Math.floor(-ox / s)); x <= Math.min(n - 1, Math.floor((W - ox) / s)); x++) {
      const id = `${iz}/${x}/${y}`; want.add(id);
      if (!this.tiles.has(id)) { const i = new Image(); i.alt = ""; i.draggable = false; i.decoding = "async"; i.dataset.l = ""; i.onload = () => { delete i.dataset.l; delete i.dataset.e; this.clean() }; i.onerror = () => { i.dataset.e = 1; delete i.dataset.l; this.clean(); const r = +(i.dataset.r || 0) + 1; if (r < 5) { i.dataset.r = r; setTimeout(() => { if (i.isConnected) i.src = TILE(iz, x, y) + "&r=" + r }, 1500 * r) } }; i.src = TILE(iz, x, y); this.tl.append(i); this.tiles.set(id, i) }
    }
    this.want = want;
    for (const [id, i] of this.tiles) { const [z, x, y] = id.split("/").map(Number), t = k / 2 ** z * SIZE; i.style.cssText = `width:${t + .6}px;height:${t + .6}px;transform:translate3d(${x * t + ox}px,${y * t + oy}px,0);z-index:${z === iz ? 2 : 1}` }
    this.clean();
    const v = 4096 / k; this.svg.setAttribute("viewBox", `${(this.c[0] - this.base[0]) * 4096 - W / 2 * v} ${(this.c[1] - this.base[1]) * 4096 - H / 2 * v} ${W * v} ${H * v}`);
    if (settled || !this.mk || Math.abs(this.mk.z - this.z) > .25) { this.mk = { z: this.z, c: this.c }; this.marks.style.transform = ""; this.layout(this); this.drop() }
    else { const d = [(this.mk.c[0] - this.c[0]) * k, (this.mk.c[1] - this.c[1]) * k], r = k / 2 ** this.mk.z; this.marks.style.transform = `translate(${d[0]}px,${d[1]}px) scale(${r})` }
  }
  clean() { // les anciennes tuiles restent dessous tant que les nouvelles chargent
    const busy = [...this.want].some(id => "l" in (this.tiles.get(id)?.dataset || {}));
    for (const [id, i] of this.tiles) if (!this.want.has(id) && (!busy || this.tiles.size > 160)) { i.remove(); this.tiles.delete(id) }
  }
}
