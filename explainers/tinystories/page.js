{
const D = DATA, $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
const col = a => `var(--${a})`;
const SUP = "⁰¹²³⁴⁵⁶⁷⁸⁹";
const sup = n => String(n).split("").map(ch => ch === "-" ? "⁻" : SUP[+ch]).join("");
const pow = v => "10" + sup(Math.round(Math.log10(v)));
const sci = v => {
  if (v == null || !isFinite(v)) return "never";
  const e = Math.floor(Math.log10(v)), m = Math.round(v / 10 ** e * 10) / 10;
  return (m === 1 ? "" : m.toFixed(1) + "·") + "10" + sup(e);
};
const secs = v => v == null ? "never" : v < 90 ? `${v.toFixed(v < 10 ? 1 : 0)} s` : v < 5400 ? `${(v / 60).toFixed(0)} min` : `${(v / 3600).toFixed(1)} h`;
const mega = v => v >= 1e6 ? `${(v / 1e6).toFixed(v >= 1e7 ? 0 : 1)} M` : `${Math.round(v / 1e3)} k`;
const ARCHS = D.archs, NAME = D.name, L = 8;
const PROMPTS = ["Once upon a time", "The little dog", "Lily wanted to"];
const NET = {
  ttn: "Residual tree tensor network: one core per height, shared over positions, merges two block summaries, h = (x + y)/√2 + A(x, y) with A bilinear; a trunk of one core per level merges the eight block summaries into the prediction. No nonlinearity but the final softmax.",
  gpt: "GPT-2-like transformer: pre-norm blocks, softmax attention, GELU MLP of width 4d.",
  bilin: "Bilinear transformer: attention pattern (q₁·k₁)(q₂·k₂) without softmax, averaged over the visible positions; bilinear MLP (Lx)⊙(Rx); RMS normalisation of each block's input and of queries and keys, as in Riggs' tensor transformer.",
  mlp: "Deep ReLU network: the window's bytes embedded (16 numbers each) and concatenated, 8 hidden layers.",
  mlp1: "Shallow ReLU network: one wide hidden layer on the same concatenated embeddings."
};

// ------------------------------------------------------------------ chart helper (log or linear axes, drawn at clientWidth)
function decades(a, b) {
  const out = [];
  for (let e = Math.ceil(Math.log10(a) - 1e-9); e <= Math.floor(Math.log10(b) + 1e-9); e++) out.push(10 ** e);
  return out.length > 7 ? out.filter((_, i) => i % 2 === (out.length - 1) % 2) : out;
}
function chart(svg, o) {
  const W = svg.clientWidth || 600, H = +svg.getAttribute("height");
  const m = {l: o.ml || 48, r: 14, t: 24, b: 38};
  const fx = o.xlog ? Math.log10 : v => v, fy = o.ylog ? Math.log10 : v => v;
  const [x0, x1] = o.xr.map(fx), [y0, y1] = o.yr.map(fy);
  const X = v => m.l + (fx(v) - x0) / (x1 - x0) * (W - m.l - m.r);
  const Y = v => H - m.b - (fy(v) - y0) / (y1 - y0) * (H - m.t - m.b);
  const cid = "c" + (++chart.n);
  const xt = o.xt || (o.xlog ? decades(...o.xr) : []), yt = o.yt || (o.ylog ? decades(...o.yr) : []);
  const xf = o.xf || (o.xlog ? pow : String), yf = o.yf || (o.ylog ? pow : String);
  let s = "";
  for (const t of xt) s += `<line x1="${X(t)}" x2="${X(t)}" y1="${m.t}" y2="${H - m.b}" stroke="var(--line)"/><text x="${X(t)}" y="${H - m.b + 17}" text-anchor="middle" class="s" font-size="13">${xf(t)}</text>`;
  for (const t of yt) s += `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(t)}" y2="${Y(t)}" stroke="var(--line)"/><text x="${m.l - 6}" y="${Y(t) + 4}" text-anchor="end" class="s" font-size="13">${yf(t)}</text>`;
  s += `<text x="${W - m.r}" y="${H - 3}" text-anchor="end" class="s" font-size="13">${o.xl || ""}</text>`;
  s += `<text x="${m.l}" y="13" class="s" font-size="13">${o.yl || ""}</text>`;
  if (o.under) s += o.under(X, Y, W, H, m);
  s += `<clipPath id="${cid}"><rect x="${m.l}" y="${m.t - 4}" width="${W - m.l - m.r}" height="${H - m.t - m.b + 8}"/></clipPath><g clip-path="url(#${cid})">`;
  for (const se of o.series) {
    let d = "", pen = false, prev = null;
    se.x.forEach((x, i) => {
      const y = se.y[i];
      if (x == null || y == null || !(x > 0 || !o.xlog) || !(y > 0 || !o.ylog)) { pen = false; return; }
      const px = X(x).toFixed(1), py = Y(y).toFixed(1);
      if (se.step && pen) d += `H${px}V${py}`; else d += (pen ? "L" : "M") + px + "," + py;
      pen = true; prev = [px, py];
    });
    if (se.step && prev && se.to) d += `H${X(se.to).toFixed(1)}`;
    s += `<path d="${d}" fill="none" stroke="${se.c}" stroke-width="${se.w || 2}" opacity="${se.o || 1}" stroke-linejoin="round" ${se.dash ? `stroke-dasharray="${se.dash}"` : ""}/>`;
    if (se.dots) se.x.forEach((x, i) => {
      const y = se.y[i];
      if (x != null && y != null && (x > 0 || !o.xlog) && (y > 0 || !o.ylog)) s += `<circle cx="${X(x)}" cy="${Y(y)}" r="${se.r || 3.2}" fill="${se.c}" opacity="${se.o || 1}"/>`;
    });
  }
  s += "</g>";
  if (o.over) s += o.over(X, Y, W, H, m);
  svg.innerHTML = s;
}
chart.n = 0;
const key = (id, items) => { $(id).innerHTML = items.map(([c, t, dash]) => `<li><i style="border-color:${c};${dash ? "border-top-style:dotted" : ""}"></i>${esc(t)}</li>`).join(""); };
function seg(id, items, cur, on) {
  const el = $(id);
  el.innerHTML = items.map(([v, t]) => `<button data-v="${esc(v)}" aria-pressed="${v === cur}">${esc(t)}</button>`).join("");
  el.onclick = e => {
    const b = e.target.closest("button");
    if (!b) return;
    for (const x of el.children) x.setAttribute("aria-pressed", x === b);
    on(b.dataset.v);
  };
}
const tip = $("tip");
function showTip(e, html) { tip.innerHTML = html; tip.style.display = "block"; tip.style.left = Math.min(e.clientX + 14, innerWidth - 280) + "px"; tip.style.top = e.clientY + 14 + "px"; }
document.addEventListener("pointerout", e => { if (e.target.dataset && e.target.dataset.tip) tip.style.display = "none"; });
document.addEventListener("pointerover", e => { const t = e.target.dataset && e.target.dataset.tip; if (t) showTip(e, t); });

// ------------------------------------------------------------------ the window and the tree replay
const S = {arch: D.replay.ttn ? "ttn" : Object.keys(D.replay)[0], f: 0, timer: null};
const win = D.window, NEXT = "b";
const blockText = h => win.slice(256 - 2 ** (h + 1), 256 - 2 ** h).replace(/\n/g, "¶");
$("bytes").innerHTML = [7, 6, 5, 4, 3, 2, 1, 0].map(() => "<div></div>").join("") + `<div class="nx">${NEXT}</div>`;
[7, 6, 5, 4, 3, 2, 1, 0].forEach((h, i) => { $("bytes").children[i].textContent = blockText(h); });
const dep = u => Math.max(0, Math.min(1, (Math.log10(Math.max(u, 1e-9)) + 3) / 3));
const back = h => h === 0 ? "1 byte back" : `${2 ** h}–${2 ** (h + 1) - 1} bytes back`;

function drawTree() {
  const svg = $("tree"), W = svg.clientWidth || 700, rep = D.replay[S.arch];
  if (!rep) { svg.innerHTML = ""; return; }
  const f = Math.min(S.f, rep.x.length - 1), used = rep.used[f], a = rep.a[f];
  const gap = 6, cw = (W - 30 - gap * 8) / 8, colX = h => (7 - h) * (cw + gap), row = r => 44 + r * 40;
  const pos = n => { const [h, r, j] = n; return [colX(h) + (j + 0.5) * cw / 2 ** r, row(r)]; };
  const idx = {};
  D.nodes.forEach((n, i) => { idx[n.slice(0, 3).join(",")] = i; });
  let s = "";
  const px = 8 * (cw + gap) + 15;
  s += `<line x1="${colX(7) + cw / 2}" x2="${px}" y1="${row(0)}" y2="${row(0)}" stroke="var(--sub)" stroke-width="1.5"/>`;
  s += `<rect x="${px - 13}" y="${row(0) - 13}" width="26" height="26" rx="6" fill="var(--mix)"/><text x="${px}" y="${row(0) + 5}" text-anchor="middle" font-weight="700" fill="var(--bg)" style="fill:var(--bg)">${NEXT}</text>`;
  D.nodes.forEach(n => {
    const [h, r, j] = n;
    if (r === 0) return;
    const [x, y] = pos(n), [x2, y2] = pos([h, r - 1, j >> 1]);
    s += `<line x1="${x}" y1="${y}" x2="${x2}" y2="${y2}" stroke="var(--line)" stroke-width="1.2"/>`;
  });
  D.nodes.forEach((n, i) => {
    const [h, r, j, st, len] = n, [x, y] = pos(n);
    const rad = r === 0 ? Math.max(5, Math.min(11, cw / 3.2)) : Math.max(2.4, Math.min(8, cw / 2 ** r / 2.7));
    const p = dep(used[i]), acq = r === 0 && a[h] != null && a[h] >= 0.5;
    const t = `<b>${len === 1 ? "byte" : len + " bytes"}</b>, ${255 - st - len + 1}–${255 - st} back<br>dependence ${used[i] == null ? "–" : used[i].toPrecision(2)}` + (r === 0 ? `<br>a<sub>${h + 1}</sub> = ${a[h] == null ? "–" : a[h].toFixed(2)}` : "");
    s += `<circle cx="${x}" cy="${y}" r="${rad}" style="fill:color-mix(in oklab,var(--on) ${Math.round(p * 100)}%,var(--off))" stroke="${acq ? "var(--mix)" : "var(--sub)"}" stroke-width="${acq ? 3 : 0.8}" data-tip="${esc(t)}"/>`;
  });
  for (let h = 0; h < L; h++) {
    const x = colX(h), v = a[h] == null ? 0 : Math.max(0, Math.min(1.2, a[h]));
    s += `<text x="${x + cw / 2}" y="16" text-anchor="middle" font-size="13" font-weight="700">${cw > 60 ? "level " : ""}${h + 1}</text>`;
    s += `<rect x="${x}" y="206" width="${cw}" height="9" rx="2" fill="var(--off)" stroke="var(--line)"/><rect x="${x}" y="206" width="${cw * v / 1.2}" height="9" rx="2" fill="var(--ink)"/>`;
    s += `<line x1="${x + cw * 0.5 / 1.2}" x2="${x + cw * 0.5 / 1.2}" y1="202" y2="219" stroke="var(--mix)" stroke-width="1.5"/>`;
    if (cw > 70) s += `<text x="${x + cw / 2}" y="238" text-anchor="middle" class="s" font-size="13">${h === 0 ? "1 back" : `${2 ** h}–${2 ** (h + 1) - 1} back`}</text>`;
  }
  svg.innerHTML = s;
}
function drawMini() {
  const c = D.curves[S.arch], rep = D.replay[S.arch];
  if (!c) { $("mini").innerHTML = ""; return; }
  const run = c[0], xr = [run.x[0], run.x[run.x.length - 1]];
  const cur = rep ? rep.x[Math.min(S.f, rep.x.length - 1)] : null;
  chart($("mini"), {xlog: true, xr, yr: [-0.1, 1.2], yt: [0, 0.5, 1], yf: v => v, xl: "positions trained", yl: "aₗ",
    series: run.a.map((y, l) => ({x: run.x, y, c: `var(--l${l + 1})`, w: 1.8})),
    over: (X, Y, W, H, m) => cur ? `<line x1="${X(Math.max(cur, xr[0]))}" x2="${X(Math.max(cur, xr[0]))}" y1="${m.t}" y2="${H - m.b}" stroke="var(--mix)" stroke-width="2"/>` : ""});
}
function readout() {
  const rep = D.replay[S.arch];
  if (!rep) return;
  const f = Math.min(S.f, rep.x.length - 1);
  $("r-pos").textContent = rep.x[f] ? sci(rep.x[f]) : "0";
  $("r-loss").textContent = rep.val[f] == null ? "–" : rep.val[f].toFixed(2);
  const acq = rep.a[f].map((v, l) => v != null && v >= 0.5 ? l + 1 : 0).filter(Boolean);
  $("r-lev").textContent = acq.length ? (acq.length > 2 && acq[acq.length - 1] - acq[0] === acq.length - 1 ? `${acq[0]}–${acq[acq.length - 1]}` : acq.join(", ")) : "none";
  const t = D.times[S.arch] ? D.times[S.arch][0] : null;
  $("arch-note").textContent = NAME[S.arch] + (t ? ` at the acquisition size, final validation loss ${t.final.toFixed(3)} bits per byte.` : "");
}
function frame() { drawTree(); drawMini(); readout(); }
function setArch(a) {
  S.arch = a;
  const n = D.replay[a] ? D.replay[a].x.length : 1;
  $("t").max = n - 1;
  S.f = Math.min(S.f, n - 1);
  $("t").value = S.f;
  frame();
}
seg("archs", ARCHS.filter(a => D.replay[a]).map(a => [a, NAME[a]]), S.arch, setArch);
$("t").oninput = e => { S.f = +e.target.value; frame(); };
$("play").onclick = () => {
  if (S.timer) { clearInterval(S.timer); S.timer = null; $("play").textContent = "Play"; return; }
  const n = D.replay[S.arch].x.length;
  if (S.f >= n - 1) S.f = 0;
  $("play").textContent = "Pause";
  S.timer = setInterval(() => {
    S.f++;
    $("t").value = S.f;
    frame();
    if (S.f >= D.replay[S.arch].x.length - 1) { clearInterval(S.timer); S.timer = null; $("play").textContent = "Play"; }
  }, 800);
};
S.f = D.replay[S.arch] ? D.replay[S.arch].x.length - 1 : 0;

// ------------------------------------------------------------------ order of acquisition, context gain, reach
function drawTimes() {
  const all = ARCHS.flatMap(a => (D.times[a] || []).flatMap(s => s.t)).filter(v => v != null && v > 0);
  if (!all.length) return;
  const lo = 10 ** Math.floor(Math.log10(Math.min(...all))), hi = 10 ** Math.ceil(Math.log10(Math.max(...all)));
  const series = [];
  ARCHS.forEach((a, k) => (D.times[a] || []).forEach((s, i) => series.push({x: s.t.map((_, l) => l + 1 + (k - 2) * 0.05), y: s.t, c: col(a), w: i ? 1 : 2.2, o: i ? 0.55 : 1, dots: true, r: i ? 2.2 : 3.4})));
  chart($("times"), {xr: [0.7, 8.3], xt: [1, 2, 3, 4, 5, 6, 7, 8], ylog: true, yr: [lo, hi], xl: "level", yl: "positions when acquired", series});
  key("key-times", ARCHS.filter(a => D.times[a]).map(a => [col(a), NAME[a]]));
}
function drawGain() {
  const series = ARCHS.filter(a => D.times[a]).map(a => ({x: [1, 2, 3, 4, 5, 6, 7, 8], y: D.times[a][0].b, c: col(a), dots: true}));
  chart($("gain"), {xr: [0.7, 8.3], xt: [1, 2, 3, 4, 5, 6, 7, 8], yr: [-0.6, 1.55], yt: [-0.5, 0, 0.5, 1, 1.5], xl: "level", yl: "context gain bₗ", series,
    under: (X, Y) => `<line x1="${X(0.7)}" x2="${X(8.3)}" y1="${Y(1)}" y2="${Y(1)}" stroke="var(--sub)" stroke-dasharray="3 4"/>`});
}
function drawReach() {
  $("reach").innerHTML = ARCHS.filter(a => D.replay[a] && D.replay[a].reach).map(a => {
    const R = D.replay[a].reach[D.replay[a].reach.length - 1], n = R.length;
    const cells = R.slice().reverse().map((row, i) => `<span style="grid-column:1;color:var(--sub)">${n - i}</span>` + row.map(v => `<span title="${(v * 100).toFixed(0)}%" style="background:color-mix(in oklab,var(--on) ${Math.round(Math.max(0, Math.min(1, (Math.log10(Math.max(v, 1e-4)) + 3) / 3)) * 100)}%,var(--off))"></span>`).join("")).join("");
    return `<div><h3>${esc(NAME[a])}</h3><div class="heat" style="grid-template-columns:1.4em repeat(8,minmax(0,1fr))">${cells}<span></span>${[1, 2, 3, 4, 5, 6, 7, 8].map(l => `<span style="color:var(--sub);aspect-ratio:auto">${l}</span>`).join("")}</div><small>rows: hidden layers (top: last); columns: levels</small></div>`;
  }).join("");
}

// ------------------------------------------------------------------ scaling
const SC = {x: "c", t: "1.2"};
function drawFront() {
  const w = SC.x === "c" ? "compute" : "seconds";
  const xs = ARCHS.flatMap(a => D.frontier[a][w].x.filter((v, i) => v > 0 && D.frontier[a][w].y[i] < 2.6));
  const xr = [10 ** Math.floor(Math.log10(Math.min(...xs))), 10 ** Math.ceil(Math.log10(Math.max(...xs)))];
  const series = ARCHS.map(a => ({x: D.frontier[a][w].x, y: D.frontier[a][w].y, c: col(a), step: true, w: 2.2}));
  chart($("front"), {xlog: true, xr, yr: [0.6, 2.6], yt: [0.8, 1, 1.2, 1.4, 1.6, 2, 2.4], yf: v => v.toFixed(1), xl: SC.x === "c" ? "training compute (FLOPs)" : "training time (seconds)", yl: "validation loss (bits per byte)", series, xf: SC.x === "c" ? pow : v => v >= 1 ? String(v) : pow(v),
    under: (X, Y, W, H, m) => `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(D.ref.val)}" y2="${Y(D.ref.val)}" stroke="var(--sub)" stroke-dasharray="2 4"/><text x="${m.l + 6}" y="${Y(D.ref.val) - 6}" class="s" font-size="13">reference transformer ${D.ref.val.toFixed(2)}</text>`});
  key("key-front", ARCHS.map(a => [col(a), NAME[a]]));
}
function drawCost() {
  const k = SC.x === "c" ? "c" : "s";
  const pts = ARCHS.flatMap(a => D.sizes[a].map(s => s.to[SC.t] && s.to[SC.t][k])).filter(v => v != null && v > 0);
  const ps = ARCHS.flatMap(a => D.sizes[a].map(s => s.params));
  const yr = pts.length ? [10 ** Math.floor(Math.log10(Math.min(...pts))), 10 ** Math.ceil(Math.log10(Math.max(...pts)))] : [1, 10];
  const series = ARCHS.map(a => ({x: D.sizes[a].map(s => s.params), y: D.sizes[a].map(s => s.to[SC.t] ? s.to[SC.t][k] : null), c: col(a), dots: true, w: 1.6}));
  chart($("cost"), {xlog: true, ylog: true, xr: [10 ** Math.floor(Math.log10(Math.min(...ps))), 10 ** Math.ceil(Math.log10(Math.max(...ps)))], yr, xl: "parameters", yl: SC.x === "c" ? `FLOPs to reach ${SC.t}` : `seconds to reach ${SC.t}`, series, xf: v => mega(v).replace(" ", "")});
}
function drawTargets() {
  const T = ["1.6", "1.4", "1.3", "1.2", "1.1", "1.0", "0.9"];
  $("tgt").innerHTML = `<thead><tr><th>to reach, bits per byte</th>${T.map(t => `<th>${t}</th>`).join("")}</tr></thead><tbody>` +
    ARCHS.map(a => `<tr><td>${esc(NAME[a])}</td>${T.map(t => `<td class="n">${sci(D.targets[a].compute[t])}<br><small>${secs(D.targets[a].seconds[t])}</small></td>`).join("")}</tr>`).join("") + "</tbody>";
}
seg("xs", [["c", "Compute"], ["s", "Seconds on one GPU"]], "c", v => { SC.x = v; drawFront(); drawCost(); });
seg("tg", ["1.4", "1.2", "1.1", "1.0"].map(t => [t, `${t} bits per byte`]), SC.t, v => { SC.t = v; drawCost(); });

// ------------------------------------------------------------------ reuse
const START = {scratch: ["var(--sub)", "scratch"], all: ["var(--ink)", "all weights trained"], low: ["var(--ttn)", "lower stages trained, frozen"], rand: ["var(--mix)", "lower stages random, frozen"]};
function drawReuse() {
  const archs = ARCHS.filter(a => D.transfer[a]);
  $("tr").innerHTML = archs.map(a => `<figure><h3>${esc(NAME[a])}: <span class="${D.transfer[a]["0"] && D.transfer[a]["0"].T ? "ok" : "no"}">${D.transfer[a]["0"] && D.transfer[a]["0"].T ? "passes" : "fails"}</span></h3><svg id="tr-${a}" height="210"></svg></figure>`).join("");
  for (const a of archs) {
    const series = [];
    let xmax = 1, goal = null;
    for (const [src, e] of Object.entries(D.transfer[a])) {
      goal = goal || e.goal;
      for (const [st, cu] of Object.entries(e.curves)) {
        series.push({x: cu.x, y: cu.y, c: START[st][0], w: src === "0" ? 2 : 1, o: src === "0" ? 1 : 0.55});
        xmax = Math.max(xmax, ...cu.x);
      }
    }
    chart($("tr-" + a), {xlog: true, xr: [1e5, xmax], yr: [1, 3.6], yt: [1.5, 2, 2.5, 3, 3.5], yf: v => v.toFixed(1), xl: "positions", series, ml: 34,
      under: (X, Y, W, H, m) => goal ? `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(goal)}" y2="${Y(goal)}" stroke="var(--sub)" stroke-dasharray="2 4"/>` : ""});
  }
  key("key-tr", Object.values(START).map(([c, t]) => [c, t]).concat([["var(--sub)", "lowest loss from scratch", true]]));
}

// ------------------------------------------------------------------ features, samples, bilinear, verdict, method
function drawSpans(h) {
  const F = D.features[h];
  if (!F) { $("spans").innerHTML = ""; return; }
  $("spans").innerHTML = F.map((d, k) => ["hi", "lo"].map(side => `<div><h3>Direction ${k + 1} (${(d.share * 100).toFixed(0)}% of the block's effect), ${side === "hi" ? "highest" : "lowest"}</h3><ol>${d[side].map(([ctx, blk]) => `<li>${esc(ctx)}<b>${esc(blk)}</b></li>`).join("")}</ol></div>`).join("")).join("");
}
if (D.features.length) {
  seg("hs", D.features.map((_, h) => [String(h), h ? `${2 ** h} bytes` : "1 byte"]), "3", v => drawSpans(+v));
  drawSpans(3);
} else $("features").style.display = "none";

function drawSamples(a) {
  $("samples").innerHTML = (D.samples[a] || []).map((s, i) => `<div class="sample"><b>${esc(PROMPTS[i])}</b>${esc(s)}</div>`).join("");
}
const sa = ARCHS.filter(a => D.samples[a]);
seg("ws", sa.map(a => [a, NAME[a]]), sa[0], drawSamples);
drawSamples(sa[0]);

$("free").innerHTML = "<thead><tr><th>norm-free, blocks × width</th><th>rate</th><th>lowest loss</th><th>diverged after</th><th>normalised, same size</th></tr></thead><tbody>" +
  D.free.map(r => `<tr><td>${esc(r.size.replace("x", " × "))}</td><td class="n">${r.lr < 1e-4 ? "3·10⁻⁵" : "10⁻⁴"}</td><td class="n">${r.best == null ? "–" : r.best.toFixed(2)}</td><td class="n">${r.diverged ? sci(r.until) + " positions" : "did not"}</td><td class="n">${r.normed == null ? "–" : r.normed.toFixed(2)}</td></tr>`).join("") + "</tbody>";

const yes = v => v == null ? "–" : v ? "<span class=ok>yes</span>" : "<span class=no>no</span>";
$("crit").innerHTML = "<thead><tr><th>network</th><th>levels acquired, seeds 0, 1, 2</th><th>R</th><th>O</th><th>T</th><th>hierarchical</th><th>L</th></tr></thead><tbody>" +
  ARCHS.filter(a => D.verdict[a]).map(a => {
    const v = D.verdict[a];
    return `<tr><td>${esc(NAME[a])}</td><td>${(v.levels || []).map(x => x.length ? x.join(" ") : "none").join("; ")}</td><td>${yes(v.R)}</td><td>${yes(v.O)}</td><td>${yes(v.T)}</td><td>${yes(v.hierarchical)}</td><td>${a === "ttn" ? yes(v.L) : "–"}</td></tr>`;
  }).join("") + "</tbody>";

$("nets").innerHTML = ARCHS.map(a => {
  const ps = D.sizes[a].map(s => s.params);
  return `<li><b>${esc(NAME[a])}</b> (${mega(Math.min(...ps))} to ${mega(Math.max(...ps))} parameters). ${esc(NET[a])}</li>`;
}).join("");
$("ref-p").textContent = `The reference's test loss from 0, 1, 3, 7, …, 255 bytes of context: ${D.ref.ctx_ce.map(v => v.toFixed(2)).join(", ")} bits per byte; validation loss ${D.ref.val.toFixed(3)}.`;

function all() { frame(); drawTimes(); drawGain(); drawReach(); drawFront(); drawCost(); drawTargets(); drawReuse(); }
let lastW = 0;
const ro = new ResizeObserver(() => { const w = document.body.clientWidth; if (w !== lastW) { lastW = w; all(); } });
ro.observe(document.body);
setArch(S.arch);
all();
}
