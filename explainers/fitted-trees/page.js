/* Draws the explainer from data.json (written by export.py). Plain script, no library.
   Order: small helpers, marks and tooltip, the line-chart function, one function per section, start.
   Colours are CSS custom properties, so a theme change needs no redraw; charts are redrawn when their width changes. */
(function () {
"use strict";

let D;                                              // the data
const $ = id => document.getElementById(id);
const NS = "http://www.w3.org/2000/svg";

// ------------------------------------------------------------------ helpers
function make(node, attrs, kids) {
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || (v === false && !k.startsWith("aria-"))) continue;
    if (k === "text") node.textContent = v;
    else if (k === "on") for (const [e, f] of Object.entries(v)) node.addEventListener(e, f);
    else node.setAttribute(k, v === true && !k.startsWith("aria-") ? "" : v);
  }
  for (const c of kids) if (c != null && c !== "") node.append(c);
  return node;
}
const h = (tag, attrs, ...kids) => make(document.createElement(tag), attrs, kids);
const s = (tag, attrs, ...kids) => make(document.createElementNS(NS, tag), attrs, kids);
const N = v => v == null ? NaN : v === "inf" ? Infinity : v === "-inf" ? -Infinity : +v;    // numbers as export.py writes them
const ok = Number.isFinite;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const range = (n, a = 0) => Array.from({ length: n }, (_, i) => a + i);
const last = a => a[a.length - 1];

const minus = t => t.replace("-", "\u2212");
const fix = (v, n = 2) => { v = N(v); return Number.isNaN(v) ? "\u2013" : !ok(v) ? "\u221e" : minus(v.toFixed(n)); };
const int = v => ok(N(v)) ? Math.round(N(v)).toLocaleString("en-US") : "\u2013";
const step = v => { v = N(v); return Number.isNaN(v) ? "\u2013" : !ok(v) ? "never" : v < 1 ? "0" : int(v); };
const params = v => { v = N(v); return !ok(v) ? "\u2013" : v >= 1e6 ? `${(v / 1e6).toFixed(1)} million` : v >= 1e3 ? `${(v / 1e3).toFixed(0)} thousand` : int(v); };
const percent = v => { if (!ok(N(v))) return "\u2013"; const x = 100 * N(v); return `${x > 99 && x < 100 ? x.toFixed(1) : +x.toPrecision(2)}%`; };
const ordinal = n => n + (["th", "st", "nd", "rd"][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] || "th");
const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
const sci = v => v >= 0.01 ? String(+v.toPrecision(2)) : `10${[...String(Math.round(Math.log10(v)))].map(c => c === "-" ? "\u207b" : "\u2070\u00b9\u00b2\u00b3\u2074\u2075\u2076\u2077\u2078\u2079"[+c]).join("")}`;

// A step of a path in a list: a position, "last", or the name of an entry (a comparison "A vs B"; a row [name, value]) as slug() writes it
const named = e => slug(Array.isArray(e) ? String(e[0]) : e && e.A ? `${e.A} vs ${e.B}` : "");
const pick = (o, k) => !Array.isArray(o) || /^\d+$/.test(k) ? o[k] : k === "last" ? last(o) : o.find(e => named(e) === k);
const at = path => path.split(".").reduce((o, k) => o == null ? undefined : pick(o, k), D);
// data-reach="learners.ln-real": the step at which that learner's loss on real text is first at or below the value,
// interpolated in the logarithm of the step, as the "Step eq." column of the report's table of learners
const reach = (q, y) => {
  const r = q ? q.real.map(N) : [], j = r.findIndex(v => v <= y);
  if (j < 1) return null;
  const a = Math.log(at0(N(q.step[j - 1]))), w = (r[j - 1] - y) / Math.max(r[j - 1] - r[j], 1e-12);
  return Math.exp(a + w * (Math.log(N(q.step[j])) - a));
};
// a value that the data file holds; used for results that arrive late (data-else, data-max, data-show, data-hide)
const have = p => { const v = at(p); return v != null && !(typeof v === "number" && Number.isNaN(v)); };
// <span data-value="path" [data-else="path"] [data-minus] [data-over] [data-abs] [data-max="path"] [data-reach] [data-format]>
// data-else: the path read while the first holds no value; data-max: the larger of the value and that of a second path, if it has one.
// On any element, data-show="path" hides it until the path holds a value, and data-hide="path" hides it from then on.
function fillValues() {
  for (const e of document.querySelectorAll("[data-show], [data-hide]")) e.hidden = e.dataset.show ? !have(e.dataset.show) : have(e.dataset.hide);
  for (const e of document.querySelectorAll("[data-value]")) {
    if (e.closest("[data-show][hidden], [data-hide][hidden]")) { e.textContent = ""; continue; }
    const f = e.dataset.format || "2", raw = at(e.dataset.else && !have(e.dataset.value) ? e.dataset.else : e.dataset.value);
    let v = raw;
    if (e.dataset.minus) v = N(raw) - N(at(e.dataset.minus));
    if (e.dataset.over) v = N(v) / N(at(e.dataset.over));
    if (e.dataset.abs != null && v != null) v = Math.abs(N(v));
    if (e.dataset.max && v != null && have(e.dataset.max)) v = Math.max(N(v), N(at(e.dataset.max)));
    if (e.dataset.reach && v != null) v = reach(at(e.dataset.reach), N(v));
    const missing = v == null || Number.isNaN(v);
    e.classList.toggle("missing", missing);
    e.textContent = missing ? "n/a" : f === "text" ? v : f === "int" ? int(v) : f === "params" ? params(v) :
      f === "percent" ? percent(v) : f === "steps" ? step(v) : f === "about" ? int(N(v) < 100 ? N(v) : 5 * Math.round(N(v) / 5)) : fix(v, +f);
  }
}

// ------------------------------------------------------------------ families, marks
const FAMILY = {                                    // name in the pickers, colour token, mark; open marks: derived from the tree
  real: ["real text", "real", "circle"], gpt: ["transformer", "gpt", "star"], ngram: ["n-grams", "ngram", "bar"],
  hmm: ["chain", "chain", "circle"], tree: ["tree", "tree", "up"], ftree: ["factored tree", "ftree", "diamond"],
  shifted: ["shifted tree", "shifted", "right"], pcfg: ["grammar", "grammar", "plus"], born: ["Born tree", "born", "square"],
  fshifted: ["shifted factored tree", "fshifted", "slant"], lhmm: ["lexicalised chain", "lhmm", "cross"],
  lftree: ["lexicalised factored tree", "lftree", "hex"], ltree: ["lexicalised tree", "lftree", "hex"],
  hardened: ["hardened tree", "hardened", "up", true], pruned: ["pruned tree", "pruned", "down", true], other: ["other", "ngram", "circle"]
};
const ORDER = ["gpt", "ngram", "hmm", "tree", "ftree", "shifted", "fshifted", "pcfg", "born", "hardened", "pruned", "lhmm", "ltree", "lftree", "other"];
const LEXICAL = ["lhmm", "lftree", "ltree"];
const NEW = "\u2009\u2020";                       // after the name of an exploratory model (amendment B), explained in #read-exploratory
const fam = f => FAMILY[f] || FAMILY.other;
const colour = f => `var(--${fam(f)[1]})`;
const size = l => `var(--s${clamp(l, 0, 6)})`;      // colour of a block of 2^l tokens
const DASH = [null, "7 4", "2 4", "11 4 2 4"];
const slug = k => k.replace(/[^\w-]/g, "-");
const tint = k => D.models[k] && D.models[k].colour ? `var(--m-${slug(k)})` : colour((D.models[k] || {}).family);   // of one model
function shades() {                                 // the shade of every model, as in the report: lighter for smaller sizes
  const hex = /^#[0-9a-f]{6}$/i, set = field => Object.entries(D.models).filter(([, m]) => hex.test(m[field])).map(([k, m]) => `--m-${slug(k)}:${m[field]}`).join(";");
  document.head.append(h("style", { text: `:root{${set("colour")}}@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){${set("colour_dark")}}}:root[data-theme="dark"]{${set("colour_dark")}}` }));
}
const label = k => D.models[k] ? D.models[k].label + (D.models[k].exploratory ? NEW : "") : k;
const lname = q => q.label + (q.exploratory ? NEW : "");     // a learner
const plain = m => !m.variant || m.variant.startsWith("scale");   // not permuted, not with one rule; another initial scale is a plain fit
function dash(key) {                                // within a family the lowest loss is solid, the next dashed, ...
  const f = D.models[key].family, ks = D.order.filter(k => D.models[k].family === f);
  ks.sort((a, b) => (N(D.models[a].ce) || Infinity) - (N(D.models[b].ce) || Infinity) || 0);
  return DASH[ks.indexOf(key) % DASH.length];
}
function shape(kind, x, y, r) {
  const p = a => "M" + a.map(([i, j]) => `${(x + i * r).toFixed(1)},${(y + j * r).toFixed(1)}`).join("L") + "Z";
  if (kind === "up") return p([[0, -1.2], [1.15, .85], [-1.15, .85]]);
  if (kind === "down") return p([[0, 1.2], [1.15, -.85], [-1.15, -.85]]);
  if (kind === "right") return p([[1.2, 0], [-.85, 1.15], [-.85, -1.15]]);
  if (kind === "diamond") return p([[0, -1.3], [1.3, 0], [0, 1.3], [-1.3, 0]]);
  if (kind === "slant") return p([[-.45, -1.05], [1.45, -1.05], [.45, 1.05], [-1.45, 1.05]]);
  if (kind === "cross") { const a = .36, b = 1.15; return p([[-b, -b + a], [-b + a, -b], [0, -a], [b - a, -b], [b, -b + a], [a, 0], [b, b - a], [b - a, b], [0, a], [-b + a, b], [-b, b - a], [-a, 0]]); }
  if (kind === "hex") return p(range(6).map(i => [1.2 * Math.cos(Math.PI / 3 * i), 1.2 * Math.sin(Math.PI / 3 * i)]));
  if (kind === "square") return p([[-.92, -.92], [.92, -.92], [.92, .92], [-.92, .92]]);
  if (kind === "bar") return p([[-.4, -1.2], [.4, -1.2], [.4, 1.2], [-.4, 1.2]]);
  if (kind === "plus") return p([[-.42, -1.2], [.42, -1.2], [.42, -.42], [1.2, -.42], [1.2, .42], [.42, .42], [.42, 1.2], [-.42, 1.2], [-.42, .42], [-1.2, .42], [-1.2, -.42], [-.42, -.42]]);
  if (kind === "star") return p(range(10).map(i => { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? .62 : 1.4; return [q * Math.cos(a), q * Math.sin(a)]; }));
  return `M${x - r},${y}a${r},${r} 0 1,0 ${2 * r},0a${r},${r} 0 1,0 ${-2 * r},0Z`;
}
function mark(f, x, y, r = 4.5, open = fam(f)[3], col = colour(f)) {
  return s("path", { d: shape(fam(f)[2], x, y, r), class: "mark", style: open ? `fill:var(--paper);stroke:${col};stroke-width:2` :
    `fill:${col};stroke:color-mix(in srgb, ${col}, var(--ink) 45%);stroke-width:1.1` });       // the darker edge carries the pale colours
}
const icon = (f, col) => s("svg", { width: 15, height: 15, "aria-hidden": "true" }, mark(f, 7.5, 7.5, 4.8, undefined, col));
function swatch(o, w = 24) {                        // a piece of line, with its mark
  return s("svg", { width: w, height: 12, "aria-hidden": "true" },
    s("line", { x1: 1, x2: w - 1, y1: 6, y2: 6, style: `stroke:${o.color};stroke-width:${o.width || 2}`, "stroke-dasharray": o.dash }),
    o.family && mark(o.family, w / 2, 6, 3.6, o.open, o.color));
}

