{
const $ = id => document.getElementById(id), NS = "http://www.w3.org/2000/svg";
const NAME = {residual: "Residual tree", deep: "Deep SwiGLU", shallow: "Shallow SwiGLU", dln: "Deep linear", tree: "Tree-wired SwiGLU", shuffled: "Residual tree, shuffled tokens"};
const col = a => `var(--${a})`;
const num = x => x >= 1e6 ? +(x / 1e6).toPrecision(2) + "M" : x >= 1e4 ? Math.round(x / 1e3) + "k" : x >= 1000 ? Math.round(x).toLocaleString("en-US") : x >= 10 ? String(Math.round(x)) : String(+(+x).toPrecision(2));
const sup = n => String(n).replace(/./g, c => ({"-": "⁻", ".": "·"}[c] || "⁰¹²³⁴⁵⁶⁷⁸⁹"[c]));
const p10 = x => { const e = Math.round(Math.log10(x)); return e >= 0 && e < 4 ? num(x) : "10" + sup(e); };
const el = (t, a, txt) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); if (txt != null) e.textContent = txt; return e; };
const tip = $("tip");
function showTip(ev, lines) {
  tip.replaceChildren(...lines.map((l, i) => { const d = document.createElement("div"); if (!i) { const b = document.createElement("b"); b.textContent = l; d.append(b); } else d.textContent = l; return d; }));
  tip.style.display = "block";
  const r = tip.getBoundingClientRect();
  tip.style.left = Math.max(8, Math.min(innerWidth - r.width - 8, ev.clientX + 14)) + "px";
  tip.style.top = (ev.clientY + r.height + 26 > innerHeight ? ev.clientY - r.height - 12 : ev.clientY + 16) + "px";
}
const hideTip = () => tip.style.display = "none";

