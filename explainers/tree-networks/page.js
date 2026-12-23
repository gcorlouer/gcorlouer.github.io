{
const $ = id => document.getElementById(id), NS = "http://www.w3.org/2000/svg";
const NAME = {residual: "Residual", constant: "Constant channel", bias: "Bias", vacuum: "Trained constant", generic: "Plain", lcn: "Local ReLU net", shallow: "Shallow ReLU net"};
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
    svg.append(el("line", {x1: m.l, x2: W - m.r, y1: Y(h.y), y2: Y(h.y), stroke: "var(--sub)", "stroke-dasharray": "6 4", "stroke-width": 1.2}));
    if (h.text) svg.append(el("text", {x: W - m.r, y: Y(h.y) - 5, "text-anchor": "end", "font-size": 13, class: "s"}, h.text));
  }
  for (const s of c.series) {
    const pts = s.pts.filter(p => p[1] != null && isFinite(p[1]));
    if (s.band) { const q = s.band.filter(p => p[1] != null && p[2] != null); if (q.length) svg.append(el("path", {d: "M" + q.map(p => X(p[0]) + " " + Y(p[1])).join("L") + "L" + q.slice().reverse().map(p => X(p[0]) + " " + Y(p[2])).join("L") + "Z", fill: s.color, opacity: .15})); }
    if (pts.length) svg.append(el("path", {d: "M" + pts.map(p => X(p[0]).toFixed(1) + " " + Y(p[1]).toFixed(1)).join("L"), fill: "none", stroke: s.color, "stroke-width": s.w || 2.2, "stroke-linejoin": "round", "stroke-linecap": "round", "stroke-dasharray": s.dash || "none"}));
    if (s.dots) for (const p of pts) svg.append(el("circle", {cx: X(p[0]), cy: Y(p[1]), r: 5, fill: s.color, stroke: "var(--bg)", "stroke-width": 2}));
    if (s.label && pts.length) { const p = pts[s.at === 0 ? 0 : pts.length - 1]; svg.append(el("text", {x: X(p[0]) + (s.dx ?? 10), y: Y(p[1]) + (s.dy ?? 4), "font-size": 13.5, "text-anchor": s.anchor || "start"}, s.label)); }
  }
  for (const k of c.marks || []) {
    svg.append(el("circle", {cx: X(k.x), cy: Y(k.y), r: k.r || 6, fill: k.fill || "var(--ink)", stroke: "var(--hero)", "stroke-width": 2}));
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

/* ---------- the replay ---------- */
const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
for (const k in DATA.runs) { const r = DATA.runs[k]; r.n = r.t.length; for (const q of ["rank", "pur", "node"]) r[q] = bytes(r[q]); r.bonds = r.rank.length / r.n; }
const S = {arch: "residual", L: 4, i: 0, play: null};
const run = () => DATA.runs[`${S.arch}-${S.L}`];
const lt = t => Math.max(t, .7);
const mix = (f, a, b) => `color-mix(in oklab, ${a} ${Math.round(f * 100)}%, ${b})`;
let TREE = null;
function buildTree() {
  const svg = $("tree"), L = S.L, d = 2 ** L, W = Math.max(svg.clientWidth, 280), wide = W > 520;
  const gap = W / d, rowH = wide ? Math.min(52, 236 / L) : Math.min(46, 220 / L), mid = rowH * L + 26, base = mid + 34, H = base + rowH * L + 40;
  svg.setAttribute("viewBox", `0 0 ${W} ${H}`); svg.style.height = H + "px"; svg.replaceChildren();
  const x = (h, i) => ((i + .5) * 2 ** h) * gap, yu = h => mid - h * rowH, yd = h => base + h * rowH;
  const off = []; for (let h = 0, s = 0; h < L; h++) { off.push(s); s += 2 ** (L - h) - 1; }
  const T = {data: [], links: [], bonds: [], ranks: [], trunk: [], tokens: []};
  svg.append(el("text", {x: 0, y: 14, "font-size": 15, "font-weight": 700}, "The data"), el("text", {x: 0, y: H - 4, "font-size": 15, "font-weight": 700}, "The network"));
  const say = (e, f) => { e.addEventListener("pointermove", ev => showTip(ev, f())); e.addEventListener("pointerleave", hideTip); };
  const span = (h, i) => h ? `tokens ${i * 2 ** h + 1}–${(i + 1) * 2 ** h}` : `token ${i + 1}`;
  const facts = (k, h, i) => { const r = run(), j = S.i * r.bonds + k; return [`Bond over ${span(h, i)}`, `rank ${r.rank[j]}`, `${Math.round(r.pur[j] / 2.55)}% of its signal depends on the symbol only`, `symbol learned: ${Math.round(r.node[j] / 2.55)}%`]; };
  for (let h = 0; h < L; h++) for (let i = 0; i < 2 ** (L - h); i++) {               // links to the parent, both trees
    const last = i === 2 ** (L - h) - 1, k = off[h] + i, par = i >> 1;
    const a = el("line", {x1: x(h, i), y1: yu(h), x2: x(h + 1, par), y2: yu(h + 1), stroke: "var(--sub)", "stroke-width": 1.4, opacity: .45});
    svg.append(a);
    const b = el("line", {x1: x(h, i), y1: yd(h), x2: x(h + 1, par), y2: yd(h + 1), stroke: "var(--sub)", "stroke-width": 1.4, "stroke-linecap": "round"});
    svg.append(b);
    if (last) T.trunk.push([b, h]); else { T.bonds.push([b, k]); T.links.push([a, k]); const hitl = el("line", {x1: x(h, i), y1: yd(h), x2: x(h + 1, par), y2: yd(h + 1), stroke: "transparent", "stroke-width": 16}); say(hitl, () => facts(k, h, i)); svg.append(hitl); }
  }
  for (let h = 1; h <= L; h++) for (let i = 0; i < 2 ** (L - h); i++) {
    const last = i === 2 ** (L - h) - 1, k = off[h] + i, r = Math.min(wide ? 12 : 9, gap * 2 ** h * .36);
    const c = el("circle", {cx: x(h, i), cy: yu(h), r, stroke: "var(--sub)", "stroke-width": 1.2, fill: "var(--off)"});
    svg.append(c); if (last) T.trunk.push([c, h, 1]); else { T.data.push([c, k]); say(c, () => [`Symbol over ${span(h, i)}`, `learned: ${Math.round(run().node[S.i * run().bonds + k] / 2.55)}%`]); }
    const q = el("circle", {cx: x(h, i), cy: yd(h), r, stroke: "var(--sub)", "stroke-width": 1.2, fill: "var(--hero)"});
    svg.append(q); if (!last) say(q, () => facts(k, h, i));
    if (!last && r > 8) { const t = el("text", {x: x(h, i), y: yd(h) + 4.5, "text-anchor": "middle", "font-size": wide ? 13 : 11, "font-weight": 600, "pointer-events": "none"}); svg.append(t); T.ranks.push([t, k]); }
  }
  const w = Math.min(gap - 2.5, 26);
  for (let i = 0; i < d; i++) {
    const t = el("rect", {x: x(0, i) - w / 2, y: mid, width: w, height: base - mid, rx: Math.min(5, w / 3), fill: i === d - 1 ? "var(--ask)" : "var(--off)", stroke: i === d - 1 ? "none" : "var(--sub)", "stroke-width": 1.2});
    svg.append(t); if (i < d - 1) { T.tokens.push([t, i]); say(t, () => [`Token ${i + 1}`, `used correctly: ${Math.round(run().node[S.i * run().bonds + i] / 2.55)}%`]); }
  }
  svg.append(el("text", {x: x(0, d - 1), y: (mid + base) / 2 + 6, "text-anchor": "middle", "font-size": Math.min(18, w + 4), "font-weight": 800, style: "fill:#17132b"}, "?"));
  TREE = T;
}
function paintTree() {
  const r = run(), o = S.i * r.bonds, T = TREE;
  const on = k => mix(r.node[o + k] / 255, "var(--on)", "var(--off)");
  for (const [e, k] of T.data) e.setAttribute("fill", on(k));
  for (const [e, k] of T.tokens) e.setAttribute("fill", on(k));
  for (const [e, k] of T.links) { const f = r.node[o + k] / 255; e.setAttribute("stroke", f > .5 ? "var(--on)" : "var(--sub)"); e.setAttribute("opacity", f > .5 ? 1 : .45); e.setAttribute("stroke-width", f > .5 ? 2.4 : 1.4); }
  for (const [e, k] of T.bonds) { const n = r.rank[o + k]; e.setAttribute("stroke", !n ? "var(--sub)" : r.pur[o + k] > 127 ? "var(--on)" : "var(--mix)"); e.setAttribute("stroke-width", n ? 1 + .8 * Math.min(n, 12) : 1); e.setAttribute("opacity", n ? 1 : .45); }
  for (const [t, k] of T.ranks) t.textContent = r.rank[o + k];
  for (const [e, h, isNode] of T.trunk) { const l = isNode ? h : h + 1, lit = r.a[l - 1][S.i] >= .5; if (isNode) e.setAttribute("fill", lit ? "var(--on)" : "var(--off)"); else { e.setAttribute("stroke", lit ? "var(--ask)" : "var(--sub)"); e.setAttribute("stroke-width", lit ? 5 : 1.4); } }
}
const pows = (lo, hi) => { const o = []; for (let e = Math.ceil(Math.log10(lo)); 10 ** e <= hi; e++) o.push(10 ** e); return o; };
function curveSpec() {
  const r = run(), tmax = r.t[r.n - 1];
  return {h: 190, title: "Loss left to remove", m: {l: 46, t: 40}, x: {log: 1, min: .7, max: tmax, ticks: pows(1, tmax)}, y: {min: 0, max: 1.05, ticks: [0, .5, 1], fmt: v => v * 100 + "%"}, cursor: lt(r.t[S.i]),
    series: [{name: "loss left", color: "var(--ink)", w: 2.6, pts: r.t.map((t, i) => [lt(t), r.err[i]])}], yt: v => (v * 100).toPrecision(2) + "%", xt: v => "step " + num(v < 1 ? 0 : v),
    marks: r.T.map((T, l) => T && {x: T, y: r.err[r.t.findIndex(t => t >= T)], text: "level " + (l + 1), fill: `var(--l${l + 1})`}).filter(Boolean).map((k, i, a) => {                    // levels learned together share one label
      if (i && k.x / a[i - 1].x < 1.65) return {...k, text: ""};
      let j = i; while (j + 1 < a.length && a[j + 1].x / a[j].x < 1.65) j++;
      return j > i ? {...k, text: `levels ${k.text.slice(6)} to ${a[j].text.slice(6)}`} : k;
    }), scrub};
}
function coefSpec() {
  const r = run(), tmax = r.t[r.n - 1];
  return {h: 180, title: "How much of each level is learned", m: {l: 46, t: 30}, xl: "gradient step", x: {log: 1, min: .7, max: tmax, ticks: pows(1, tmax)}, y: {min: -.1, max: 1.15, ticks: [0, .5, 1], fmt: v => v * 100 + "%"}, cursor: lt(r.t[S.i]),
    series: r.a.map((a, l) => ({name: "level " + (l + 1), color: `var(--l${l + 1})`, pts: r.t.map((t, i) => [lt(t), a[i] == null ? null : Math.max(-.1, Math.min(1.15, a[i]))])})), yt: v => Math.round(v * 100) + "%", xt: v => "step " + num(v < 1 ? 0 : v), scrub};
}
function scrub(x) { const r = run(); S.i = r.t.reduce((b, t, i) => Math.abs(Math.log(lt(t) / x)) < Math.abs(Math.log(lt(r.t[b]) / x)) ? i : b, 0); stop(); frame(); }
let curve, coef;
function frame() {
  const r = run(), n = r.a.filter(a => a[S.i] >= .5).length;
  $("time").max = r.n - 1; $("time").value = S.i;
  $("o-step").textContent = r.t[S.i].toLocaleString("en-US"); $("o-loss").textContent = (100 * Math.min(r.err[S.i], 9.99)).toFixed(r.err[S.i] < .0995 ? 1 : 0) + "%"; $("o-lev").textContent = `${n} of ${S.L}`;
  paintTree(); curve(); coef();
}
function stop() { clearInterval(S.play); S.play = null; $("play").textContent = "Play"; }
$("play").onclick = () => {
  if (S.play) return stop();
  if (S.i >= run().n - 1) S.i = 0;
  $("play").textContent = "Pause";
  S.play = setInterval(() => { if (S.i >= run().n - 1) return stop(); S.i++; frame(); }, 75);
};
$("time").oninput = e => { stop(); S.i = +e.target.value; frame(); };
function pick() { stop(); const r = run(); S.i = Math.round(.62 * (r.n - 1)); const T = r.T[S.L - 2]; if (T) S.i = r.t.findIndex(t => t >= 1.25 * T); buildTree(); frame(); }
curve = chart("curve", curveSpec); coef = chart("coef", coefSpec);
charts.set($("tree"), () => { buildTree(); paintTree(); }); ro.observe($("tree"));
const ARCHS = ["residual", "constant", "bias", "vacuum", "generic"].filter(a => DATA.runs[a + "-4"]);
seg("archs", ARCHS.map(a => [a, NAME[a]]), () => S.arch, a => { S.arch = a; pick(); });
seg("depths", [3, 4, 5].map(L => [L, `${2 ** L} tokens`]), () => S.L, L => { S.L = L; pick(); });
pick();

/* ---------- the grammar ---------- */
const R = DATA.rules, V = 8, M = 4, RL = 4, ALPHA = "ABCDEFGH", G = {};
const rnd = n => Math.floor(Math.random() * n);
const newSentence = () => { G.sym = [[rnd(V)]]; G.rule = []; for (let h = RL; h > 0; h--) { const top = G.sym[0], ru = top.map(() => rnd(M)); G.rule.unshift(ru); G.sym.unshift(top.flatMap((s, i) => R[h - 1][s][ru[i]])); } G.changed = null; };
function expandBelow(h, i) { for (let k = h; k > 0; k--) { const w = 2 ** (h - k); for (let j = i * w; j < (i + 1) * w; j++) { const s = G.sym[k][j]; if (k < h) G.rule[k - 1][j] = rnd(M); [G.sym[k - 1][2 * j], G.sym[k - 1][2 * j + 1]] = R[k - 1][s][G.rule[k - 1][j]]; } } }
function swap() { const h = 1 + rnd(RL - 1), i = rnd(2 ** (RL - h) - 1); G.rule[h - 1][i] = (G.rule[h - 1][i] + 1 + rnd(M - 1)) % M; expandBelow(h, i); G.changed = [h, i]; }
function posterior(read) {                                                  // exact belief propagation, last 2^read - 1 tokens read
  const up = [G.sym[0].map((s, i) => Array.from({length: V}, (_, z) => i < 15 && i >= 16 - 2 ** read ? +(z === s) : 1))];
  for (let h = 1; h <= RL; h++) up.push(Array.from({length: 2 ** (RL - h)}, (_, i) => Array.from({length: V}, (_, s) => R[h - 1][s].reduce((a, [l, r]) => a + up[h - 1][2 * i][l] * up[h - 1][2 * i + 1][r] / M, 0))));
  let p = Array(V).fill(1 / V);
  for (let h = RL; h > 0; h--) { const q = Array(V).fill(0), left = up[h - 1][2 ** (RL - h + 1) - 2]; for (let s = 0; s < V; s++) for (const [l, r] of R[h - 1][s]) q[r] += p[s] * left[l] / M; p = q; }
  const z = p.reduce((a, b) => a + b, 0); return p.map(x => x / z);
}
function drawRhm() {
  const svg = $("rhm"), W = Math.max(svg.clientWidth, 280), row = 46, H = row * RL + 44, read = +$("reads").value, gap = W / 16;
  svg.setAttribute("viewBox", `0 0 ${W} ${H}`); svg.style.height = H + "px"; svg.replaceChildren();
  const x = (h, i) => (i + .5) * 2 ** h * gap, y = h => 20 + (RL - h) * row;
  const inSwap = (h, i) => G.changed && h < G.changed[0] && i >> (G.changed[0] - h) === G.changed[1];
  const seen = (h, i) => (i + 1) * 2 ** h > 16 - 2 ** read;
  for (let h = 0; h < RL; h++) G.sym[h].forEach((_, i) => svg.append(el("line", {x1: x(h, i), y1: y(h), x2: x(h + 1, i >> 1), y2: y(h + 1), stroke: inSwap(h, i) ? "var(--mix)" : "var(--sub)", "stroke-width": inSwap(h, i) ? 2.5 : 1.3, opacity: seen(h, i) ? .9 : .25})));
  for (let h = RL; h >= 0; h--) G.sym[h].forEach((s, i) => {
    const q = h === 0 && i === 15, r = Math.min(13, gap * .46), g = el("g", {opacity: seen(h, i) || q ? 1 : .3});
    g.append(h ? el("circle", {cx: x(h, i), cy: y(h), r, fill: "var(--bg)", stroke: inSwap(h, i) ? "var(--mix)" : "var(--sub)", "stroke-width": 1.4}) : el("rect", {x: x(h, i) - r, y: y(h) - r, width: 2 * r, height: 2 * r, rx: 4, fill: q ? "var(--ask)" : inSwap(h, i) ? "var(--mix)" : "var(--hero)"}));
    g.append(el("text", {x: x(h, i), y: y(h) + 4.8, "text-anchor": "middle", "font-size": Math.min(14, gap * .62), "font-weight": 700, style: q || inSwap(0, i) && !h ? "fill:#17132b" : ""}, q ? "?" : ALPHA[s])); svg.append(g);
  });
  const p = posterior(read), ps = $("post"), PH = 150, bw = Math.min(24, W / 8 - 8);
  ps.setAttribute("viewBox", `0 0 ${W} ${PH}`); ps.style.height = PH + "px"; ps.replaceChildren(el("line", {x1: 0, x2: W, y1: PH - 26, y2: PH - 26, stroke: "var(--line)"}));
  p.forEach((q, s) => { const cx = (s + .5) * W / 8, h = q * (PH - 52), truth = s === G.sym[0][15]; ps.append(el("rect", {x: cx - bw / 2, y: PH - 26 - h, width: bw, height: Math.max(h, 1), rx: Math.min(4, h / 2), fill: truth ? "var(--ask)" : "var(--on)"}), el("text", {x: cx, y: PH - 8, "text-anchor": "middle", "font-size": 14, "font-weight": truth ? 800 : 500}, ALPHA[s]), el("text", {x: cx, y: PH - 32 - h, "text-anchor": "middle", "font-size": 13, class: "s"}, Math.round(q * 100) + "%")); });
  $("o-reads").textContent = read ? `last ${2 ** read - 1} token${read > 1 ? "s" : ""}` : "nothing read";
  $("c-post").textContent = "Best possible prediction of the last token. The gold letter is the true one." + (G.changed ? " The orange tokens were replaced by a synonym: the letter above them is the same, and the prediction has not moved." : "");
}
newSentence(); $("b-new").onclick = () => { newSentence(); drawRhm(); }; $("b-syn").onclick = () => { swap(); drawRhm(); }; $("reads").oninput = drawRhm;
charts.set($("rhm"), drawRhm); ro.observe($("rhm")); drawRhm();

/* ---------- charts from the numbers ---------- */
const N = DATA.numbers, runs2 = N.pool;
const powTicks = (a, b) => Array.from({length: b - a + 1}, (_, i) => 2 ** (a + i));
$("kinds").innerHTML = [["generic", "<b>h</b> = A(x, y)", "The textbook tree. At the start every output is a product of all tensors, so all of them must grow together before anything moves."],
  ["bias", "<b>h</b> = b + A(x, y)", "A trained vector is added at each node. Two tensors are enough to start moving, whatever the size of the tree."],
  ["constant", "<b>h</b> = b + Px + Qy + A(x, y)", "Each vector carries an extra entry fixed to 1, so the tensor also holds linear maps and a bias, all trained."],
  ["residual", "<b>h</b> = (x + y)/√2 + A(x, y)", "The sum of the children passes through unchanged. Only A is trained, and the readout can start learning at once."]]
  .map(([a, e, t]) => `<div style="--c:${col(a)}"><h3>${NAME[a]}</h3><p class="eq">${e}</p><p>${t}</p></div>`).join("");
const esc = (a, L) => N.m45.escape[`escape-${a}-L${L}-small`] || N.m45.escape[`escape-${a}-L${L}`];
const ptsOf = e => !e ? [] : e.scales.map((s, i) => [s, e.t[i]]).filter(p => p[1] > 0 && isFinite(p[1]));
chart("wait", () => ({h: 300, right: 20, xl: "scale of the random start", x: {log: 1, min: .002, max: 1, ticks: [.01, .1, 1]}, y: {log: 1, min: 10, max: 1e14, ticks: [1e2, 1e5, 1e8, 1e11, 1e14], fmt: p10}, yt: p10, xt: v => "scale " + v,
  series: [2, 3, 4].map((L, i) => { const e = L === 4 ? N.m45.escape["escape-generic-L4-center-small"] : N.m45.escape[`escape-generic-L${L}-center`]; return e && {name: `${2 ** L} tokens`, color: ["var(--l1)", "var(--l3)", "var(--l5)"][i], dots: 1, pts: ptsOf(e), label: `${2 ** L} tokens`, at: 0, dx: -10, anchor: "end"}; }).filter(Boolean)}));
chart("wait2", () => ({h: 300, xl: "scale of the random start", x: {log: 1, min: .001, max: .3, ticks: [.001, .01, .1]}, y: {min: 0, max: 35, ticks: [0, 10, 20, 30]}, xt: v => "scale " + v,
  series: ["bias", "constant", "residual"].map(a => ({name: NAME[a], color: col(a), dots: 1, pts: ptsOf(esc(a, 4))}))}));
key("k-wait2", ["residual", "constant", "bias"].map(a => [col(a), NAME[a]]));
chart("scale", () => ({h: 330, right: 20, xl: "number of tokens", x: {log: 1, min: 3.6, max: 140, ticks: powTicks(2, 7)}, y: {log: 1, min: 20, max: 3e6, ticks: [1e2, 1e3, 1e4, 1e5, 1e6]}, xt: v => v + " tokens",
  series: ["bias", "constant", "residual"].map(a => ({name: NAME[a], color: col(a), dots: 1, pts: Object.entries(runs2[a]).map(([L, x]) => [2 ** L, x.last])}))}));
key("k-scale", ["residual", "constant", "bias"].map(a => [col(a), NAME[a]]));
chart("levels", () => { const v = runs2.residual, Ls = Object.keys(v).map(Number); return {h: 330, right: 62, xl: "number of tokens", x: {log: 1, min: 3.6, max: 140, ticks: powTicks(2, 7)}, y: {log: 1, min: 3, max: 3e6, ticks: pows(10, 1e6)}, xt: v => v + " tokens",
  series: Array.from({length: Math.max(...Ls)}, (_, l) => ({name: "level " + (l + 1), color: `var(--l${l + 1})`, dots: 1, label: "level " + (l + 1), pts: Ls.filter(L => L > l).map(L => [2 ** L, v[L].T[l]])}))}; });
let lossL = 4;
const lossDraw = chart("losses", () => { const cs = ["generic", "vacuum", "bias", "constant", "residual"].map(a => [a, DATA.loss[`${a}-${lossL}`]]).filter(x => x[1]); const tmax = Math.max(...cs.map(([, c]) => c.t.at(-1))); return {h: 330, xl: "gradient step", x: {log: 1, min: .7, max: tmax, ticks: pows(1, tmax)}, y: {log: 1, min: 1e-3, max: 1.6, ticks: [.001, .01, .1, 1], fmt: v => +(v * 100).toPrecision(2) + "%"}, yt: v => (v * 100).toPrecision(2) + "%", xt: v => "step " + num(v < 1 ? 0 : v),
  series: cs.map(([a, c]) => ({name: NAME[a], color: col(a), w: a === "residual" ? 3 : 2, pts: c.t.map((t, i) => [lt(t), c.mid[i]]), band: c.t.map((t, i) => [lt(t), c.lo[i], c.hi[i]])}))}; });
key("k-loss", ["residual", "constant", "bias", "vacuum", "generic"].map(a => [col(a), NAME[a]]));
seg("ld", [3, 4, 5].map(L => [L, `${2 ** L} tokens`]), () => lossL, L => { lossL = L; $("t-loss").textContent = `${2 ** L} tokens`; lossDraw(); });
const m3 = N.m3.fits, VC = {2: "var(--l1)", 3: "var(--l3)", 4: "var(--l5)"};
chart("vocab", () => ({h: 330, right: 20, xl: "letters in the vocabulary", x: {log: 1, min: 3.7, max: 17.5, ticks: [4, 6, 8, 12, 16]}, y: {log: 1, min: 5, max: 1e5, ticks: pows(10, 1e5)}, xt: v => v + " letters",
  series: [2, 3, 4].flatMap(L => [["half", ""], ["m4", "7 5"]].map(([t, dash]) => { const f = m3[`${t}-L${L}-flow`]; return f && {name: `${2 ** L} tokens, ${t === "half" ? "v/2 synonyms" : "4 synonyms"}`, color: VC[L], dots: 1, dash, pts: f.v.map((v, i) => [v, f.T[i]])}; })).filter(Boolean)}));
key("k-vocab", [["var(--l5)", "16 tokens"], ["var(--l3)", "8 tokens"], ["var(--l1)", "4 tokens"]]);
const I = N.m6["intervene-L5-h2"], CO = {blocked: ["var(--bad)", "low levels frozen at random"], control: ["var(--generic)", "fresh start"], foreign: ["var(--constant)", "features of another grammar"], given: ["var(--residual)", "given the right features"]};
chart("inter", () => ({h: 340, right: 20, xl: "level", x: {min: .8, max: 5.2, ticks: [1, 2, 3, 4, 5]}, y: {log: 1, min: 3, max: 1e5, ticks: pows(10, 1e5)}, xt: v => "level " + v, none: "never learned",
  series: Object.entries(CO).sort((a, b) => (a[0] === "blocked") - (b[0] === "blocked")).map(([c, [k, t]]) => ({name: t, color: k, dots: 1, pts: I.T[c].map((T, l) => [l + 1, T])}))}));
key("k-inter", Object.values(CO));
window.PAGE = {N, NAME, num};
fill();
}
function fill() {
  const {N, NAME, num} = window.PAGE, $ = id => document.getElementById(id);
  const table = (id, head, rows) => { $(id).innerHTML = `<thead><tr>${head.map(h => `<th>${h}</th>`).join("")}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody>`; };
  const R = N.pool, A3 = ["residual", "constant", "bias"];
  table("t-all", ["tokens", ...A3.map(a => NAME[a])], [2, 3, 4, 5, 6, 7].map(L => [2 ** L, ...A3.map(k => { const x = R[k]?.[L]; return x ? `${x.last ? num(x.last) : "too slow"} (${x.learned} of ${x.n} grammars)` : "not run"; })]));
  const M = N.m7, cell = (a, L) => { const o = ["gd", "adam"].map(q => Object.values(M).find(e => e.arch === a && e.L === L && e.opt === q)).filter(e => e && e.samples && e.learned === e.n).sort((p, q) => p.samples - q.samples)[0]; if (o) return `${num(o.samples)} <small>${o.opt === "gd" ? "SGD" : "Adam"}</small>`; const s = Object.values(M).filter(e => e.arch === a && e.L === L); if (!s.length) return "not run"; const c = Math.max(...s.map(e => e.steps * e.batch)), k = Math.max(...s.map(e => e.T.filter(t => t).length)); return `not in ${num(c)} <small>(${k} of ${L} levels)</small>`; };
  table("t-samples", ["", "8 tokens", "16 tokens", "32 tokens"], ["residual", "constant", "bias", "generic", "lcn", "shallow"].map(a => [NAME[a], ...[3, 4, 5].map(L => cell(a, L))]));
}