// ------------------------------------------------------------------ tooltip
function tip(ev, title, rows, note) {               // rows: [{mark: svg, value, label}]
  const t = $("tip");
  t.replaceChildren(h("b", { text: title }), ...rows.map(r => h("div", { class: "r" }, r.mark, h("strong", { text: r.value }), h("span", { text: r.label }))));
  if (note) t.append(h("div", { text: note }));
  t.hidden = false;
  const b = t.getBoundingClientRect(), x = ev.clientX, y = ev.clientY;
  t.style.left = clamp(x + 16 + b.width > innerWidth - 8 ? x - b.width - 16 : x + 16, 8, Math.max(8, innerWidth - b.width - 8)) + "px";
  t.style.top = clamp(y + 14, 8, Math.max(8, innerHeight - b.height - 8)) + "px";
}
const untip = () => { $("tip").hidden = true; };

// ------------------------------------------------------------------ scales
const linear = (d, r) => { const f = v => r[0] + (v - d[0]) * (r[1] - r[0]) / ((d[1] - d[0]) || 1); f.d = d; return f; };
const logar = (d, r) => { const g = linear(d.map(Math.log), r), f = v => g(Math.log(v)); f.d = d; return f; };
function ticks(a, b, n = 5) {
  const raw = (b - a) / n, p = 10 ** Math.floor(Math.log10(raw)), st = p * [1, 2, 2.5, 5, 10].find(m => m * p >= raw * .999), out = [];
  for (let v = Math.ceil(a / st - 1e-9) * st; v <= b + st * 1e-9; v += st) out.push(+v.toPrecision(12));
  return out;
}
function logTicks(a, b, subs) {
  const out = [];
  for (let e = Math.floor(Math.log10(a)); e <= Math.ceil(Math.log10(b)); e++) for (const m of subs || [1]) out.push(m * 10 ** e);
  return out.filter(v => v >= a * .999 && v <= b * 1.001);
}
function spanOf(values, pad = .05) {
  const v = values.filter(ok);
  if (!v.length) return [0, 1];
  const a = Math.min(...v), b = Math.max(...v), p = (b - a || 1) * pad;
  return [a - p, b + p];
}
const stepAxis = max => ({ log: true, dom: [.5, max], ticks: [.5, ...logTicks(1, max)], fmt: step, label: "training step" });
const at0 = v => Math.max(v, .5);                   // step 0 on the logarithmic axis

const pen = document.createElement("canvas").getContext("2d");
function width(text, bold) {
  pen.font = `${bold ? 600 : 400} 12.5px ${getComputedStyle(document.body).fontFamily}`;
  return pen.measureText(text).width;
}

// ------------------------------------------------------------------ charts that follow their width
const charts = new Map();
let watch;
function mount(id, draw) {
  const node = $(id), safe = () => {
    try { draw(node); } catch (e) { node.replaceChildren(h("p", { class: "absent", text: "Not available in this data file." })); if (location.hash === "#debug") throw e; }
  };
  charts.set(node, { draw: safe, w: node.clientWidth });
  safe();
  if (watch) watch.observe(node);
}
function redraw(id) { charts.get($(id)).draw(); }
if (window.ResizeObserver) watch = new ResizeObserver(es => requestAnimationFrame(() => {
  for (const e of es) {
    const c = charts.get(e.target), w = e.target.clientWidth;
    if (c && w && Math.abs(w - c.w) > 1) { c.w = w; c.draw(); }
  }
}));
function absent(node, text) { node.replaceChildren(h("p", { class: "absent", text })); }

function spread(ys, gap, a, b) {                    // y of labels at least `gap` apart inside [a, b], in the order of ys
  const i = ys.map((_, k) => k).sort((p, q) => ys[p] - ys[q]), y = i.map(k => ys[k]);
  for (let pass = 0; pass < 60; pass++) for (let k = 1; k < y.length; k++) {
    const over = gap - (y[k] - y[k - 1]);
    if (over > 0) { y[k - 1] -= over / 2; y[k] += over / 2; }
  }
  if (y.length && y[0] < a) { y[0] = a; for (let k = 1; k < y.length; k++) y[k] = Math.max(y[k], y[k - 1] + gap); }
  if (y.length && last(y) > b) { y[y.length - 1] = b; for (let k = y.length - 2; k >= 0; k--) y[k] = Math.min(y[k], y[k + 1] - gap); }
  const out = [];
  i.forEach((k, r) => { out[k] = y[r]; });
  return out;
}

/* A line chart. o.series: [{id, label, color, dash, width, family, open, end, faint, pts: [[x, y, {open}]]}];
   o.x, o.y: {dom, log, ticks, fmt, label}; o.refs: horizontal lines [{y, label}]; o.ends: names at the line ends;
   o.key: names in a key under the chart instead; o.marks: a mark on every point; o.every: on one of so many; o.under(g, sx, sy, box); o.title(x), o.value(y) for the tooltip; o.table: false: no table. */
function plot(node, o) {
  const W = Math.max(120, node.clientWidth), H = o.height || 300, x = o.x, y = o.y, refs = (o.refs || []).filter(r => ok(r.y));
  const fy = y.fmt || (v => String(v)), fx = x.fmt || (v => String(v)), series = o.series.map(q => ({ ...q, pts: q.pts.filter(p => ok(p[0]) && ok(p[1])), raw: q.pts })).filter(q => q.pts.length);
  const yt = y.ticks || (y.log ? logTicks(...y.dom) : ticks(...y.dom, H < 180 ? 3 : 5));
  const lines = o.ends ? series.filter(q => q.end !== false && !q.faint) : [];
  const names = [...lines.map(q => q.end || q.label), ...refs.map(r => r.label)];
  const wide = names.length ? Math.max(...names.map(t => width(t, true))) + 24 : 0;
  const named = wide < W * .36;                     // no room for names: key under the chart instead
  const refsIn = !named && refs.length;
  const m = { l: Math.max(...yt.map(v => width(fy(v)))) + 9, r: named ? Math.max(wide, 10) : 10, t: y.label ? 24 : 8, b: x.label ? 40 : 22 };
  const box = { x0: m.l, x1: W - m.r, y0: m.t, y1: H - m.b };
  const sx = (x.log ? logar : linear)(x.dom, [box.x0, box.x1]), sy = (y.log ? logar : linear)(y.dom, [box.y1, box.y0]);
  const clip = `clip-${node.id}`;
  const svg = s("svg", { width: W, height: H, viewBox: `0 0 ${W} ${H}`, role: "img", tabindex: 0, "aria-label": o.aria || "" },
    s("defs", null, s("clipPath", { id: clip }, s("rect", { x: box.x0 - 1, y: box.y0 - 6, width: box.x1 - box.x0 + 8, height: box.y1 - box.y0 + 12 }))));
  for (const v of yt) svg.append(s("line", { class: "grid", x1: box.x0, x2: box.x1, y1: sy(v), y2: sy(v) }), s("text", { class: "m", x: box.x0 - 7, y: sy(v) + 4, "text-anchor": "end", text: fy(v) }));
  let right = -Infinity;
  for (const v of x.ticks || (x.log ? logTicks(...x.dom) : ticks(...x.dom))) {
    const t = fx(v), w = width(t), px = sx(v), tx = Math.min(px, W - w / 2);
    svg.append(s("line", { class: "axis", x1: px, x2: px, y1: box.y1, y2: box.y1 + 4 }));
    if (tx - w / 2 < right + 6) continue;           // skip a label that would touch the one before
    right = tx + w / 2;
    svg.append(s("text", { class: "m", x: tx, y: box.y1 + 17, "text-anchor": "middle", text: t }));
  }
  svg.append(s("line", { class: "axis", x1: box.x0, x2: box.x1, y1: box.y1, y2: box.y1 }));
  if (y.label) svg.append(s("text", { class: "m", x: 0, y: 11, text: y.label }));
  if (x.label) svg.append(s("text", { class: "m", x: box.x1, y: H - 5, "text-anchor": "end", text: x.label }));
  const g = s("g", { "clip-path": `url(#${clip})` });
  svg.append(g);
  if (o.under) o.under(g, sx, sy, box);
  for (const r of refs) g.append(s("line", { class: "ref", x1: box.x0, x2: box.x1, y1: sy(r.y), y2: sy(r.y), style: r.color ? `stroke-dasharray:none;stroke:${r.color}` : null }));
  for (const q of series) {
    let d = "", up = true;                          // a missing value breaks the line
    for (const p of q.raw) if (!ok(p[1])) up = true; else { d += `${up ? "M" : "L"}${sx(p[0]).toFixed(1)},${sy(p[1]).toFixed(1)}`; up = false; }
    if (!q.points) g.append(s("path", { d, class: "line", "stroke-dasharray": q.dash, style: `stroke:${q.color};stroke-width:${q.width || 2};opacity:${q.faint ? .4 : 1}` }));
    if ((o.marks || q.points || o.every) && q.family) for (const [i, p] of q.pts.entries()) {
      if (o.every && (i + series.indexOf(q)) % o.every !== o.every >> 1) continue;
      const k = mark(q.family, sx(p[0]), sy(p[1]), q.r || 4.2, p[2] && p[2].open != null ? p[2].open : q.open, q.color);
      if (q.faint) k.style.opacity = .45;
      g.append(k);
    }
  }
  if (named && names.length) {                      // names at the right end, spread apart, with a leader to their line
    const inside = v => clamp(v, box.y0, box.y1), ends = [...lines.map(q => ({ y: inside(sy(last(q.pts)[1])), x: sx(last(q.pts)[0]), t: q.end || q.label, q })), ...refs.map(r => ({ y: inside(sy(r.y)), x: box.x1, t: r.label }))];
    spread(ends.map(e => e.y), 15, box.y0 + 2, box.y1 + 2).forEach((ly, i) => {
      const e = ends[i];
      svg.append(s("path", { class: "lead", d: `M${e.x + 3},${e.y}L${box.x1 + 8},${e.y}L${box.x1 + 17},${ly}`, style: e.q ? `stroke:${e.q.color}` : null }),
        s("text", { x: box.x1 + 20, y: ly + 4, class: e.q ? (e.q.strong ? "b" : null) : "m", text: e.t }));
    });
  }
  if (refsIn) {                                     // narrow: names of the reference lines on the lines themselves
    let prev = -Infinity;
    for (const r of [...refs].sort((a, b) => sy(a.y) - sy(b.y))) if (sy(r.y) - prev > 13) { prev = sy(r.y); svg.append(s("text", { class: "m halo", x: box.x1, y: prev - 4, "text-anchor": "end", text: r.label })); }
  }

  // crosshair: every series at the x nearest to the pointer; arrow keys do the same
  const cursor = s("line", { class: "cursor", y1: box.y0 - 4, y2: box.y1, visibility: "hidden" }), cross = s("line", { class: "lead", y1: box.y0, y2: box.y1, visibility: "hidden" });
  svg.append(cursor, cross);
  const xs = [...new Set(series.flatMap(q => q.pts.map(p => p[0])))].sort((a, b) => a - b), px = xs.map(sx), maxRows = o.rows || 10;
  let cur = xs.length - 1;
  function show(i, ev) {
    if (!xs.length) return;
    cur = clamp(i, 0, xs.length - 1);
    const b = svg.getBoundingClientRect();
    ev = ev || { clientX: b.left + px[cur], clientY: b.top + box.y0 + 20 };
    cross.setAttribute("x1", px[cur]); cross.setAttribute("x2", px[cur]); cross.setAttribute("visibility", "visible");
    let hits = series.map(q => ({ q, p: q.pts.reduce((a, p) => Math.abs(sx(p[0]) - px[cur]) < Math.abs(sx(a[0]) - px[cur]) ? p : a) })).filter(e => Math.abs(sx(e.p[0]) - px[cur]) < Math.max(3, (box.x1 - box.x0) / xs.length / 1.5));
    const all = hits.length, py = ev.clientY - b.top;
    if (all > maxRows) hits = hits.sort((a, c) => (!c.q.faint - !a.q.faint) || Math.abs(sy(a.p[1]) - py) - Math.abs(sy(c.p[1]) - py)).slice(0, maxRows);
    hits.sort((a, c) => c.p[1] - a.p[1]);
    tip(ev, (o.title || fx)(xs[cur]), hits.map(e => ({ mark: swatch({ ...e.q, open: e.p[2] ? e.p[2].open : e.q.open }), value: (o.value || (v => fix(v, 3)))(e.p[1], e.q, e.p), label: e.q.label })),
      all > maxRows ? `and ${all - maxRows} more` : null);
  }
  const hide = () => { cross.setAttribute("visibility", "hidden"); untip(); };
  svg.append(s("rect", { class: "hit", x: box.x0 - 8, y: box.y0 - 6, width: box.x1 - box.x0 + 16, height: box.y1 - box.y0 + 14, on: {
    pointermove: ev => { const p = ev.clientX - svg.getBoundingClientRect().left; let i = 0; px.forEach((v, k) => { if (Math.abs(v - p) < Math.abs(px[i] - p)) i = k; }); show(i, ev); }, pointerleave: hide } }));
  svg.addEventListener("keydown", ev => {
    const d = { ArrowRight: 1, ArrowLeft: -1, Home: -1e9, End: 1e9 }[ev.key];
    if (d) { ev.preventDefault(); show(cur + d); } else if (ev.key === "Escape") hide();
  });
  svg.addEventListener("blur", hide);

  const old = node.querySelector("details"), open = old && old.open;
  node.replaceChildren(svg);
  const keyed = o.key ? series.filter(q => q.end !== false) : !named && !o.nokey ? lines : [];
  keyed.sort((a, b) => !!b.strong - !!a.strong);
  if (keyed.length > 1) node.append(h("div", { class: "key" }, ...keyed.map(q => h("span", null, swatch(q), h("span", { text: q.end || q.label })))));
  if (o.table !== false) node.append(tableOf(series, xs, o, open));
  node.cursor = v => { cursor.setAttribute("x1", sx(v)); cursor.setAttribute("x2", sx(v)); cursor.setAttribute("visibility", "visible"); };
}
function tableOf(series, xs, o, open) {             // the values of a line chart, built when asked for
  const box = h("div", { class: "scroll", tabindex: 0 }), d = h("details", { open }, h("summary", { text: "Values as a table" }), box);
  const fill = () => {
    if (!d.open || box.firstChild) return;
    const at = series.map(q => new Map(q.pts.map(p => [p[0], p]))), val = o.value || (v => fix(v, 3));
    box.append(h("table", null, h("thead", null, h("tr", null, h("th", { text: o.x.head || o.x.label || "" }), ...series.map(q => h("th", { text: q.label })))),
      h("tbody", null, ...xs.map(x => h("tr", null, h("td", { text: (o.x.fmt || String)(x) }), ...at.map((m, i) => h("td", { text: m.has(x) ? val(m.get(x)[1], series[i], m.get(x)) : "\u2013" })))))));
  };
  d.addEventListener("toggle", fill);
  fill();
  return d;
}