/* ---------- a small line chart: log or linear axes, bands, markers, crosshair ---------- */
const charts = new Map();
const ro = new ResizeObserver(es => { for (const e of es) charts.get(e.target)?.(); });
function chart(id, make) {
  const svg = $(id), draw = () => plot(svg, make());
  charts.set(svg, draw); ro.observe(svg); draw();
  return draw;
}
function plot(svg, c) {
  const W = Math.max(svg.clientWidth, 200), H = c.h || 280, m = {l: 50, r: c.right || 14, t: c.top || 10, b: c.xl ? 44 : 26, ...c.m};
  svg.setAttribute("viewBox", `0 0 ${W} ${H}`); svg.style.height = H + "px"; svg.replaceChildren();
  const f = (ax, a, b) => { const g = ax.log ? Math.log : x => x, lo = g(ax.min), hi = g(ax.max); return v => a + (g(ax.log ? Math.max(v, ax.min) : v) - lo) / (hi - lo) * (b - a); };
  const X = f(c.x, m.l, W - m.r), Y = f(c.y, H - m.b, m.t);
  for (const t of c.y.ticks) {
    svg.append(el("line", {x1: m.l, x2: W - m.r, y1: Y(t), y2: Y(t), stroke: "var(--line)"}));
    svg.append(el("text", {x: m.l - 8, y: Y(t) + 4, "text-anchor": "end", "font-size": 13, class: "s"}, (c.y.fmt || num)(t)));
  }
  for (const t of c.x.ticks) svg.append(el("text", {x: X(t), y: H - m.b + 18, "text-anchor": "middle", "font-size": 13, class: "s"}, (c.x.fmt || num)(t)));
  if (c.xl) svg.append(el("text", {x: (m.l + W - m.r) / 2, y: H - 5, "text-anchor": "middle", "font-size": 13.5, class: "s"}, c.xl));
  if (c.title) svg.append(el("text", {x: 0, y: 13, "font-size": 14, "font-weight": 700}, c.title));
  for (const h of c.hlines || []) {
    if (h.y == null) continue;
    svg.append(el("line", {x1: m.l, x2: W - m.r, y1: Y(h.y), y2: Y(h.y), stroke: "var(--sub)", "stroke-dasharray": "6 4", "stroke-width": 1.2}));
    if (h.text) svg.append(el("text", {x: h.left ? m.l + 4 : W - m.r, y: Y(h.y) - 5, "text-anchor": h.left ? "start" : "end", "font-size": 13, class: "s"}, h.text));
  }
  for (const s of c.series) {
    const pts = s.pts.filter(p => p[1] != null && isFinite(p[1]));
    if (s.band) { const q = s.band.filter(p => p[1] != null && p[2] != null); if (q.length) svg.append(el("path", {d: "M" + q.map(p => X(p[0]) + " " + Y(p[1])).join("L") + "L" + q.slice().reverse().map(p => X(p[0]) + " " + Y(p[2])).join("L") + "Z", fill: s.color, opacity: .15})); }
    if (pts.length) svg.append(el("path", {d: "M" + pts.map(p => X(p[0]).toFixed(1) + " " + Y(p[1]).toFixed(1)).join("L"), fill: "none", stroke: s.color, "stroke-width": s.w || 2.2, "stroke-linejoin": "round", "stroke-linecap": "round", "stroke-dasharray": s.dash || "none"}));
    if (s.dots) for (const p of pts) svg.append(el("circle", {cx: X(p[0]), cy: Y(p[1]), r: 5, fill: s.color, stroke: "var(--bg)", "stroke-width": 2}));
    if (s.label && pts.length) { const p = pts[s.at === 0 ? 0 : pts.length - 1]; svg.append(el("text", {x: X(p[0]) + (s.dx ?? 10), y: Y(p[1]) + (s.dy ?? 4), "font-size": 13.5, "text-anchor": s.anchor || "start"}, s.label)); }
  }
  for (const v of c.vlines || []) {
    svg.append(el("line", {x1: X(v.x), x2: X(v.x), y1: m.t, y2: H - m.b, stroke: v.color || "var(--sub)", "stroke-dasharray": "3 3", "stroke-width": 1.3}));
    if (v.text) svg.append(el("text", {x: X(v.x) + 4, y: m.t + 11, "font-size": 12.5, class: "s"}, v.text));
  }
  for (const k of c.marks || []) {
    svg.append(el("circle", {cx: X(k.x), cy: Y(k.y), r: k.r || 6, fill: k.fill || "var(--ink)", stroke: k.stroke || "var(--hero)", "stroke-width": 2}));
    if (k.text) svg.append(el("text", {x: X(k.x) + 5, y: Y(k.y) - 9, "font-size": 13, "font-weight": 700}, k.text));
  }
  if (c.cursor != null) svg.append(el("line", {x1: X(c.cursor), x2: X(c.cursor), y1: m.t, y2: H - m.b, stroke: "var(--ink)", "stroke-width": 1.5}));
  const hit = el("rect", {x: m.l, y: 0, width: Math.max(W - m.l - m.r, 1), height: H - m.b, fill: "transparent"});
  const cross = el("line", {y1: m.t, y2: H - m.b, stroke: "var(--sub)", "stroke-width": 1, visibility: "hidden"});
  svg.append(cross, hit);
  const xs = [...new Set(c.series.flatMap(s => s.pts.map(p => p[0])))].sort((a, b) => a - b);
  const near = ev => { const r = svg.getBoundingClientRect(), px = (ev.clientX - r.left) * W / r.width; return xs.reduce((a, b) => Math.abs(X(b) - px) < Math.abs(X(a) - px) ? b : a); };
  hit.addEventListener("pointermove", ev => {
    const x = near(ev);
    cross.setAttribute("x1", X(x)); cross.setAttribute("x2", X(x)); cross.setAttribute("visibility", "visible");
    showTip(ev, [(c.xt || (v => num(v)))(x), ...c.series.map(s => { const p = s.pts.reduce((a, b) => Math.abs(X(b[0]) - X(x)) < Math.abs(X(a[0]) - X(x)) ? b : a); return Math.abs(X(p[0]) - X(x)) > 12 ? null : `${s.name}: ${p[1] == null ? (c.none || "never") : (c.yt || num)(p[1])}`; }).filter(Boolean)]);
    if (c.scrub && ev.buttons) c.scrub(x);
  });
  hit.addEventListener("pointerdown", ev => c.scrub?.(near(ev)));
  hit.addEventListener("pointerleave", () => { hideTip(); cross.setAttribute("visibility", "hidden"); });
}
const key = (id, items) => $(id).replaceChildren(...items.map(([c, t]) => { const li = document.createElement("li"), i = document.createElement("i"); i.style.color = c; li.append(i, t); return li; }));
const seg = (id, items, get, set) => {
  const b = items.map(([v, t]) => { const x = document.createElement("button"); x.type = "button"; x.textContent = t; x.id = id + "-" + v; x.onclick = () => { set(v); paint(); }; return [v, x]; });
  const paint = () => b.forEach(([v, x]) => x.setAttribute("aria-pressed", v === get()));
  $(id).replaceChildren(...b.map(x => x[1])); paint();
  return paint;
};


/* ---------- shared ---------- */
const MAIN = ["residual", "deep", "shallow", "dln"], CTRL = ["tree", "shuffled"], L = 4, D = 16;
const pct = v => v == null ? "–" : (100 * Math.min(v, 9.99)).toFixed(v < .0995 ? 1 : 0) + "%";
const mix = (f, a, b) => `color-mix(in oklab, ${a} ${Math.round(Math.max(0, Math.min(1, f ?? 0)) * 100)}%, ${b})`;
const pows = (lo, hi) => { const o = []; for (let e = Math.ceil(Math.log10(lo) - 1e-9); 10 ** e <= hi * 1.0001; e++) o.push(10 ** e); return o; };
const R = DATA.runs, have = a => a in R;
const BUDGET = {3: 2e7, 4: 1e8, 5: 4e8, 6: 2e8};

