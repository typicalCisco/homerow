// Two small SVG line charts: one test second by second, and progress over many tests.
const NS = "http://www.w3.org/2000/svg";
const svg = (tag, attrs = {}, ...kids) => {
  const n = document.createElementNS(NS, tag);
  for (const k in attrs) n.setAttribute(k, attrs[k]);
  n.append(...kids.flat());
  return n;
};

function niceMax(v) {
  const step = [5, 10, 20, 25, 50, 100, 200].find((s) => v / s <= 5) ?? 500;
  return { max: Math.max(step, Math.ceil(v / step) * step), step };
}

/** lines: [{name, color, width, values, dots}]; labels: x text per point; tip(i): hover text. */
function lineChart({ lines, labels, tip, marks = [], height = 220 }) {
  const W = 900, L = 40, R = 10, T = 12, B = 26, n = labels.length;
  const { max, step } = niceMax(Math.max(...lines.flatMap((l) => l.values)));
  const x = (i) => L + (n < 2 ? 0.5 : i / (n - 1)) * (W - L - R), y = (v) => T + (1 - v / max) * (height - T - B);
  const root = svg("svg", { class: "chart", viewBox: `0 0 ${W} ${height}`, role: "img", "aria-label": lines.map((l) => l.name).join(" and ") });
  for (let v = 0; v <= max; v += step) {
    root.append(svg("line", { class: "grid", x1: L, x2: W - R, y1: y(v), y2: y(v) }), svg("text", { x: L - 8, y: y(v) + 4, "text-anchor": "end" }, String(v)));
  }
  const every = Math.ceil(n / 10);
  labels.forEach((t, i) => { if (i % every === 0) root.append(svg("text", { x: x(i), y: height - 6, "text-anchor": i ? "middle" : "start" }, t)); });
  for (const l of lines) {
    if (l.dots || n === 1) l.values.forEach((v, i) => root.append(svg("circle", { cx: x(i), cy: y(v), r: n === 1 ? 4 : 2.2, fill: l.color })));
    else root.append(svg("polyline", { points: l.values.map((v, i) => `${x(i)},${y(v)}`).join(" "), fill: "none", stroke: l.color, "stroke-width": l.width ?? 2, "stroke-linejoin": "round" }));
  }
  for (const m of marks) root.append(svg("text", { x: x(m), y: height - B - 4, "text-anchor": "middle", style: "fill:var(--err);font-size:14px" }, "×"));
  const guide = svg("line", { y1: T, y2: height - B, stroke: "var(--dim)", visibility: "hidden" });
  root.append(guide);
  root.onmousemove = (e) => {
    const box = root.getBoundingClientRect(), px = ((e.clientX - box.left) / box.width) * W;
    const i = Math.max(0, Math.min(n - 1, Math.round(((px - L) / (W - L - R)) * (n - 1))));
    guide.setAttribute("x1", x(i)); guide.setAttribute("x2", x(i)); guide.setAttribute("visibility", "visible");
    showTip(tip(i), e.clientX, e.clientY);
  };
  root.onmouseleave = () => { guide.setAttribute("visibility", "hidden"); showTip(""); };
  const legend = el("div.legend", {}, lines.map((l) => el("span", {}, el("i", { style: `background:${l.color}` }), l.name)),
    marks.length ? el("span", {}, "× mistakes") : null);
  return el("div", {}, root, legend);
}