// ------------------------------------------------------------------ controls
function segment(id, options, value, change) {      // options: [[value, label]]
  const seg = h("div", { class: "seg" });
  for (const [v, t] of options) seg.append(h("button", { type: "button", id: `${id}-${v}`, "aria-pressed": v === value, text: t, on: { click: () => {
    for (const b of seg.children) b.setAttribute("aria-pressed", b.id === `${id}-${v}`);
    change(v);
  } } }));
  $(id).replaceChildren(seg);
}
function picker(id, items, chosen, change) {        // items: [{id, label, family, line}]; chosen: a Set; one row per family
  const box = $(id), prefix = f => new RegExp("^(" + fam(f)[0] + "|Born|chain|tree|grammar) ");
  const start = [...chosen];
  const row = f => h("div", null, h("span", { class: "fam" }, icon(f), h("span", { text: fam(f)[0] })), h("span", { class: "chips" }, ...items.filter(i => i.family === f).map(i =>
    h("button", { type: "button", id: `${id}-${i.id.replace(/[^\w-]/g, "-")}`, "data-id": i.id, title: i.label, "aria-label": i.label, "aria-pressed": chosen.has(i.id), on: { click: ev => {
      if (chosen.has(i.id)) chosen.delete(i.id); else chosen.add(i.id);
      ev.currentTarget.setAttribute("aria-pressed", chosen.has(i.id));
      change();
    } } }, i.line && swatch(i.line, 20), h("span", { text: i.label.replace(prefix(f), "") })))));
  box.replaceChildren(...["real", ...ORDER].filter(f => items.some(i => i.family === f)).map(row));
  const set = keys => { chosen.clear(); keys.forEach(k => chosen.add(k)); for (const b of box.querySelectorAll("button[data-id]")) b.setAttribute("aria-pressed", chosen.has(b.dataset.id)); change(); };
  box.append(h("div", null, h("span", { class: "fam", text: "Selection" }), h("span", { class: "chips" },
    h("button", { type: "button", id: `${id}-reset`, text: "Back to the first selection", on: { click: () => set(start) } }), h("button", { type: "button", id: `${id}-clear`, text: "Clear", on: { click: () => set([]) } }))));
}
function options(select, keys, chosen, name = label, famOf = k => D.models[k].family) {
  select.replaceChildren(...ORDER.filter(f => keys.some(k => famOf(k) === f)).map(f => h("optgroup", { label: fam(f)[0] }, ...keys.filter(k => famOf(k) === f).map(k => h("option", { value: k, selected: k === chosen, text: name(k) })))));
}

// ------------------------------------------------------------------ header
function header() {
  $("page-title").textContent = document.title;
  $("test-banner").hidden = !D.about.test_data;
  const M = D.models, B = D.best, tiles = [["ref", "transformer T", "stands in for real text"], ["ngram:3", "trigram", "sees the two previous tokens"],
    [B.chain && B.chain.id, "best chain", B.chain && B.chain.label], [B.any_tree && B.any_tree.id, "best fixed tree", B.any_tree && B.any_tree.label],
    [B.lexicalised && B.lexicalised.id, "best lexicalised", B.lexicalised && label(B.lexicalised.id)]].filter(t => M[t[0]] && ok(N(M[t[0]].ce)));
  $("headline").replaceChildren(...tiles.map(([k, name, sub]) => h("div", null, h("b", { text: fix(M[k].ce) }), h("span", null, icon(M[k].family, tint(k)), h("span", { text: name })), h("small", { text: sub }))));
  mount("ch-ruler", node => {
    const W = node.clientWidth, grams = D.order.filter(k => M[k].family === "ngram" && ok(N(M[k].ce))), all = [...tiles.map(t => t[0]), ...grams].map(k => N(M[k].ce));
    if (!all.length) return absent(node, "No model has been evaluated yet.");
    const [a, b] = spanOf(all, .03), sx = linear([a, b], [8, W - 8]), svg = s("svg", { width: W, height: 62, role: "img", "aria-label": "The numbers above on one axis, with the n-grams of order 1 to 5" });
    svg.append(s("line", { class: "axis", x1: 8, x2: W - 8, y1: 20, y2: 20 }));
    let left = Infinity;
    for (const k of grams.sort((p, q) => N(M[q].ce) - N(M[p].ce))) {
      const x = sx(N(M[k].ce)), t = M[k].label, w = width(t);
      svg.append(s("line", { class: "axis", x1: x, x2: x, y1: 14, y2: 26 }));
      const tx = clamp(x, w / 2, W - w / 2), text = tx + w / 2 < left - 8 ? t : String(M[k].size), tw = width(text) / 2;
      if (tx + tw < left - 5) { svg.append(s("text", { class: "m", x: tx, y: 41, "text-anchor": "middle", text })); left = tx - tw; }
    }
    svg.append(s("text", { class: "m", x: W - 8, y: 58, "text-anchor": "end", text: "loss on real text, nats per token" }));
    for (const [k] of tiles) svg.append(mark(M[k].family, sx(N(M[k].ce)), 20, 6, undefined, tint(k)));
    node.replaceChildren(svg);
  });
}