/* ---------- the replay: four networks on one clock ---------- */
const S = {lx: 6, play: null, focus: "residual"}, LX0 = 2, LX1 = 8;
const idx = a => { const r = R[a], x = 10 ** S.lx; let i = 0; while (i + 1 < r.x.length && r.x[i + 1] <= x * 1.0001) i++; return i; };
const TREES = {};
function buildTree(a) {
  const svg = $("t-" + a), W = Math.max(svg.clientWidth, 150), gap = W / D, rowH = Math.min(40, W / 8.5), tokH = Math.min(20, gap * 1.15);
  const base = 10 + rowH * L, H = base + tokH + 4;
  svg.setAttribute("viewBox", `0 0 ${W} ${H}`); svg.style.height = H + "px"; svg.replaceChildren();
  const x = (h, i) => (i + .5) * 2 ** h * gap, y = h => base - h * rowH;
  const r = R[a], key = {}; r.nodes.forEach(([h, i], k) => key[h + "," + i] = k);
  const T = {nodes: [], links: [], toks: [], trunk: []};
  const span = (h, i) => h ? `tokens ${i * 2 ** h + 1}–${(i + 1) * 2 ** h}` : `token ${i + 1}`;
  const say = (e, f) => { e.addEventListener("pointermove", ev => showTip(ev, f())); e.addEventListener("pointerleave", hideTip); };
  const facts = (k, h, i) => { const j = idx(a); return [`${NAME[a]}: ${h ? "symbol over " : ""}${span(h, i)}`, `learned: ${Math.round(100 * (r.node[j][k] ?? 0))}%`, `directions used: ${r.rank[j][k]}`, h ? `${Math.round(100 * (r.pure[j][k] ?? 0))}% of its use goes through the symbol` : ""].filter(Boolean); };
  for (let h = 0; h < L; h++) for (let i = 0; i < 2 ** (L - h); i++) {
    const path = i === 2 ** (L - h) - 1, ln = el("line", {x1: x(h, i), y1: h ? y(h) : base, x2: x(h + 1, i >> 1), y2: y(h + 1), "stroke-linecap": "round"});
    svg.append(ln);
    if (path) T.trunk.push([ln, h + 1, 0]); else { T.links.push([ln, key[h + "," + i]]); const hit = el("line", {x1: x(h, i), y1: h ? y(h) : base, x2: x(h + 1, i >> 1), y2: y(h + 1), stroke: "transparent", "stroke-width": 12}); say(hit, () => facts(key[h + "," + i], h, i)); svg.append(hit); }
  }
  for (let h = 1; h <= L; h++) for (let i = 0; i < 2 ** (L - h); i++) {
    const path = i === 2 ** (L - h) - 1, c = el("circle", {cx: x(h, i), cy: y(h), r: Math.min(8.5, gap * 2 ** h * .3), stroke: "var(--sub)", "stroke-width": 1.1});
    svg.append(c);
    if (path) T.trunk.push([c, h, 1]); else { const k = key[h + "," + i]; T.nodes.push([c, k]); say(c, () => facts(k, h, i)); }
  }
  const w = Math.min(gap - 2, 17);
  for (let i = 0; i < D; i++) {
    const last = i === D - 1, t = el("rect", {x: x(0, i) - w / 2, y: base, width: w, height: tokH, rx: Math.min(4, w / 3), stroke: last ? "none" : "var(--sub)", "stroke-width": 1, fill: last ? "var(--ink)" : "var(--off)"});
    svg.append(t); if (!last) { const k = key["0," + i]; T.toks.push([t, k]); say(t, () => facts(k, 0, i)); }
  }
  TREES[a] = T;
}
function paintTree(a) {
  const r = R[a], j = idx(a), T = TREES[a];
  if (!T) return;
  for (const [e, k] of [...T.nodes, ...T.toks]) e.setAttribute("fill", mix(r.node[j][k], "var(--on)", "var(--off)"));
  for (const [e, k] of T.links) {
    const n = r.rank[j][k];
    e.setAttribute("stroke", !n ? "var(--sub)" : (r.pure[j][k] ?? 0) > .5 ? "var(--on)" : "var(--mix)");
    e.setAttribute("stroke-width", n ? 1 + .4 * Math.min(n, 14) : 1); e.setAttribute("opacity", n ? 1 : .35);
  }
  for (const [e, l, node] of T.trunk) {
    const lit = (r.a[l - 1][j] ?? 0) >= .5;
    if (node) e.setAttribute("fill", lit ? "var(--on)" : "var(--off)");
    else { e.setAttribute("stroke", lit ? "var(--ink)" : "var(--sub)"); e.setAttribute("stroke-width", lit ? 3.5 : 1.2); }
  }
  $("lv-" + a).textContent = `${r.a.filter(v => (v[j] ?? 0) >= .5).length} of ${L} levels`;
  $("ls-" + a).textContent = `${pct(r.err[j])} loss left`;
}
const xs = {log: 1, min: 10 ** LX0, max: 10 ** LX1, ticks: pows(10 ** LX0, 10 ** LX1)};
const scrub = x => { S.lx = Math.max(LX0, Math.min(LX1, Math.log10(x))); stop(); frame(); };
function lossSpec() {
  return {h: 200, title: "Loss left to remove", m: {l: 46, t: 30}, x: xs, y: {min: 0, max: 1.05, ticks: [0, .5, 1], fmt: v => v * 100 + "%"}, cursor: 10 ** S.lx,
    series: MAIN.filter(have).map(a => ({name: NAME[a], color: col(a), pts: R[a].x.map((t, i) => [Math.max(t, 10 ** LX0), R[a].err[i] == null ? null : Math.min(R[a].err[i], 1.05)])})),
    yt: pct, xt: v => num(v) + " sentences", scrub};
}
function coefSpec() {
  const r = R[S.focus];
  return {h: 200, title: `How much of each level is learned: ${NAME[S.focus].toLowerCase()}`, m: {l: 46, t: 30}, xl: "training sentences", x: xs, y: {min: -.1, max: 1.15, ticks: [0, .5, 1], fmt: v => v * 100 + "%"}, cursor: 10 ** S.lx,
    series: r.a.map((v, l) => ({name: "level " + (l + 1), color: `var(--l${l + 1})`, pts: r.x.map((t, i) => [Math.max(t, 10 ** LX0), v[i] == null ? null : Math.max(-.1, Math.min(1.15, v[i]))])})),
    yt: v => Math.round(v * 100) + "%", xt: v => num(v) + " sentences", scrub};
}
let lossDraw, coefDraw;
function frame() {
  $("time").value = S.lx; $("o-x").textContent = num(10 ** S.lx);
  MAIN.filter(have).forEach(paintTree); lossDraw(); coefDraw();
}
function stop() { clearInterval(S.play); S.play = null; $("play").textContent = "Play"; }
$("play").onclick = () => {
  if (S.play) return stop();
  if (S.lx >= LX1 - .01) S.lx = LX0;
  $("play").textContent = "Pause";
  S.play = setInterval(() => { if (S.lx >= LX1) return stop(); S.lx = Math.min(LX1, S.lx + .025); frame(); }, 50);
};
$("time").min = LX0; $("time").max = LX1; $("time").step = .01;
$("time").oninput = e => { stop(); S.lx = +e.target.value; frame(); };
for (const a of MAIN.filter(have)) { const svg = $("t-" + a); charts.set(svg, () => { buildTree(a); paintTree(a); }); ro.observe(svg); }
lossDraw = chart("loss", lossSpec); coefDraw = chart("coef", coefSpec);
key("k-loss", MAIN.filter(have).map(a => [col(a), NAME[a]]));
seg("focus", [...MAIN, ...CTRL].filter(have).map(a => [a, NAME[a]]), () => S.focus, a => { S.focus = a; coefDraw(); });
frame();