// ------------------------------------------------------------------ 1. schematics
const WORDS = ["once", "upon", "a", "time", ",", "there", "was", "a"];
function schematic(id, height, draw) {
  mount(id, node => {
    const W = Math.min(node.clientWidth, 520), x = i => W * (i + .5) / 8, svg = s("svg", { width: W, height, role: "img", "aria-label": $(id).parentNode.querySelector("h3").textContent + ": schematic drawing" });
    const link = (x1, y1, x2, y2, col = "var(--rule)", w = 1.5) => svg.append(s("line", { x1, y1, x2, y2, style: `stroke:${col};stroke-width:${w}` }));
    const dot = (cx, cy, r, col, open) => svg.append(s("circle", { cx, cy, r, style: `fill:${open ? "var(--paper)" : col};stroke:${open ? col : "var(--paper)"};stroke-width:1.5` }));
    const text = (tx, y, t, cls, anchor = "middle") => svg.append(s("text", { x: tx, y, class: cls, "text-anchor": anchor, text: t }));
    draw({ svg, W, x, link, dot, text });
    node.replaceChildren(svg);
  });
}
function schematics() {
  schematic("sc-chain", 212, ({ x, link, dot, text }) => {
    const y = 134;
    WORDS.forEach((w, i) => { if (i < 7) link(x(i) + 9, y, x(i + 1) - 9, y, "var(--chain)", 2); link(x(i), y + 9, x(i), y + 48); });
    WORDS.forEach((w, i) => { dot(x(i), y, 8, "var(--chain)"); text(x(i), y + 68, w, "word"); });
    text(x(0) - 8, y - 24, "states z\u2080, z\u2081, \u2026 z\u2087: one of K values each", "m", "start");
  });
  schematic("sc-tree", 212, ({ W, x, link, dot, text, svg }) => {
    const y = l => 172 - l * 48;
    for (let l = 3; l >= 1; l--) for (let i = 0; i < 8 >> l; i++) {
      const c = x((i + .5) * 2 ** l - .5);
      for (const j of [0, 1]) link(c, y(l), x((2 * i + j + .5) * 2 ** (l - 1) - .5), y(l - 1), size(l), 2);
    }
    for (let l = 3; l >= 0; l--) for (let i = 0; i < 8 >> l; i++) dot(x((i + .5) * 2 ** l - .5), y(l), l ? 7 : 5, size(l));
    WORDS.forEach((w, i) => text(x(i), 202, w, "word"));
    text(0, y(3) + 4, "root symbol", "m", "start");
    ["", "R\u2081", "R\u2082", "R\u2083"].forEach((t, l) => { if (l) text(W, y(l) + 28, t, "b", "end"); });
    text(W, y(3) + 4, "rules by height", "m", "end");
  });
  const slider = $("shift-offset");
  schematic("sc-shifted", 218, ({ x, link, dot, text, svg, W }) => {
    const o = +slider.value, y = l => 156 - l * 44, seen = i => i >= o && i < o + 4;
    svg.append(s("rect", { x: x(o) - W / 16 + 1, y: y(0) - 15, width: W / 2 - 2, height: 56, rx: 3, style: "fill:var(--mark);opacity:.55" }));
    for (let l = 3; l >= 1; l--) for (let i = 0; i < 8 >> l; i++) for (const j of [0, 1]) {
      const n = 2 * i + j, a = n * 2 ** (l - 1), hit = range(2 ** (l - 1)).some(k => seen(a + k));
      link(x((i + .5) * 2 ** l - .5), y(l), x((n + .5) * 2 ** (l - 1) - .5), y(l - 1), hit ? size(l) : "var(--rule)", hit ? 2 : 1.25);
    }
    for (let l = 3; l >= 0; l--) for (let i = 0; i < 8 >> l; i++) {
      const hit = range(2 ** l).some(k => seen(i * 2 ** l + k));
      dot(x((i + .5) * 2 ** l - .5), y(l), l ? 7 : 5, hit ? size(l) : "var(--rule)", !hit);
    }
    WORDS.slice(0, 4).forEach((w, i) => text(x(o + i), y(0) + 32, w, "word"));
    text(clamp(x(o) - W / 16 + 1, 0, W), 213, `window of 4 tokens at offset ${o}`, "m", "start");
  });
  slider.addEventListener("input", () => redraw("sc-shifted"));
  schematic("sc-lex", 236, ({ x, link, dot, text, svg, W }) => {      // the chain, and an arrow from each word to the next
    const y = 134, wy = 202, col = "var(--lhmm)";
    WORDS.forEach((w, i) => { if (i < 7) link(x(i) + 9, y, x(i + 1) - 9, y, col, 2); link(x(i), y + 9, x(i), y + 48, col, 1.5); });
    WORDS.forEach((w, i) => { dot(x(i), y, 8, col); text(x(i), wy, w, "word"); });
    for (let i = 0; i < 7; i++) {                   // previous word -> word: below the words
      const a = x(i) + 4, b = x(i + 1) - 4, m = (a + b) / 2;
      svg.append(s("path", { d: `M${a},${wy + 9}Q${m},${wy + 30} ${b},${wy + 9}`, style: `fill:none;stroke:${col};stroke-width:1.5` }),
        s("path", { d: `M${b},${wy + 9}l-7.5,2.2l3.8,4.6Z`, style: `fill:${col}` }));
    }
    if (W >= 470) text(x(0) - 8, y - 24, "states as in the chain; each word also depends on the word before", "m", "start");
    else { text(x(0) - 8, y - 40, "states as in the chain;", "m", "start"); text(x(0) - 8, y - 24, "each word also depends on the word before", "m", "start"); }
  });
  schematic("sc-grammar", 212, ({ x, link, dot, text }) => {
    const tree = [[0, [1, [2, 3]]], [4, [[5, 6], 7]]], base = 172;
    const depth = t => Array.isArray(t) ? 1 + Math.max(...t.map(depth)) : 0;
    const place = t => {                            // returns [x, y] of the node
      if (!Array.isArray(t)) return [x(t), base];
      const [a, b] = t.map(place), p = [(a[0] + b[0]) / 2, base - depth(t) * 36];
      for (const c of [a, b]) link(...p, ...c, "var(--grammar)", 2);
      t.p = p;
      return p;
    };
    place(tree);
    const paint = t => { if (Array.isArray(t)) { t.forEach(paint); dot(...t.p, 7, "var(--grammar)"); } else dot(x(t), base, 5, "var(--grammar)"); };
    paint(tree);
    WORDS.forEach((w, i) => text(x(i), 202, w, "word"));
  });
}

// ------------------------------------------------------------------ 2. the ladder
const MEASURE = {
  ce: ["Loss on real text", "loss on real text, nats per token"], gap: ["Forward gap", "forward gap: loss minus the loss of T, nats per token"],
  R: ["Reverse gap", "reverse gap R of the model\u2019s samples, nats per token"]
};
function modelTip(ev, k) {
  const m = D.models[k], n = N(m.order), rows = [["loss on real text", fix(m.ce, 3)], ["forward gap", fix(m.gap, 3)], ["reverse gap R", fix(m.R, 3)], ["parameters", params(m.params)]];
  const c = m.n_ctx;
  if (c && ok(N(c.value))) rows.push(["context of T with the same loss, tokens", c.beyond ? `${int(c.value)} or more` : `${fix(c.value, 1)} (${fix(c.lo, 1)} to ${fix(c.hi, 1)})`]);
  if (N(m.frac_zero) > 0) rows.push(["of real windows have probability zero", percent(m.frac_zero)]);
  else if (ok(n)) rows.push(["n-gram order of equal loss", m.order_flag < 0 ? "below 1" : m.order_flag > 0 ? `above ${n}` : n.toFixed(1)]);
  tip(ev, label(k), rows.map(r => ({ value: r[1], label: r[0] })));
}
function ladder() {
  let what = "ce";
  segment("ladder-measure", Object.entries(MEASURE).map(([k, v]) => [k, v[0]]), what, v => { what = v; redraw("ch-ladder"); });
  mount("ch-ladder", node => {
    const M = D.models, get = k => k === "ref" && what === "R" ? 0 : N(M[k][what]), known = D.order.filter(k => M[k].evaluated && !Number.isNaN(get(k)));
    const rows = known.filter(k => k !== "ref" && M[k].family !== "ngram"), fin = rows.filter(k => ok(get(k))).sort((a, b) => get(a) - get(b)), inf = rows.filter(k => !ok(get(k)));
    const refs = known.filter(k => k === "ref" || M[k].family === "ngram").map(k => ({ k, v: get(k), t: k === "ref" ? "T" : String(M[k].size) }));
    if (!rows.length && !refs.length) return absent(node, "No model has been evaluated yet.");
    const W = node.clientWidth, narrow = W < 620, rh = narrow ? 34 : 22, L = narrow ? 4 : Math.max(120, ...rows.map(k => width(label(k)))) + 28, R = W - (narrow ? 12 : 56), top = 40;
    const base = (refs.find(r => r.k === "ref") || { v: Math.min(...fin.map(get)) }).v, vals = [...fin.map(get), ...refs.map(r => r.v)], hi = Math.max(...vals), sx = linear([base - (hi - base) * .02, hi + (hi - base) * .03], [L, R]);
    const C = what === "ce" && D.about.context ? D.about.context : null, cx = C ? 44 : 0;   // the second scale: context of T
    const y = i => top + (i + .5) * rh, bottom = top + fin.length * rh, extra = inf.length ? 44 + inf.length * rh : 0, H = bottom + 42 + cx + extra;
    const svg = s("svg", { width: W, height: H, role: "img", tabindex: 0, "aria-label": `${MEASURE[what][0]} of every model, sorted. Arrow keys move through the models.` });
    svg.append(s("text", { class: "m", x: narrow ? 0 : L - 14, y: narrow ? 12 : 26, "text-anchor": narrow ? "start" : "end", text: "n-gram order" }), s("text", { class: "m", x: W, y: narrow ? 12 : 26, "text-anchor": "end", text: "nats" }));
    const upright = (x, y0, attrs) => s("path", { ...attrs, d: narrow ? (y0 < top ? `M${x},${y0}V${top}` : "") + fin.map((_, i) => `M${x},${y(i) - 1}v${rh / 2 + 1}`).join("") : `M${x},${y0}V${bottom}` });   // on a phone not through the names
    for (const v of ticks(...sx.d, narrow ? 4 : 8)) svg.append(upright(sx(v), top, { class: "grid" }), s("text", { class: "m", x: sx(v), y: bottom + 17, "text-anchor": "middle", text: String(v) }));
    svg.append(s("line", { class: "axis", x1: L, x2: R, y1: bottom, y2: bottom }), s("text", { class: "m", x: R, y: bottom + 35, "text-anchor": "end", text: MEASURE[what][1] }));
    if (C) {                                        // the same axis read as the context of T: C(n) is the loss of T limited to n previous tokens
      const yc = bottom + 50, marks = [1, 2, 3, 4, 8, 16, 32, 63].map(n => [n, N(C.C[C.n.indexOf(n)])]).filter(([n, v]) => C.n.includes(n) && ok(v) && v >= sx.d[0] && v <= sx.d[1]);
      svg.append(s("line", { class: "axis", x1: L, x2: R, y1: yc, y2: yc }));
      if (!narrow) svg.append(s("text", { class: "m", x: L - 14, y: yc + 4, "text-anchor": "end", text: "context of T" }));
      let right = Infinity;
      for (const [n, v] of marks.sort((a, b) => b[1] - a[1])) {          // from the right: short contexts have high losses
        const x = sx(v), t = String(n), w = width(t);
        svg.append(s("line", { class: "axis", x1: x, x2: x, y1: yc - 4, y2: yc + 4 }));
        if (x + w / 2 < right - 5) { svg.append(s("text", { class: "m", x, y: yc + 17, "text-anchor": "middle", text: t })); right = x - w / 2; }
      }
      svg.append(s("text", { class: "m", x: R, y: yc + 33, "text-anchor": "end", text: narrow ? "same loss as T with n tokens of context" : "the same loss as T when it sees only the last n tokens" }));
    }
    let prev = Infinity;
    for (const r of refs.sort((a, b) => b.v - a.v)) {
      svg.append(upright(sx(r.v), top - 8, { class: "ref", style: `stroke:var(--${r.t === "T" ? "gpt" : "ngram"})${r.t === "T" || narrow ? ";stroke-dasharray:none" : ""}` }));
      if (prev - sx(r.v) > 10 || r.t === "T") { svg.append(s("text", { x: sx(r.v), y: narrow ? 28 : top - 14, "text-anchor": "middle", class: r.t === "T" ? "b" : "m", text: r.t })); prev = sx(r.v); }
    }
    const cells = [], put = (k, cy, x, value) => {
      const f = M[k].family, back = s("rect", { x: 0, y: cy - rh / 2, width: W, height: rh, style: "fill:var(--mark)", opacity: 0 }), my = narrow ? cy + 7 : cy;
      svg.append(back);
      if (x != null) svg.append(s("line", { x1: sx(base), x2: x, y1: my, y2: my, style: `stroke:${tint(k)};stroke-width:1.75;opacity:.7` }));
      svg.append(s("text", { x: narrow ? 0 : L - 14, y: narrow ? cy - 5 : cy + 4, "text-anchor": narrow ? "start" : "end", text: label(k) }), s("text", { x: W, y: narrow ? cy - 5 : cy + 4, "text-anchor": "end", text: value }), mark(f, x == null ? R - 6 : x, my, 5, undefined, tint(k)));
      cells.push({ k, back, cy });
    };
    fin.forEach((k, i) => put(k, y(i), sx(get(k)), fix(get(k))));
    if (inf.length) {
      const y0 = bottom + 50 + cx;
      svg.append(s("rect", { x: 0, y: y0, width: W, height: extra - 8, style: "fill:var(--panel)" }), s("text", { class: "b", x: narrow ? 4 : 10, y: y0 + 18, text: narrow ? "Infinite: some real windows have probability 0" : "Infinite loss: the model gives probability zero to a share of the real windows" }));
      inf.forEach((k, i) => {
        const cy = y0 + 28 + (i + .5) * rh;
        put(k, cy, null, "\u221e");
        svg.append(s("text", { class: "m", x: R - 18, y: (narrow ? cy + 7 : cy) + 4, "text-anchor": "end", text: `zero on ${percent(M[k].frac_zero)} of real windows` }));
      });
    }
    let cur = -1;
    const on = (i, ev) => {
      cells.forEach((c, j) => c.back.setAttribute("opacity", j === i ? .6 : 0));
      cur = i;
      if (i < 0) return untip();
      const b = svg.getBoundingClientRect();
      modelTip(ev || { clientX: b.left + Math.min(L + 40, W / 2), clientY: b.top + cells[i].cy }, cells[i].k);
    };
    svg.append(s("rect", { class: "hit", x: 0, y: top, width: W, height: H - top, on: { pointermove: ev => {
      const py = ev.clientY - svg.getBoundingClientRect().top, i = cells.findIndex(c => Math.abs(c.cy - py) <= rh / 2);
      if (i !== cur || i >= 0) on(i, ev);
    }, pointerleave: () => on(-1) } }));
    svg.addEventListener("keydown", ev => { const d = { ArrowDown: 1, ArrowUp: -1 }[ev.key]; if (d) { ev.preventDefault(); on(clamp(cur + d, 0, cells.length - 1)); } else if (ev.key === "Escape") on(-1); });
    svg.addEventListener("blur", () => on(-1));
    node.replaceChildren(svg);
  });
}