/* ---------- verdict ---------- */
{
  const V = DATA.verdict, O = DATA.order, yes = v => v == null ? "not run" : v ? "yes" : "no";
  const why = {
    R: a => { const o = O[a]; return [4, 5].filter(L => o?.[L]).map(L => `${2 ** L} tokens: ${o[L].learned} of ${o[L].n} grammars learn all ${L} levels`).join("; "); },
    O: a => { const r = [3, 4, 5].map(L => [L, O[a]?.[L]?.ratio]).filter(v => v[1] != null); if (!r.length) return "no two levels learned"; const m = r.reduce((x, y) => y[1] < x[1] ? y : x); return `smallest gap ×${m[1].toFixed(2)}, at ${2 ** m[0]} tokens`; },
    F: a => V[a]?.F_runs ? `${V[a].F_runs.filter(Boolean).length} of ${V[a].F_runs.length} runs` : "",
    T: a => { const g = DATA.reuse[a]?.gain; if (!g) return ""; const k = Object.keys(g); return k.length ? k.map(l => `level ${l}: ×${(g[l].none ?? 0).toFixed(1)} faster than unrelated`).join("; ") : "no level above 2 learned"; },
  };
  const rows = [...MAIN, ...CTRL].filter(a => V[a]);
  const HEAD = ["Reaches every level", "Bottom up", "Builds the symbols inside", "Reuses low features"];
  $("verdict").innerHTML = `<thead><tr><th>Network</th><th>Reaches every level</th><th>Bottom up</th><th>Builds the symbols inside</th><th>Reuses low features</th><th>Hierarchical</th></tr></thead><tbody>` +
    rows.map(a => `<tr><td><b style="color:${col(a)}">●</b> ${NAME[a]}</td>` + ["R", "O", "F", "T"].map((k, i) => `<td data-h="${HEAD[i]}"><b>${yes(V[a][k])}</b><small>${why[k](a)}</small></td>`).join("") + `<td data-h="Hierarchical"><b>${V[a].hierarchical ? "yes" : "no"}</b></td></tr>`).join("") + "</tbody>";
}

/* ---------- acquisition, order, compute ---------- */
const lvCurves = (a, Lc) => { const c = DATA.curves[a]?.[Lc]; if (!c) return null; return {h: 210, title: NAME[a], m: {l: 46, t: 28}, x: {log: 1, min: 100, max: BUDGET[Lc], ticks: pows(100, BUDGET[Lc]).filter((_, i) => i % 2 === 0)},
  y: {min: -.1, max: 1.15, ticks: [0, .5, 1], fmt: v => v * 100 + "%"}, hlines: [{y: .5}],
  series: c.a.map((v, l) => ({name: "level " + (l + 1), color: `var(--l${l + 1})`, pts: c.x.map((t, i) => [Math.max(t, 100), v[i] == null ? null : Math.max(-.1, Math.min(1.15, v[i]))]), band: c.x.map((t, i) => [Math.max(t, 100), c.lo[l][i], c.hi[l][i]])})),
  yt: v => Math.round(v * 100) + "%", xt: v => num(v) + " sentences"}; };
const A = {L: 4};
const acqDraws = [...MAIN, ...CTRL].map(a => { const id = "a-" + a; return $(id) && chart(id, () => lvCurves(a, A.L) || {h: 60, x: {min: 0, max: 1, ticks: []}, y: {min: 0, max: 1, ticks: []}, series: []}); }).filter(Boolean);
key("k-acq", Array.from({length: 5}, (_, l) => [`var(--l${l + 1})`, `level ${l + 1}`]));
seg("acqL", [[4, "16 tokens"], [5, "32 tokens"]], () => A.L, v => { A.L = v; acqDraws.forEach(d => d()); });

const OR = {L: 4};
chart("order", () => {
  const Lc = OR.L, top = BUDGET[Lc] * 3, series = [], marks = [];
  for (const a of [...MAIN, ...CTRL]) {
    const o = DATA.order[a]?.[Lc]; if (!o) continue;
    series.push({name: NAME[a], color: col(a), dash: CTRL.includes(a) ? "5 4" : "none", dots: 1, pts: o.T.map((t, l) => [l + 1, t])});
    o.T.forEach((t, l) => { if (t == null) marks.push({x: l + 1 + (MAIN.indexOf(a) - 1.5) * .05, y: top, r: 5, fill: "var(--bg)", stroke: col(a)}); });
  }
  return {h: 330, right: 20, xl: "level", x: {min: .8, max: Lc + .2, ticks: Array.from({length: Lc}, (_, l) => l + 1), fmt: v => String(v)},
    y: {log: 1, min: 100, max: top * 1.8, ticks: pows(100, BUDGET[Lc]).filter((_, i) => i % 2 === 0), fmt: p10}, hlines: [{y: BUDGET[Lc], text: "budget"}, {y: top, text: "never", left: 1}],
    series, marks, yt: v => num(v) + " sentences", xt: v => "level " + Math.round(v)};
});
key("k-order", [...MAIN, ...CTRL].filter(a => DATA.order[a]).map(a => [col(a), NAME[a]]));
const orderDraw = charts.get($("order"));
seg("orderL", [[3, "8 tokens"], [4, "16 tokens"], [5, "32 tokens"]], () => OR.L, v => { OR.L = v; orderDraw(); });

const CO = {L: 4};
chart("compute", () => {
  const Lc = CO.L, series = [];
  for (const a of ["dln", "shallow", ...CTRL, "deep", "residual"]) {
    const c = DATA.compute[a]?.[Lc]; if (!c) continue;
    series.push({name: NAME[a], color: col(a), dash: CTRL.includes(a) ? "5 4" : "none", pts: c.x.map((x, i) => [x, c.err[i] > 5 ? null : c.err[i]]), band: c.x.map((x, i) => [x, c.lo[i], c.hi[i] > 5 ? null : c.hi[i]])});
  }
  const lo = Math.min(...series.map(s => s.pts[0][0])), hi = Math.max(...series.map(s => s.pts[s.pts.length - 1][0]));
  return {h: 330, right: 20, xl: "training compute (floating-point operations)", x: {log: 1, min: lo, max: hi, ticks: pows(lo, hi).filter((_, i) => i % 2 === 0), fmt: p10},
    y: {log: 1, min: 2e-3, max: 1.3, ticks: [.01, .1, 1], fmt: v => v * 100 + "%"}, hlines: [{y: DATA.ceiling[Lc]?.err, text: "best linear predictor"}], series,
    yt: pct, xt: v => p10(v) + " FLOPs"};
});
key("k-compute", ["residual", "deep", "shallow", "dln", ...CTRL].filter(a => DATA.compute[a]).map(a => [col(a), NAME[a]]));
const computeDraw = charts.get($("compute"));
seg("computeL", [[3, "8 tokens"], [4, "16 tokens"], [5, "32 tokens"]], () => CO.L, v => { CO.L = v; computeDraw(); });

chart("cost", () => {
  const series = [], marks = [];
  for (const a of ["residual", "deep", "shallow", ...CTRL]) {
    const pts = [];
    for (const Lc of [3, 4, 5, 6]) {
      const c = DATA.compute[a]?.[Lc]; if (!c) continue;
      const T = c.T[c.T.length - 1];
      if (T != null) pts.push([2 ** Lc, T]); else marks.push({x: 2 ** Lc, y: c.budget * 1.5, r: 5, fill: "var(--bg)", stroke: col(a)});
    }
    if (pts.length) series.push({name: NAME[a], color: col(a), dash: CTRL.includes(a) ? "5 4" : "none", dots: 1, pts});
  }
  return {h: 330, right: 20, xl: "number of tokens", x: {log: 1, min: 7, max: 72, ticks: [8, 16, 32, 64], fmt: String},
    y: {log: 1, min: 1e9, max: 3e15, ticks: [1e9, 1e11, 1e13, 1e15], fmt: p10}, series, marks, yt: v => p10(v) + " FLOPs", xt: v => v + " tokens"};
});
key("k-cost", ["residual", "deep", "shallow", ...CTRL].filter(a => DATA.compute[a]).map(a => [col(a), NAME[a]]));