// ------------------------------------------------------------------ 3. number of symbols
const SIZED = ["hmm", "tree", "ftree", "shifted", "fshifted", "pcfg", "born", "lhmm", "lftree", "ltree"];
function bySize(y) {                                // one line per family through the lowest loss at each size, the other fits faint
  const out = [], M = D.models;
  for (const f of SIZED) {
    const ks = D.order.filter(k => M[k].family === f && plain(M[k]) && ok(N(M[k].size)) && ok(N(M[k][y])) && ok(N(M[k].ce)) && M[k].made !== "truncated");
    if (!ks.length) continue;
    const top = {};
    for (const k of ks) if (!top[M[k].size] || N(M[k].ce) < N(M[top[M[k].size]].ce)) top[M[k].size] = k;
    const line = Object.values(top).sort((a, b) => M[a].size - M[b].size), rest = ks.filter(k => !line.includes(k));
    const base = { color: colour(f), family: f, open: fam(f)[3], dash: LEXICAL.includes(f) ? "7 4" : null };     // dashed as in the report
    if (rest.length) out.push({ ...base, id: f + "-other", label: fam(f)[0] + ", other fits", points: true, faint: true, end: false, pts: rest.map(k => [M[k].size, N(M[k][y]), { k }]) });
    out.push({ ...base, id: f, label: fam(f)[0] + (line.some(k => M[k].exploratory) ? NEW : ""), pts: line.map(k => [M[k].size, N(M[k][y]), { k }]) });
  }
  return out;
}
function sizeAxis(series) {
  const v = series.flatMap(q => q.pts.map(p => p[0])), a = Math.min(...v), b = Math.max(...v);
  return { log: true, dom: [a / 1.25, b * 1.25], ticks: range(14).map(e => 2 ** e).filter(t => t >= a && t <= b), fmt: int, label: "latent symbols K (N, D)", head: "K, N or D" };
}
const grams = y => D.order.filter(k => D.models[k].family === "ngram" && ok(N(D.models[k][y]))).map(k => ({ y: N(D.models[k][y]), label: D.models[k].label }));
function symbols() {
  mount("ch-size", node => {
    const series = bySize("ce");
    if (!series.length) return absent(node, "No fitted model has been evaluated yet.");
    const refs = [...grams("ce"), ...(D.models.ref ? [{ y: N(D.models.ref.ce), label: "T", color: "var(--gpt)" }] : [])];
    plot(node, { height: 400, series, refs, key: true, marks: true, aria: "Loss against the number of latent symbols, by family", x: sizeAxis(series),
      y: { dom: spanOf([...series.flatMap(q => q.pts.map(p => p[1])), ...refs.map(r => r.y)], .03), label: "nats per token" }, title: v => `${int(v)} symbols` });
  });
  mount("ch-info", node => {
    const series = bySize("I_own"), I = N(D.about.I);
    if (!series.length && !ok(I)) return absent(node, "The information across the middle has not been measured yet.");
    const x = sizeAxis(series.length ? series : [{ pts: [[16, 0], [4096, 0]] }]), bound = { id: "bound", label: "most a variable can carry, log K", color: "var(--muted)", dash: "6 4", width: 1.5, pts: x.ticks.map(k => [k, Math.log(k)]) };
    const top = Math.max(ok(I) ? N(D.about.I_ci[1]) : 0, Math.log(x.dom[1]), ...series.flatMap(q => q.pts.map(p => p[1])));
    plot(node, { height: 400, series: [bound, ...series], key: true, marks: true, aria: "Information between the two halves of the window against the number of symbols", x,
      refs: ok(I) ? [{ y: I, label: "real text", color: "var(--real)" }] : [], y: { dom: [0, top * 1.05], label: "nats" }, title: v => `${int(v)} symbols`, value: v => fix(v, 2),
      under: (g, sx, sy, b) => { if (ok(I)) { const c = D.about.I_ci.map(N); g.append(s("rect", { x: b.x0, width: b.x1 - b.x0, y: sy(c[1]), height: sy(c[0]) - sy(c[1]), style: "fill:var(--real);opacity:.15" })); } } });
  });
}

// ------------------------------------------------------------------ 4. samples
function words(text) {                              // one sampled window; <unk> and <eos> as small labels
  const p = h("p");
  for (const t of text.split(/(<unk>|<eos>)/)) {
    if (t === "<unk>" || t === "<eos>") p.append(h("span", { class: "tok", text: t === "<unk>" ? "unknown word" : "end of story" }), t === "<eos>" ? h("br") : "");
    else p.append(t.replace(/^\n/, ""));
  }
  return p;
}
function samples() {
  const keys = D.order.filter(k => D.samples[k]), sel = $("sample-select");
  let from = 0, key = keys.includes(D.defaults.sample) ? D.defaults.sample : last(keys);
  const name = k => k === "ref" ? "transformer T" : label(k);
  const fill = (node, texts) => node.replaceChildren(...(texts && texts.length ? range(Math.min(3, texts.length)).map(i => words(texts[(from + i) % texts.length])) : [h("p", { class: "absent", text: "No samples in this data file." })]));
  const show = () => { fill($("sample-real"), D.samples.real); fill($("sample-model"), D.samples[key]); $("sample-real-note").hidden = !!D.about.real_text_exact || !D.samples.real; $("sample-model-title").textContent = key ? `Samples: ${name(key)}` : "Samples"; };
  options(sel, keys, key, name);
  sel.disabled = $("sample-next").disabled = !keys.length;
  sel.addEventListener("change", () => { key = sel.value; show(); });
  $("sample-next").addEventListener("click", () => { from += 3; show(); });
  show();
}

// ------------------------------------------------------------------ 5. where the gap is
function gap() {
  const P = D.profiles, L = D.about.L, keys = D.order.filter(k => P.models[k]), chosen = new Set(D.defaults.profiles.filter(k => keys.includes(k)));
  const look = k => ({ id: k, label: label(k), color: tint(k), family: D.models[k].family, open: fam(D.models[k].family)[3], dash: dash(k) });
  const ids = ["ch-position", "ch-gain", "ch-last", "ch-mi"];
  picker("gap-picker", keys.map(k => ({ id: k, label: label(k), family: D.models[k].family, line: look(k) })), chosen, () => ids.forEach(redraw));
  const real = { id: "real", label: "real text", color: "var(--real)", family: "real", width: 3.2, r: 4.6, strong: true };
  const gather = (field, xs) => [...keys.filter(k => chosen.has(k)).map(k => ({ ...look(k), pts: (P.models[k][field] || []).map((v, i) => [xs(i, P.models[k]), N(v)]) })),
    { ...real, pts: (P.real[field] || []).map((v, i) => [xs(i, P.real), N(v)]) }];
  const chart = (id, field, xs, o) => mount(id, node => {
    const series = gather(field, xs);
    if (!series.some(q => q.pts.some(p => ok(p[1])))) return absent(node, "Not measured yet.");
    const v = series.flatMap(q => q.pts.map(p => p[1]));
    plot(node, { height: 290, series, marks: true, nokey: true, ...o, y: { label: "nats per token", dom: spanOf(v, .04), ...o.y } });
  });
  chart("ch-position", "c", i => i, { marks: false, every: 9, aria: "Loss at each position of the window", x: { dom: [0, D.about.d - 1], ticks: range(D.about.d / 8).map(i => 8 * i).concat(D.about.d - 1), label: "position in the window (tokens before)", head: "position" }, title: v => `position ${v}` });
  chart("ch-gain", "G", i => i + 1, { aria: "Gain of every level", x: { dom: [.8, L + .2], ticks: range(L, 1), fmt: l => String(2 ** l), label: "tokens in the block", head: "block" }, title: l => `level ${l}: blocks of ${2 ** l} tokens` });
  chart("ch-last", "last", i => i, { aria: "Loss on the last token by length of the context", x: { dom: [-.15, L + .15], ticks: range(L + 1), fmt: l => String(2 ** l - 1), label: "tokens of context", head: "context" }, title: l => `${plural(2 ** l - 1, "token")} of context` });
  mount("ch-mi", node => {
    const floor = 1e-5, series = gather("mi", (i, m) => m.mi_r ? m.mi_r[i] : NaN).map(q => ({ ...q, pts: q.pts.map(p => [p[0], p[1] > floor ? p[1] : NaN]) })), v = series.flatMap(q => q.pts.map(p => p[1])).filter(ok);
    if (!v.length) return absent(node, "Not measured yet.");
    const xs = series.flatMap(q => q.pts.map(p => p[0])), lo = Math.min(...v) / 1.4;
    const whiskers = (g, sx, sy) => {               // 95% intervals of the estimates from samples (lexicalised models)
      for (const q of series) {
        const m = P.models[q.id];
        if (!m || !m.mi_lo) continue;
        m.mi_r.forEach((r, i) => { const a = N(m.mi_lo[i]), b = N(m.mi_hi[i]); if (ok(N(m.mi[i])) && ok(b)) g.append(s("line", { x1: sx(r), x2: sx(r), y1: sy(Math.max(a, lo)), y2: sy(b), style: `stroke:${q.color};stroke-width:1.5;opacity:.7` })); });
      }
    };
    plot(node, { height: 290, series, marks: true, nokey: true, under: whiskers, aria: "Mutual information between two tokens against their distance", x: { log: true, dom: [.93, Math.max(...xs) * 1.07], ticks: [1, 2, 4, 8, 16, 32, 63].filter(t => t <= Math.max(...xs)), label: "distance between the tokens", head: "distance" },
      y: { log: true, dom: [lo, Math.max(...v) * 1.4], fmt: sci, label: "nats" }, title: v_ => `${plural(v_, "token")} apart`, value: v_ => v_ >= .001 ? v_.toFixed(4) : v_.toExponential(1).replace("e-", " \u00d7 10^\u2212") });
  });
}