/* ---------- inside ---------- */
for (const a of [...MAIN, ...CTRL]) {
  const r = DATA.layers[a];
  if (!r || !$("p-" + a)) continue;
  chart("p-" + a, () => ({h: 210, title: NAME[a], m: {l: 46, t: 28}, x: {log: 1, min: 100, max: 1e8, ticks: [100, 1e4, 1e6, 1e8], fmt: p10},
    y: {min: -.05, max: 1.05, ticks: [0, .5, 1], fmt: v => v * 100 + "%"}, hlines: [{y: .5}],
    vlines: r.T.slice(1).map((t, h) => t && {x: t, color: `var(--l${h + 2})`}).filter(Boolean),
    series: r.p.map((v, h) => ({name: `block of height ${h + 1}`, color: `var(--l${h + 2})`, pts: r.x.map((t, i) => [Math.max(t, 100), v[i] < 0 ? null : v[i]])})),
    yt: v => Math.round(v * 100) + "%", xt: v => num(v) + " sentences"}));
}
key("k-pur", [1, 2, 3].map(h => [`var(--l${h + 1})`, `block of height ${h}`]));
$("moved").innerHTML = [...MAIN, ...CTRL].filter(a => DATA.layers[a]).map(a => { const m = DATA.layers[a].moved.map(v => v[v.length - 1]);
  return `<div class="mv"><span>${NAME[a]}</span><div>${m.map((v, k) => `<i title="layer ${k + 1}: ${(v ?? 0).toFixed(2)}" style="width:${Math.max(1, 100 * (v ?? 0))}%;background:${col(a)}"></i>`).join("")}</div><b>${m.length > 1 ? (Math.min(...m)).toFixed(2) + "–" + (Math.max(...m)).toFixed(2) : (m[0] ?? 0).toFixed(2)}</b></div>`; }).join("");

/* ---------- reuse ---------- */
const COND = {scratch: ["var(--ink)", "from scratch"], none: ["var(--sub)", "after a grammar sharing no rule"], high: ["var(--l2)", "after one sharing only the upper rules"], low: ["var(--on)", "after one sharing only the lower rules"]};
for (const a of [...MAIN, ...CTRL]) {
  const r = DATA.reuse[a];
  if (!r || !$("r-" + a)) continue;
  chart("r-" + a, () => ({h: 230, title: NAME[a], m: {l: 46, t: 28}, x: {min: .6, max: 4.4, ticks: [1, 2, 3, 4], fmt: v => "level " + v},
    y: {log: 1, min: 100, max: 4e8, ticks: [100, 1e4, 1e6, 1e8], fmt: p10}, hlines: [{y: 2e8, text: "never"}],
    series: Object.keys(COND).map((c, k) => ({name: COND[c][1], color: COND[c][0], dots: 1, dash: c === "scratch" ? "2 3" : "none", pts: r.T[c].map((t, l) => [l + 1 + (k - 1.5) * .07, t])})),
    marks: Object.keys(COND).flatMap((c, k) => r.T[c].map((t, l) => t == null && {x: l + 1 + (k - 1.5) * .07, y: 2e8, r: 5, fill: "var(--bg)", stroke: COND[c][0]}).filter(Boolean)),
    yt: v => v >= 2e8 ? "never" : num(v) + " sentences", xt: v => "level " + Math.round(v)}));
}
key("k-reuse", Object.values(COND).map(([c, t]) => [c, t]));

/* ---------- the networks ---------- */
{
  const O = DATA.order, sz = a => { const o = O[a]?.[4]; return o ? ` Best setting at 16 tokens: ${a === "residual" || a === "shuffled" ? "bond" : "width"} ${o.D}, ${num(o.params)} parameters, ${num(o.flops)} operations per sentence in training.` : ""; };
  $("kinds").innerHTML = [["residual", "<b>h</b> = (<b>x</b> + <b>y</b>)/√2 + A(<b>x</b>, <b>y</b>)", "A tree tensor network on the grammar's binary tree, with the sum of the two children passed on unchanged. Multilinear in the tokens and in each tensor."],
    ["deep", "<b>h</b><sub>k</sub> = SwiGLU(norm <b>h</b><sub>k−1</sub>)", "Fully connected, with as many layers as the grammar has levels. SwiGLU is swish(W<b>z</b> + b) ⊙ (V<b>z</b> + c), the block of current language models."],
    ["shallow", "<b>h</b> = SwiGLU(<b>x</b>)", "One wide hidden layer reading all tokens at once, the usual toy model of feature learning in a two-layer network."],
    ["dln", "<b>h</b><sub>k</sub> = W<sub>k</sub> <b>h</b><sub>k−1</sub>", "As deep as the tree, but linear in the tokens however it is trained, so it can never beat the best linear predictor."]]
    .map(([a, e, t]) => `<div style="--c:${col(a)}"><h3>${NAME[a]}</h3><p class="eq">${e}</p><p>${t}${sz(a)}</p></div>`).join("");
}

/* ---------- composition ---------- */
if (DATA.compose) {
  const K = DATA.compose, SW = DATA.swap, KN = ["residual", "deep", "shallow", "dln", "tree"].filter(a => K[a]);
  const GRP = {h1b2: "halves of block 2", h1b3: "quarters of block 3", h2b3: "halves of block 3"};
  const NEED = {h1b2: 3, h1b3: 4, h2b3: 4};
  const f2 = v => v == null ? "–" : (+v).toFixed(2);
  $("sw-z").textContent = SW.z; $("sw-zp").textContent = SW.zp; document.querySelectorAll(".sw-zp").forEach(e => e.textContent = SW.zp);

  // the pair: three sentences, the sub-block marked
  const drawSwap = () => {
    const svg = $("swapfig"), W = Math.max(svg.clientWidth, 280), n = 16, cw = Math.min(30, (W - 2) / n), ch = cw * 1.05, rowH = ch + 40, top = 22;
    const rows = [["the sentence", SW.x, SW.z], ["an unrelated sentence, symbol " + SW.zp + " at 11–12", SW.xs, SW.zp], ["the counterfactual: only 11–12 rewritten", SW.xcf, SW.zp]];
    const H = top + rows.length * rowH + 4;
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`); svg.style.height = H + "px"; svg.replaceChildren();
    rows.forEach(([label, w, z], r) => {
      const y0 = top + r * rowH + 18;
      svg.append(el("text", {x: 0, y: y0 - 5, "font-size": 13.5, class: "s"}, label));
      for (let i = 0; i < n; i++) {
        const inU = i >= SW.u[0] && i <= SW.u[1], inB = i >= SW.block[0] && i <= SW.block[1], last = i === n - 1;
        const changed = r > 0 && !last && w[i] !== SW.x[i];
        svg.append(el("rect", {x: i * cw + 1, y: y0, width: cw - 3, height: ch, rx: 4, fill: inU ? "var(--hero)" : last ? "var(--bg)" : "var(--card)",
          stroke: inU ? "var(--ask)" : last ? "var(--sub)" : "var(--line)", "stroke-width": inU ? 2.4 : 1, "stroke-dasharray": last ? "3 3" : "none"}));
        svg.append(el("text", {x: i * cw + cw / 2 - .5, y: y0 + ch / 2 + 5, "text-anchor": "middle", "font-size": Math.min(15, cw * .55), "font-family": "ui-monospace,monospace",
          "font-weight": changed || inU ? 700 : 400, fill: changed ? "var(--ink)" : inU ? "var(--ink)" : "var(--sub)"}, last ? "?" : w[i]));
        if (inB && r === 0 && i === SW.block[0]) svg.append(el("path", {d: `M${i * cw + 1} ${y0 - 4}v-5H${(SW.block[1] + 1) * cw - 2}v5`, fill: "none", stroke: "var(--sub)", "stroke-width": 1.2}));
      }
      svg.append(el("text", {x: (SW.u[0] + 1) * cw - 1, y: y0 + ch + 16, "text-anchor": "middle", "font-size": 12.5, "font-weight": 700}, "symbol " + z));
    });
    svg.append(el("text", {x: (SW.block[0] + SW.block[1] + 1) * cw / 2, y: top + 3, "text-anchor": "middle", "font-size": 12.5, class: "s"}, "block 2"));
  };
  charts.set($("swapfig"), drawSwap); ro.observe($("swapfig")); drawSwap();

  // table: per network, best layer of each group and the verdict
  {
    const runs = a => K[a].runs, rows = [];
    const cell = (a, g) => { const b = K[a].layers[g]?.best; if (!b) return `<td data-h="${GRP[g]}"><div>not tested</div></td>`; const ok = b.passed >= .999;
      return `<td data-h="${GRP[g]}"><div><b>${ok ? "✓" : "✗"}</b> F ${f2(b.F)}, Π ${f2(b.Pi)} <span class="s">layer ${b.layer}; ${Math.round(100 * b.passed)}% pass</span></div></td>`; };
    const yes = (v, t) => `<div><b>${v ? "✓" : "✗"}</b> ${t}</div>`;
    for (const a of KN) {
      const k = K[a];
      rows.push(`<tr><th scope="row" style="color:${col(a)}">${NAME[a]}</th><td data-h="learns level 3">${yes(k.reach3 >= 5, `${k.reach3} of ${runs(a)} runs`)}</td>${Object.keys(GRP).map(g => cell(a, g)).join("")}<td data-h="test 1">${yes(k.k1, `${k.k1_runs} of ${runs(a)} runs`)}</td><td data-h="test 2">${yes(k.k2_met, Object.entries(k.k2).map(([l, v]) => v.frozen_vs_full == null ? `level ${l} never learned frozen` : `level ${l}: ${f2(v.frozen_vs_full)} × the free time, ${(+v.scratch_vs_frozen).toFixed(2)} × sooner than scratch`).join("; ") || "no level above 2 learned")}</td><td data-h="composes"><div><b>${k.composes ? "yes" : "no"}</b></div></td></tr>`);
    }
    $("k1tab").innerHTML = `<thead><tr><th>network</th><th>learns level 3</th>${Object.values(GRP).map(g => `<th>swap: ${g}</th>`).join("")}<th>test 1</th><th>test 2</th><th>composes</th></tr></thead><tbody>${rows.join("")}</tbody>`;
  }

  // layer by layer, and over training
  const KS = {a: "residual", g: "h1b3"};
  const LCOL = {F: a => col(a), Pi: a => col(a), probe: () => "var(--sub)", Fr: () => "var(--line)"};
  chart("k1layers", () => {
    const v = K[KS.a].layers[KS.g], n = v.F.length;
    if (!v.pairs) return {h: 260, x: {min: .7, max: n + .3, ticks: []}, y: {min: 0, max: 1, ticks: [0, .5, 1]}, hlines: [{y: .5, text: "not tested: the level that needs these sub-blocks is never learned", left: 1}], series: []};
    const S_ = [["F", "fidelity F", "none", 2.6], ["Pi", "purity Π", "6 4", 2], ["probe", "probe accuracy", "2 3", 2], ["Fr", "F of a random 7-d subspace", "none", 1.6]];
    return {h: 260, right: 16, xl: "hidden layer", x: {min: .7, max: n + .3, ticks: Array.from({length: n}, (_, k) => k + 1), fmt: v => String(v)},
      y: {min: -.05, max: 1.02, ticks: [0, .2, .4, .6, .8, 1], fmt: v => v.toFixed(1)}, hlines: [{y: .8, text: "0.8"}],
      series: S_.map(([q, name, dash, w]) => ({name, color: LCOL[q](KS.a), dash, w, dots: q !== "Fr", pts: v[q].map((y, k) => [k + 1, y == null ? null : Math.max(y, -.05)])})),
      yt: v => (+v).toFixed(2), xt: v => "layer " + Math.round(v)};
  });
  chart("k1time", () => {
    const o = K[KS.a].over[KS.g], x0 = o.x.find(v => v > 0) / 4;
    if (!o.runs) return {h: 260, x: {log: 1, min: 1e3, max: 1e8, ticks: []}, y: {min: 0, max: 1, ticks: [0, .5, 1]}, hlines: [{y: .5, text: "not tested", left: 1}], series: []};
    const X = o.x.map(v => v || x0);
    return {h: 260, right: 16, xl: "training sentences", x: {log: 1, min: x0, max: X[X.length - 1] * 1.5, ticks: [x0, ...pows(x0 * 3, X[X.length - 1])], fmt: v => v === x0 ? "0" : p10(v)},
      y: {min: -.05, max: 1.02, ticks: [0, .2, .4, .6, .8, 1], fmt: v => v.toFixed(1)}, hlines: [{y: .8, text: "0.8"}],
      series: [{name: "fidelity F", color: col(KS.a), dots: 1, w: 2.6, pts: X.map((v, i) => [v, o.F[i] == null ? null : Math.max(o.F[i], -.05)])},
        {name: "purity Π", color: col(KS.a), dash: "6 4", pts: X.map((v, i) => [v, o.Pi[i]])},
        {name: `level ${NEED[KS.g]} learned (a)`, color: `var(--l${NEED[KS.g]})`, w: 1.8, dash: "2 3", pts: X.map((v, i) => [v, o.a[i]])}],
      yt: v => (+v).toFixed(2), xt: v => v === x0 ? "untrained" : num(v) + " sentences"};
  });
  const lDraw = charts.get($("k1layers")), tDraw = charts.get($("k1time"));
  const keys = () => {
    key("k-k1layers", [[col(KS.a), "fidelity F"], [col(KS.a), "purity Π (dashed)"], ["var(--sub)", "probe accuracy (dotted)"], ["var(--line)", "F, random subspace"]]);
    key("k-k1time", [[col(KS.a), "fidelity F"], [col(KS.a), "purity Π (dashed)"], [`var(--l${NEED[KS.g]})`, `level ${NEED[KS.g]} acquisition (dotted)`]]);
  };
  const redraw = () => { lDraw(); tDraw(); keys(); };
  seg("k1net", KN.map(a => [a, NAME[a]]), () => KS.a, v => { KS.a = v; redraw(); });
  seg("k1grp", Object.entries(GRP).map(([g, t]) => [g, t]), () => KS.g, v => { KS.g = v; redraw(); });
  keys();

  // test 2
  const KC = {full: ["var(--sub)", "every weight free", "none"], frozen1: ["var(--l2)", "1 stage frozen", "none"], frozen2: ["var(--l4)", "2 stages frozen", "none"], frozen3: ["var(--l6)", "3 stages frozen", "none"], scratch: ["var(--ink)", "from scratch", "2 3"]};
  for (const a of ["residual", "deep", "shallow", "tree"]) {
    const k = K[a]; if (!k || !$("k2-" + a)) continue;
    const cs = Object.keys(KC).filter(c => k.k2_T[c]), top = 6e7;
    chart("k2-" + a, () => ({h: 230, title: NAME[a], m: {l: 46, t: 28}, x: {min: .6, max: 4.4, ticks: [1, 2, 3, 4], fmt: v => "level " + v},
      y: {log: 1, min: 100, max: top * 2, ticks: [100, 1e4, 1e6], fmt: p10}, hlines: [{y: top, text: "never, in 2.5·10⁷", left: 1}],
      series: cs.map((c, j) => ({name: KC[c][1], color: KC[c][0], dots: 1, dash: KC[c][2], pts: k.k2_T[c].map((t, l) => [l + 1 + (j - (cs.length - 1) / 2) * .07, t])})),
      marks: cs.flatMap((c, j) => k.k2_T[c].map((t, l) => t == null && {x: l + 1 + (j - (cs.length - 1) / 2) * .07, y: top, r: 5, fill: "var(--bg)", stroke: KC[c][0]}).filter(Boolean)),
      yt: v => v >= top ? "never" : num(v) + " sentences", xt: v => "level " + Math.round(v), none: "never"}));
  }
  key("k-k2", Object.values(KC).map(([c, t]) => [c, t]));
}
}

document.querySelectorAll("[data-t]").forEach(e => { e.textContent = DATA.text[e.dataset.t]; });