// ------------------------------------------------------------------ 6. levels during training
function training() {
  const F = D.fits, keys = D.order.filter(k => F[k] && (F[k].level || F[k].phrases || F[k].lex)), sel = $("fit-select"), slider = $("fit-step"), play = $("fit-play");
  if (!keys.length) {
    for (const id of ["ch-levels", "ch-tree", "ch-allfits"]) absent($(id), "No fitted tree in this data file yet.");
    sel.disabled = slider.disabled = play.disabled = true;
    return;
  }
  let key = keys.includes(D.defaults.fit) ? D.defaults.fit : keys[0], i = 0, near = true, timer = null;
  const f = () => F[key], nl = () => f().level.length - 1, tokens = l => plural(2 ** l, "token");
  const isTree = () => !!f().level;
  const lit = l => isTree() && N(f().t_half[l - 1]) <= at0(f().step[i]) * 1.0001;
  const frac = (l, k) => (N(f().level[l - 1][k]) - N(f().level[l][k])) / N(f().gain[l - 1]);

  function begin() {                                // at first show the step where half of the levels are acquired
    const t = isTree() ? f().t_half.map(N).filter(ok).sort((a, b) => a - b) : [], mid = t[Math.floor((t.length - 1) / 2)];
    i = mid ? Math.max(0, f().step.findIndex(v => v >= mid)) : f().step.length - 1;
    slider.max = f().step.length - 1;
  }
  function update() {                               // everything that follows the slider
    slider.value = i;
    const st = f().step[i], n = isTree() ? range(nl(), 1).filter(lit).length : null;
    slider.setAttribute("aria-valuetext", `step ${step(st)}`);
    $("fit-readout").textContent = `Step ${step(st)} of ${step(last(f().step))}. Loss ${fix(f().val[i])}.` + (n == null ? "" : ` Levels acquired: ${n} of ${nl()}.`);
    for (const id of ["ch-levels", "ch-tree"]) if ($(id).cursor) $(id).cursor(at0(st));
  }
  const stop = () => { clearInterval(timer); timer = null; play.textContent = "Play"; play.setAttribute("aria-pressed", "false"); };
  play.addEventListener("click", () => {
    if (timer) return stop();
    if (i >= f().step.length - 1) i = 0;
    play.textContent = "Pause"; play.setAttribute("aria-pressed", "true");
    timer = setInterval(() => { if (i >= f().step.length - 1) return stop(); i++; update(); }, matchMedia("(prefers-reduced-motion: reduce)").matches ? 450 : 150);
    update();
  });
  slider.addEventListener("input", () => { stop(); i = +slider.value; update(); });
  options(sel, keys, key);
  sel.addEventListener("change", () => { stop(); key = sel.value; begin(); all(); });
  segment("level-range", [["near", "Close-up of the gains"], ["full", "Whole range"]], "near", v => { near = v === "near"; redraw("ch-levels"); update(); });

  mount("ch-levels", node => {
    const x = stepAxis(last(f().step)), xs = f().step.map(at0);
    const lex = f().lex;
    $("levels-title").textContent = isTree() ? "Loss when only blocks of a given size are modelled" : lex ? "Loss of the model and of its two parts alone" : "Loss of the grammar during training";
    $("txt-levels").hidden = !isTree();
    $("lex-note").hidden = !lex;
    if (isTree()) {                                 // the two captions quote the selected model (ids fit-...)
      const t = f().t_half.map(N), got = range(t.length).filter(l => ok(t[l])), none = range(t.length).filter(l => !ok(t[l])).map(l => l + 1);
      const put = (id, x) => { if ($(id)) $(id).textContent = x; }, list = a => a.length > 1 ? `${a.slice(0, -1).join(", ")} and ${last(a)}` : a.join("");
      const early = got.slice(1).map((l, j) => [got[j], l]).filter(([a, b]) => t[b] < t[a]);        // pairs of neighbouring levels acquired in the reverse order
      put("fit-name", label(key)); put("fit-name2", label(key));
      put("fit-gains", list(f().gain.map(g => fix(g))));
      put("fit-steps", list(got.map(l => step(t[l]))));
      put("fit-order", (!early.length ? `in order, from the blocks of 2 tokens ${none.length ? "upwards" : "to the whole window"}` : early.length === got.length - 1 ? "in the reverse order, from the largest blocks down" :
        `in order except that ${list(early.map(([a, b]) => `level ${b + 1} comes before level ${a + 1}`))}`) + (none.length ? `; level${none.length > 1 ? "s" : ""} ${list(none)} ${none.length > 1 ? "have" : "has"} no step of acquisition` : ""));
    }
    let series;
    if (isTree()) series = f().level.map((v, l) => ({ id: "l" + l, label: `blocks of ${tokens(l)}`, end: tokens(l), color: size(l), width: 2.2, pts: xs.map((q, k) => [q, N(v[k])]) }));
    else if (lex) series = [["the model", null, 2.6], ["latent part alone (B = 0)", "7 4", 2], ["word pairs alone (E = 0)", "2 4", 2]].map(([t, dash, w], j) => ({ id: "x" + j, label: t, end: t, color: j ? "var(--muted)" : tint(key), dash, width: w, strong: !j, pts: xs.map((q, k) => [q, N(lex[j][k])]) }));
    else series = [{ id: "val", label: "whole windows", color: tint(key), pts: xs.map((q, k) => [q, N(f().val[k])]) }];
    const v = series.flatMap(q => q.pts.map(p => p[1])).filter(ok), low = Math.min(...v), top0 = isTree() ? N(last(f().level[0])) : lex ? Math.max(...lex.map(r => N(last(r)))) : N(last(f().val)), dom = near ? [low - (top0 - low + .3) * .05, top0 + Math.max(.25, (top0 - low) * .25)] : spanOf(v);
    plot(node, { height: 380, series, ends: isTree() || !!lex, x, y: { dom, label: "loss on validation windows, nats per token" }, aria: "Loss by block size against training steps", title: v_ => `step ${step(v_)}`,
      under: (g, sx, sy) => {
        if (isTree()) for (let l = 1; l < series.length; l++) {
          const a = series[l - 1].pts, b = series[l].pts;
          g.append(s("path", { d: "M" + a.concat([...b].reverse()).filter(p => ok(p[1])).map(p => `${sx(p[0]).toFixed(1)},${sy(p[1]).toFixed(1)}`).join("L") + "Z", style: `fill:${size(l)};opacity:.16` }));
        }
      } });
    node.cursor(at0(f().step[i]));
  });

  function drawTree(node) {
    const W = node.clientWidth, L = nl(), d = 2 ** L, wide = W >= 780, rh = wide ? 46 : 40, max = last(f().step), t = f().t_half.map(N), col = 84;
    const top = 26, tx0 = wide ? col : 0, tx1 = wide ? W * .52 : W, y = l => top + (L - l + .5) * rh, treeH = top + (L + 1) * rh;
    const oy = wide ? 0 : treeH + 24, sx0 = wide ? tx1 + 34 : 74, sx1 = W - (wide ? 172 : 8), rh2 = wide ? rh : 48, y2 = l => wide ? y(l) : oy + (L - l + .5) * rh2 + 6;
    const H = wide ? treeH + 14 : oy + L * rh2 + 48, sx = logar([.5, max], [sx0, sx1]);
    const svg = s("svg", { width: W, height: H, role: "img", "aria-label": `Levels of ${label(key)}: ` + range(L, 1).map(l => `${tokens(l)} at step ${step(t[l - 1])}`).join(", ") });
    const leaf = k => tx0 + (tx1 - tx0) * (k + .5) / d, cx = (l, k) => leaf((k + .5) * 2 ** l - .5), edges = {}, nodes = {};
    for (let l = L; l >= 1; l--) {
      edges[l] = s("path", { d: range(d >> l).map(k => [0, 1].map(j => `M${cx(l, k).toFixed(1)},${y(l)}L${cx(l - 1, 2 * k + j).toFixed(1)},${y(l - 1)}`).join("")).join(""), style: "fill:none" });
      svg.append(edges[l]);
    }
    for (let l = L; l >= 0; l--) {
      const r = l ? 3.2 + l * .75 : Math.min(2.4, (tx1 - tx0) / d / 2.6);
      nodes[l] = s("g", null, ...range(d >> l).map(k => s("circle", { cx: cx(l, k).toFixed(1), cy: y(l), r })));
      svg.append(nodes[l]);
      if (wide) svg.append(s("text", { x: 0, y: y(l) + 4, text: tokens(l) }));
    }
    nodes[0].setAttribute("style", `fill:${size(0)}`);
    svg.append(s("text", { class: "m", x: 0, y: 12, text: wide ? "block size" : `one window of ${d} tokens` }));
    if (wide) svg.append(s("text", { class: "m", x: sx0, y: 12, text: "gain of the level, share of its final value" }), s("text", { class: "m", x: W, y: 12, "text-anchor": "end", text: "acquired at, final gain" }));
    const ay = y2(1) + (wide ? rh * .55 : rh2 * .4), over = s("g"), cursor = s("line", { class: "cursor", y1: y2(L) - rh2 * .42, y2: ay });
    const order = range(L, 1).filter(l => ok(t[l - 1])).sort((a, b) => t[a - 1] - t[b - 1]), st = f().step.map(at0);
    for (let l = L; l >= 1; l--) {
      const cy = y2(l), g = N(f().gain[l - 1]), has = g > 0, bar = s("g", { "shape-rendering": "crispEdges" }), th = 14;
      svg.append(s("line", { class: "grid", x1: sx0, x2: sx1, y1: cy, y2: cy }));
      if (has) for (let k = 0; k + 1 < st.length; k++) {                               // the strip: gain over its final value
        const a = clamp((frac(l, k) + frac(l, k + 1)) / 2, 0, 1);
        const xa = Math.round(sx(st[k])), xb = Math.round(sx(st[k + 1]));
        if (a > .02 && xb > xa) bar.append(s("rect", { x: xa, width: xb - xa, y: cy - th / 2, height: th, style: `fill:${size(l)};opacity:${(a * .85).toFixed(2)}` }));
      }
      svg.append(bar);
      if (ok(t[l - 1])) svg.append(s("circle", { cx: sx(at0(t[l - 1])), cy, r: 6, style: `fill:${size(l)};stroke:var(--paper);stroke-width:2.5` }));
      const rank = order.indexOf(l), when = !has ? "no final gain" : t[l - 1] < 1 ? "from the start" : `step ${step(t[l - 1])}, ${ordinal(rank + 1)}`;
      if (wide) over.append(s("text", { class: "b", x: W, y: cy - 2, "text-anchor": "end", text: when }), s("text", { class: "m", x: W, y: cy + 14, "text-anchor": "end", text: `${fix(g, 3)} nats per token` }));
      else over.append(s("text", { x: 0, y: cy + 4, text: tokens(l) }), s("text", { class: "m halo", x: sx1, y: cy - 12, "text-anchor": "end", text: `${when}; ${fix(g, 3)} nats` }));
    }
    svg.append(cursor, over);
    svg.append(s("line", { class: "axis", x1: sx0, x2: sx1, y1: ay, y2: ay }));
    for (const v of stepAxis(max).ticks) svg.append(s("line", { class: "axis", x1: sx(v), x2: sx(v), y1: ay, y2: ay + 4 }), s("text", { class: "m", x: sx(v), y: ay + 17, "text-anchor": v < 1 ? "start" : "middle", text: step(v) }));
    svg.append(s("text", { class: "m", x: sx1, y: ay + 34, "text-anchor": "end", text: "training step" }));
    node.replaceChildren(svg);
    node.cursor = v => {
      cursor.setAttribute("x1", sx(v)); cursor.setAttribute("x2", sx(v));
      for (let l = 1; l <= L; l++) {
        const q = lit(l);
        edges[l].setAttribute("style", `fill:none;stroke:${q ? size(l) : "var(--rule)"};stroke-width:${q ? 1.75 : 1}`);
        nodes[l].setAttribute("style", q ? `fill:${size(l)};stroke:var(--paper);stroke-width:1` : "fill:var(--paper);stroke:var(--muted);stroke-width:1.25");
      }
    };
    node.cursor(at0(f().step[i]));
  }
  function drawPhrases(node) {
    const P = f().phrases, xs = f().step.map(at0), series = P.map((v, j) => ({ id: "w" + j, label: j ? `phrases of ${2 ** j + 1} to ${2 ** (j + 1)} tokens` : "phrases of 2 tokens", end: j ? `${2 ** j + 1}\u2013${2 ** (j + 1)} tokens` : "2 tokens", color: size(j + 1), pts: xs.map((q, k) => [q, N(v[k])]) }));
    const v = series.flatMap(q => q.pts.map(p => p[1]));
    plot(node, { height: 340, series, ends: true, x: stepAxis(last(f().step)), y: { log: true, dom: [Math.min(...v) / 1.2, Math.max(...v) * 1.2], ticks: range(8, -1).map(e => 2 ** e).filter(q => q >= Math.min(...v) / 1.2 && q <= Math.max(...v) * 1.2), fmt: String, label: "expected phrases per window" }, aria: "Number of phrases by width against training steps", title: q => `step ${step(q)}`, value: q => fix(q, 1) });
    node.cursor(at0(f().step[i]));
  }
  mount("ch-tree", node => {
    $("fig-tree").hidden = !!f().lex;               // a lexicalised model has no levels to score
    if (f().lex) return;
    $("tree-title").textContent = isTree() ? "Levels acquired so far, and when" : "Phrases of the grammar\u2019s parses, by width";
    $("txt-order").hidden = !isTree();
    let note = $("grammar-note");
    if (!note) $("txt-order").after(note = h("figcaption", { id: "grammar-note", text: "A grammar has no fixed levels, so no loss by block size was logged. Shown instead: how many phrases of each width its parses of validation windows contain, on average. A fixed binary tree over 64 tokens has 32, 16, 8, 4, 2 and 1." }));
    note.hidden = isTree();
    if (isTree()) drawTree(node); else drawPhrases(node);
  });
  mount("ch-allfits", node => {
    const trees = keys.filter(k => F[k].t_half), L = D.about.L;
    if (!trees.length) return absent(node, "No level history yet.");
    const series = trees.sort((a, b) => (a === key) - (b === key)).map(k => ({ id: k, label: label(k), family: D.models[k].family, open: fam(D.models[k].family)[3], color: k === key ? tint(k) : "var(--muted)", faint: k !== key, end: k === key ? label(k) : false, strong: true, width: k === key ? 2.5 : 1.25, r: k === key ? 5 : 3, pts: F[k].t_half.map((t, l) => [l + 1, at0(N(t))]).filter(p => ok(p[1])) }));
    const v = series.flatMap(q => q.pts.map(p => p[1]));
    plot(node, { height: 320, series, ends: true, marks: true, x: { dom: [.85, L + .15], ticks: range(L, 1), fmt: l => String(2 ** l), label: "tokens in the block", head: "block" }, y: { log: true, dom: [Math.min(...v) / 1.3, Math.max(...v) * 1.3], ticks: Math.min(...v) < 1 ? [.5, ...logTicks(1, Math.max(...v) * 1.3)] : logTicks(Math.min(...v) / 1.3, Math.max(...v) * 1.3, Math.max(...v) / Math.min(...v) < 40 ? [1, 2, 5] : [1]), fmt: step, label: "training step, log scale" }, title: l => `level ${l}: blocks of ${2 ** l} tokens`, value: step, aria: "Acquisition step of every level for all fitted trees" });
  });
  function all() { for (const id of ["ch-levels", "ch-tree", "ch-allfits"]) redraw(id); update(); }
  begin();
  all();
}

// ------------------------------------------------------------------ 7. the learners
function learners() {
  const R = D.learners, keys = ["real", ...ORDER].flatMap(f => D.learner_order.filter(k => R[k].family === f)), real = R["ln-real"], chosen = new Set(D.defaults.learners);
  const counts = (q, j) => !q.counts || q.counts[j];
  const dashOf = k => { const same = keys.filter(q => R[q].family === R[k].family).sort((a, b) => N(R[a].final_real) - N(R[b].final_real)); return R[k].family === "real" ? DASH[R[k].seed ? 1 : 0] : DASH[same.indexOf(k) % 4]; };
  const look = k => ({ id: k, label: lname(R[k]), color: D.models[R[k].source] ? tint(R[k].source) : colour(R[k].family), family: R[k].family, open: fam(R[k].family)[3], dash: dashOf(k), width: k === "ln-real" ? 3 : 2, strong: k === "ln-real" });
  if (!keys.length) { for (const id of ["ch-transfer", "ch-bands", "ch-half"]) absent($(id), "No learner in this data file yet."); return; }
  picker("learner-picker", keys.map(k => ({ id: k, label: lname(R[k]), family: R[k].family, line: look(k) })), chosen, () => { redraw("ch-transfer"); redraw("ch-half"); bands(); });
  const on = () => keys.filter(k => chosen.has(k)), none = node => absent(node, "Select at least one source."), max = Math.max(...keys.map(k => last(R[k].step)));

  mount("ch-transfer", node => {
    if (!on().length) return none(node);
    const series = on().map(k => ({ ...look(k), pts: R[k].step.map((v, i) => [at0(v), N(R[k].real[i])]) })), tri = D.models["ngram:3"];
    plot(node, { height: 380, series, ends: true, every: 13, refs: tri ? [{ y: N(tri.ce), label: "trigram" }] : [], x: stepAxis(max), y: { dom: spanOf(series.flatMap(q => q.pts.map(p => p[1])), .03), label: "loss on real text, nats per token" }, title: v => `step ${step(v)}`, aria: "Loss of the learner on real text against training steps, by source" });
  });

  const L = R[keys[0]].t.length;
  $("band-key").replaceChildren(h("span", { text: "Window doubled to" }), ...range(L, 1).map(j => h("span", null, swatch({ color: size(j), width: 2.5 }), h("span", { text: j === L ? `${2 ** j} tokens` : String(2 ** j) }))),
    h("span", null, swatch({ color: "var(--muted)", dash: "3 3" }, 26), h("span", { text: "band does not count" })));
  function bands() {
    const box = $("ch-bands");
    for (const c of box.querySelectorAll(".chart")) { charts.delete(c); if (watch) watch.unobserve(c); }
    if (!on().length) return none(box);
    box.replaceChildren(...on().map(k => h("div", null, h("h4", null, icon(R[k].family, look(k).color), h("span", { text: lname(R[k]) })), h("p", { id: `bn-${k}` }), h("div", { class: "chart", id: `bc-${k}` }))));
    for (const k of on()) {
      const q = R[k], none_ = range(L, 1).filter(j => !(N(q.gain[j - 1]) > 0));
      $(`bn-${k}`).textContent = none_.length ? `No final gain at ${none_.map(j => 2 ** j).join(", ")} tokens.` : "";
      mount(`bc-${k}`, node => {
        const series = range(L, 1).filter(j => !none_.includes(j)).map(j => ({ id: "b" + j, label: `${2 ** j} tokens` + (counts(q, j - 1) ? "" : " (does not count)"), color: size(j), width: counts(q, j - 1) ? 2.2 : 1.1, dash: counts(q, j - 1) ? null : "3 3", pts: q.step.map((v, i) => [at0(v), N(q.a[j - 1][i])]) }));
        if (!series.length) return absent(node, "No band gains anything.");
        plot(node, { height: 158, series, table: false, nokey: true, x: { ...stepAxis(max), label: null, ticks: [.5, ...logTicks(10, max)] }, y: { dom: [-.25, 1.5], ticks: [0, .5, 1], fmt: v => ["0", "\u00bd", "1"][2 * v] }, title: v => `step ${step(v)}`, value: v => fix(v), aria: `Acquisition of context bands, ${q.label}`,
          under: (g, sx, sy) => range(L, 1).forEach(j => { const t = N(q.t[j - 1]); if (!none_.includes(j) && ok(t)) g.append(s("circle", { cx: sx(at0(t)), cy: sy(.5), r: 4, style: `fill:${counts(q, j - 1) ? size(j) : "var(--paper)"};stroke:${size(j)};stroke-width:1.5` })); }) });
      });
    }
  }
  bands();

  mount("ch-half", node => {
    if (!on().length) return none(node);
    const all = on().flatMap(k => R[k].t.map(N)).filter(ok), hi = Math.max(...all) * 2.2, never = hi / 1.25, lo = Math.min(...all) / 1.4;
    const series = on().sort((a, b) => (a === "ln-real") - (b === "ln-real")).map(k => ({ ...look(k), width: k === "ln-real" ? 3 : 1.4, r: 5, pts: R[k].t.map((t, j) => [j + 1, N(R[k].gain[j]) > 0 && N(t) === Infinity ? never : N(t), { open: !counts(R[k], j), never: N(t) === Infinity }]) }));
    plot(node, { height: 360, series, key: true, marks: true, x: { dom: [.8, L + .2], ticks: range(L, 1), fmt: j => String(2 ** j), label: "window doubled to this many tokens", head: "window" }, y: { log: true, dom: [lo, hi], ticks: logTicks(lo, hi / 1.6, hi / lo < 300 ? [1, 3] : [1]), fmt: step, label: "training step, log scale" }, title: j => `band ${j}: window doubled to ${2 ** j} tokens`, value: (v, q, p) => p[2].never ? "never" : step(v), aria: "Step at which each context band is half acquired, by source",
      under: (g, sx, sy, b) => {
        const p = real ? real.t.map((t, j) => [j + 1, N(t)]).filter(q => ok(q[1])) : [];
        if (p.length > 1) g.append(s("path", { d: "M" + [...p.map(q => [q[0], q[1] * 2]), ...[...p].reverse().map(q => [q[0], q[1] / 2])].map(q => `${sx(q[0])},${sy(q[1])}`).join("L") + "Z", style: "fill:var(--real);opacity:.14" }));
        if (series.some(q => q.pts.some(r => r[2].never))) g.append(s("text", { class: "m", x: b.x0 + 4, y: sy(never) + 4, text: "never" }));
      } });
  });
}

// the learner against the exact predictors of its source, one source at a time: KL divergence to each level by step
function staged() {
  const R = D.learners, keys = D.learner_order.filter(k => R[k].gt_kl), sel = $("staged-select"), floor = 1e-3;
  if (!keys.length) { sel.disabled = true; return absent($("ch-staged"), "No learner with exact predictors in this data file yet."); }
  let key = keys.includes(D.defaults.staged) ? D.defaults.staged : keys[0];
  const drawn = v => Math.max(N(v), floor), context = l => l ? plural(2 ** l - 1, "token") : "no context";      // drawn: clamped for the logarithmic axis
  const all = keys.flatMap(k => R[k].gt_kl.kl.flatMap(c => (c || []).map(drawn))).filter(ok), max = Math.max(...keys.map(k => last(R[k].gt_kl.step)));
  const dom = [Math.min(...all) / 1.4, Math.max(...all) * 1.15];                   // the same axes for every source
  const levels = () => range(R[key].gt_kl.kl.length).filter(l => R[key].gt_kl.kl[l]);
  function caption() {                              // heading, key and note follow the source
    const noun = { hmm: "chain", lhmm: "chain", pcfg: "grammar", ngram: "model", gpt: "model" }[R[key].family] || "tree", on = levels(), off = range(R[key].gt_kl.kl.length).filter(l => !on.includes(l));
    $("staged-title").textContent = `A transformer trained on a ${noun}\u2019s samples: its distance to the ${noun}\u2019s exact predictors`;
    $("staged-noun").textContent = noun;
    $("staged-absent").textContent = off.length ? `The results have no values for level${off.length > 1 ? "s" : ""} ${off.length > 1 ? `${off[0]} to ${last(off)}` : off[0]} of this source.` : "";
    $("staged-key").replaceChildren(h("div", null, "Level l: the source\u2019s exact predictor given the last 2", h("sup", { text: "l" }), " \u2212 1 tokens"),
      ...on.map(l => h("span", null, swatch({ color: size(l), width: 2.5 }), h("span", { text: `${l ? "" : "l = "}${l}: ${context(l)}` }))));
  }
  function readout() {                              // the numbers of the paragraph under the chart (ids staged-...) follow the source
    const q = R[key].gt_kl, on = levels(), end = l => N(last(q.kl[l])), put = (id, t) => { if ($(id)) $(id).textContent = t; };
    const low = l => { const c = q.kl[l].map(N), i = c.indexOf(Math.min(...c)); return [step(q.step[i]), fix(c[i]), fix(last(c))]; };
    const near = on.reduce((a, l) => end(l) < end(a) ? l : a), top = on.filter(l => l > 1);
    put("staged-source", lname(R[key]));
    for (const l of [0, 1]) (on.includes(l) ? low(l) : ["n/a", "n/a", "n/a"]).forEach((t, i) => put(`staged-${"sve"[i]}${l}`, t));
    put("staged-end", int(last(q.step)));
    put("staged-near", context(near));
    put("staged-vnear", fix(end(near)));
    if ($("staged-upper")) $("staged-upper").hidden = top.length < 2;
    if (top.length > 1) { const lo = fix(Math.min(...top.map(end))), hi = fix(Math.max(...top.map(end))); put("staged-top", `${top[0]} to ${last(top)}`); put("staged-range", lo === hi ? `at ${lo}` : `between ${lo} and ${hi}`); }
  }
  options(sel, keys, key, k => lname(R[k]), k => R[k].family);
  sel.addEventListener("change", () => { key = sel.value; caption(); readout(); redraw("ch-staged"); });
  caption();
  readout();
  mount("ch-staged", node => {
    const q = R[key].gt_kl, series = levels().map(l => ({ id: "k" + l, label: `level ${l} (${context(l)})`, end: `l = ${l}`, color: size(l), width: 2.2, pts: q.step.map((v, i) => [at0(v), drawn(q.kl[l][i]), { v: q.kl[l][i] }]) }));
    plot(node, { height: 400, series, ends: true, x: stepAxis(max), y: { log: true, dom, ticks: logTicks(...dom, [1, 2, 5]), fmt: v => String(+v.toPrecision(1)), label: "KL divergence, nats, log scale" },
      title: v => `step ${step(v)}`, value: (v, s_, p) => fix(p[2].v, 3), aria: `KL divergence from each exact predictor of the source to the learner against training steps, ${R[key].label}` });
  });
}

// ------------------------------------------------------------------ 8. verdicts
function verdicts() {
  const M = D.models, keys = D.order.filter(k => M[k].evaluated && k !== "small"), box = $("tb-verdicts"), learner = k => { const r = Object.values(D.learners).find(q => q.source === k); return r ? fix(r.final_real) : "\u2013"; };
  const cell = v => { const t = !v || v.ok == null ? ["na", "", "not measured"] : v.ok ? ["yes", "\u2713", "pass"] : ["no", "\u2717", "fail"]; return h("td", { class: "left" }, h("span", { class: `v ${t[0]}` }, t[1] && h("span", { "aria-hidden": "true", text: t[1] }), h("span", { text: t[2] }))); };
  const head = ["Model", "Loss", "Reverse gap", "Loss, late positions", "Learner on real text", "F", "S", "H", "D", "Refit error"], body = [];
  if (!keys.length) absent(box, "No model has been evaluated yet.");
  else {
    for (const f of ORDER) {
      const ks = keys.filter(k => M[k].family === f);
      if (f !== "gpt" && ks.length) body.push(h("tr", { class: "group" }, h("td", { colspan: head.length }, h("span", { class: "v" }, icon(f), h("span", { text: fam(f)[0] })))));
      for (const k of ks) { const m = M[k], v = m.verdict || {}; body.push(h("tr", null, h("td", { text: k === "ref" ? "transformer T" : label(k) }), h("td", { text: fix(m.ce) }), h("td", { text: fix(m.R) }), h("td", { text: fix(m.lc) }), h("td", { text: learner(k) }), cell(v.F), cell(v.S), cell(v.H), cell(v.D), h("td", { text: m.refit ? fix(m.refit.value, 3) : "\u2013" }))); }
    }
    box.replaceChildren(h("table", null, h("thead", null, h("tr", null, ...head.map((t, i) => h("th", { class: i > 4 && i < 9 ? "left" : null, text: t })))), h("tbody", null, ...body)));
  }
  predictions();
  const C = D.comparisons, cb = $("tb-comparisons");
  if (!C.length) return absent(cb, "No comparison can be made yet.");
  const rows = [];
  let group = "";
  for (const c of C) {
    const [g, ...rest] = c.comparison.split(", ");
    if (g !== group) rows.push(h("tr", { class: "group" }, h("td", { colspan: 7, text: (group = g)[0].toUpperCase() + g.slice(1) })));
    rows.push(h("tr", null, h("td", { text: c.A + (c.A_exploratory ? NEW : "") }), h("td", { class: "left wrap", text: c.B + (c.B_exploratory ? NEW : "") }), h("td", { class: "left wrap", text: [rest.join(", "), c.note].filter(Boolean).join(": ") }), h("td", { text: fix(c.diff.value, 3) }), h("td", { text: `${fix(c.diff.lo, 3)} to ${fix(c.diff.hi, 3)}` }), h("td", { text: fix(c.threshold, 3) }), h("td", { class: "left", text: c.counts == null ? "not known" : c.counts ? "yes" : "no" })));
  }
  cb.replaceChildren(h("table", null, h("thead", null, h("tr", null, ...["A", "B", "At", "Loss of A \u2212 loss of B", "95% interval", "3 \u00d7 seeds", "Counts"].map((t, i) => h("th", { class: i === 1 || i === 2 || i === 6 ? "left" : null, text: t })))), h("tbody", null, ...rows)));
}

function predictions() {                            // each with the numbers that decide it and whether it held
  const P = D.predictions || [], box = $("tb-predictions"), SOURCE = { "section 7": "In the protocol, before any run", "amendment A": "In amendment A, after the pilot runs and before the main runs",
    "amendment B": "In amendment B, during the main runs (exploratory models)" };
  if (!P.length) return absent(box, "No predictions in this data file.");
  const number = v => v == null ? "\u2013" : typeof v === "boolean" ? (v ? "yes" : "no") : v === "inf" ? "\u221e" : typeof v === "string" ? v : Array.isArray(v) ? v.map(x => x === "inf" ? "never" : number(x)).join(", ") :
    typeof v === "object" ? `${fix(v.value, 3)} (${fix(v.lo, 3)}\u00a0to\u00a0${fix(v.hi, 3)})` : Number.isInteger(v) ? int(v) : Math.abs(v) >= 100 ? int(v) : fix(v, 3);
  const state = p => p.awaiting && p.awaiting.length ? ["na", "", "not evaluated"] : p.holds === true ? ["yes", "\u2713", "held"] : p.holds === false ? ["no", "\u2717", "did not hold"] : ["na", "", p.empty ? "no result yet" : "not decided"];
  const out = [];
  let source = "";
  for (const p of P) {
    if (p.source !== source) { source = p.source; out.push(h("h4", { text: SOURCE[source] || source })); }
    const [c, m, t] = state(p);
    out.push(h("div", { class: "prediction" }, h("p", { text: p.prediction }),
      h("div", null, ...(p.empty ? [] : p.groups.flatMap(g => [g.title && h("p", { class: "what", text: g.title }), h("dl", null, ...g.rows.map(([k, v]) => h("div", null, h("dt", { text: k }), h("dd", { text: number(v) }))))])),
        p.awaiting && p.awaiting.length ? h("p", { class: "what wait", text: `No evaluation of: ${p.awaiting.slice(0, 6).join(", ")}${p.awaiting.length > 6 ? ` and ${p.awaiting.length - 6} more` : ""}.` }) : null),
      h("p", { class: `v ${c}` }, m && h("span", { "aria-hidden": "true", text: m }), h("span", { text: t }))));
  }
  box.replaceChildren(...out);
}

// ------------------------------------------------------------------ start
function contents() {                               // the entry of the section in view is marked in the contents
  if (!window.IntersectionObserver) return;
  const links = new Map([...document.querySelectorAll(".rail a")].map(a => [a.getAttribute("href").slice(1), a]));
  const io = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { for (const a of links.values()) a.removeAttribute("aria-current"); links.get(e.target.id).setAttribute("aria-current", "true"); } }, { rootMargin: "-20% 0px -70% 0px" });
  for (const id of links.keys()) io.observe($(id));
}
function start(data) {
  D = data;
  shades();
  for (const e of document.querySelectorAll("[data-family]")) e.replaceChildren(icon(e.dataset.family));
  for (const part of [fillValues, header, schematics, ladder, symbols, samples, gap, training, learners, staged, verdicts, contents])
    try { part(); } catch (e) { console.error(`explainer: ${part.name}:`, e); }     // one broken part must not stop the others
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { for (const c of charts.values()) c.draw(); });
}
fetch("data.json").then(r => { if (!r.ok) throw new Error(`data.json: ${r.status}`); return r.json(); }).then(start).catch(e => {
  const b = $("test-banner");
  b.hidden = false;
  b.textContent = `The data could not be loaded (${e.message}).`;
});
})();
