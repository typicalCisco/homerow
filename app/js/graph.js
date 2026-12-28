// The stats graph: every test as a dot, with zoom, a choice of measure and details for one test.
const MEASURES = {
  wpm: { name: "wpm", unit: "", get: (r) => r.wpm },
  firstTry: { name: "first-try wpm", unit: "", get: (r) => r.firstTry },
  raw: { name: "raw wpm", unit: "", get: (r) => r.raw },
  acc: { name: "accuracy", unit: "%", get: (r) => r.acc },
  consistency: { name: "consistency", unit: "%", get: (r) => r.consistency },
};
const FIRST_TRY = "Counts only the words you typed without a single mistake. A word you fixed counts in wpm, but not here.";
/** Results from before first-try wpm, imported ones and zen do not have it. */
const hasFirstTry = (r) => Number.isFinite(r.firstTry);
const DAY = 864e5;
const RANGES = {
  "last 50": (rows) => rows.length - 50,
  week: (rows) => rows.findIndex((r) => r.at >= Date.now() - 7 * DAY),
  month: (rows) => rows.findIndex((r) => r.at >= Date.now() - 30 * DAY),
  all: () => 0,
};

/** Round axis limits around the values shown, with three to six lines between them. */
function axis(lo, hi) {
  const step = [1, 2, 5, 10, 20, 25, 50, 100].find((s) => (hi - lo) / s <= 5) ?? 200;
  const from = Math.max(0, Math.floor(lo / step) * step), to = Math.max(from + step, Math.ceil(hi / step) * step);
  return { from, to, step };
}

/** all: the tests, oldest first. state is kept by the caller, so the view survives a redraw. */
function historyGraph(all, state) {
  const rowsFor = (k) => (k === "firstTry" ? all.filter(hasFirstTry) : all);
  if (!rowsFor(state.measure).length) state.measure = "wpm";
  let rows = rowsFor(state.measure), n = rows.length, least = Math.min(n, 5);
  const W = 900, H = 280, L = 40, R = 14, T = 22, B = 26, SH = 44;
  const root = svg("svg", { class: "chart graph", viewBox: `0 0 ${W} ${H}`, tabindex: 0, role: "group" });
  const strip = svg("svg", { class: "chart strip", viewBox: `0 0 ${W} ${SH}`, "aria-hidden": "true" });
  const seen = el("p.note.seen"), card = el("div.pick", { role: "status" }), measures = el("div.seg"), ranges = el("div.seg"), legend = el("div.legend");
  let a, b, x, y, values, avg, hover = -1, drag = null;

  const day = (r, more = {}) => new Date(r.at).toLocaleDateString(undefined, { day: "numeric", month: "short", ...more });
  const time = (r) => new Date(r.at).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
  const kind = (r) => (r.mode2 && r.mode2 !== r.mode ? `${r.mode} ${r.mode2}` : r.mode);
  const mean = (xs) => xs.reduce((p, v) => p + v, 0) / xs.length;
  const m = () => MEASURES[state.measure];
  const show = (v, d = 1) => fixed(v, d) + m().unit;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  function setView(from, to, range = null) {
    const size = clamp(Math.round(to - from), least - 1, n - 1), start = clamp(Math.round(from), 0, n - 1 - size);
    const whole = size === n - 1;
    state.range = whole && !range ? "all" : range;
    state.view = whole ? null : [start, start + size];
    draw();
  }
  function useRange(name) {
    const from = RANGES[name](rows);
    if (from >= 0 || name === "last 50") setView(Math.max(0, from), n - 1, name);
  }
  function zoom(by, at = (a + b) / 2) { setView(at - (at - a) * by, at + (b - at) * by); }
  function pick(i) {
    state.pick = i < 0 ? null : rows[i].id;
    if (i >= 0 && (i < a || i > b)) { const d = i < a ? i - a : i - b; setView(a + d, b + d); } else draw();
  }

  /** Change the measure. If that changes which tests there are, stay on the same dates. */
  function measure(k) {
    const [from, to] = [rows[a].at, rows[b].at], next = rowsFor(k);
    state.measure = k;
    if (next.length === n) return draw();
    rows = next;
    n = rows.length;
    least = Math.min(n, 5);
    hover = -1;
    if (state.range) return RANGES[state.range](rows) < 0 && state.range !== "last 50" ? setView(0, n - 1, "all") : useRange(state.range);
    const start = rows.findIndex((r) => r.at >= from), end = rows.findLastIndex((r) => r.at <= to);
    if (start < 0 || end < start) setView(0, n - 1, "all");
    else setView(start, end);
  }

  function draw() {
    [a, b] = state.view ?? [0, n - 1];
    values = rows.map(m().get);
    avg = values.map((_, i) => mean(values.slice(Math.max(0, i - 9), i + 1)));
    const part = values.slice(a, b + 1), lines = avg.slice(a, b + 1), scale = axis(Math.min(...part.concat(lines)), Math.max(...part.concat(lines)));
    x = (i) => L + (b === a ? 0.5 : (i - a) / (b - a)) * (W - L - R);
    y = (v) => T + (1 - (v - scale.from) / (scale.to - scale.from)) * (H - T - B);
    const kids = [];
    for (let v = scale.from; v <= scale.to; v += scale.step) {
      kids.push(svg("line", { class: "grid", x1: L, x2: W - R, y1: y(v), y2: y(v) }), svg("text", { x: L - 8, y: y(v) + 4, "text-anchor": "end" }, String(v)));
    }
    const oneDay = day(rows[a]) === day(rows[b]), ticks = Math.min(8, b - a + 1);
    let before = "";
    for (let k = 0; k < ticks; k++) {
      const i = ticks < 2 ? a : Math.round(a + (k * (b - a)) / (ticks - 1)), label = oneDay ? time(rows[i]) : day(rows[i]);
      if (label !== before) kids.push(svg("text", { x: x(i), y: H - 6, "text-anchor": ticks < 2 ? "middle" : k === 0 ? "start" : k === ticks - 1 ? "end" : "middle" }, label));
      before = label;
    }
    // One path with round ends draws thousands of dots as a single element.
    const size = b - a < 60 ? 9 : b - a < 200 ? 6 : 4.5;
    if (!state.hide.dots) kids.push(svg("path", { class: "dots", d: part.map((v, i) => `M${x(a + i).toFixed(1)} ${y(v).toFixed(1)}h0`).join(""), "stroke-width": size }));
    if (!state.hide.average && b > a) kids.push(svg("polyline", { class: "average", points: lines.map((v, i) => `${x(a + i).toFixed(1)},${y(v).toFixed(1)}`).join(" ") }));
    const best = a + part.indexOf(Math.max(...part));
    if (!state.hide.dots) {
      kids.push(svg("circle", { class: "best", cx: x(best), cy: y(values[best]), r: 5 }),
        svg("text", { class: "bestname", x: clamp(x(best), L + 40, W - R - 40), y: y(values[best]) - 9, "text-anchor": "middle" }, `best ${show(values[best])}`));
    }
    const at = rows.findIndex((r) => r.id === state.pick);
    if (at >= a && at <= b) kids.push(svg("line", { class: "guide", x1: x(at), x2: x(at), y1: T, y2: H - B }), svg("circle", { class: "picked", cx: x(at), cy: y(values[at]), r: 6 }));
    if (hover >= a && hover <= b && !drag) kids.push(svg("circle", { class: "hover", cx: x(hover), cy: y(values[hover]), r: 6 }));
    if (drag?.moved) kids.push(svg("rect", { class: "select", x: Math.min(drag.from, drag.to), y: T, width: Math.abs(drag.to - drag.from), height: H - T - B }));
    root.replaceChildren(...kids);
    root.setAttribute("aria-label", `${m().name} over ${b - a + 1} tests. Left and right arrows step through tests, plus and minus zoom, 0 shows all.`);
    drawStrip();
    // The buttons are drawn again, so keep the keyboard on the one in use.
    const box = [measures, ranges, legend, card].find((c) => c.contains(document.activeElement)), on = document.activeElement.textContent;
    drawText(part, at);
    if (box) ([...box.querySelectorAll("button")].find((q) => q.textContent === on && !q.disabled) ?? root).focus({ preventScroll: true });
  }

  const sx = (i) => L + (n < 2 ? 0.5 : i / (n - 1)) * (W - L - R);
  function drawStrip() {
    strip.style.display = n > least ? "" : "none";
    const lo = Math.min(...avg), hi = Math.max(...avg), sy = (v) => 6 + (1 - (v - lo) / (hi - lo || 1)) * (SH - 12);
    strip.replaceChildren(svg("rect", { class: "track", x: L, y: 0, width: W - L - R, height: SH, rx: 5 }),
      svg("polyline", { class: "small", points: avg.map((v, i) => `${sx(i).toFixed(1)},${sy(v).toFixed(1)}`).join(" ") }),
      svg("rect", { class: "window", x: sx(a), y: 1, width: Math.max(4, sx(b) - sx(a)), height: SH - 2, rx: 5 }),
      ...[a, b].map((i) => svg("rect", { class: "handle", x: sx(i) - 3, y: SH / 2 - 9, width: 6, height: 18, rx: 3 })));
  }

  function drawText(part, at) {
    fill(measures, Object.keys(MEASURES).map((k) => el("button", { "aria-pressed": String(k === state.measure), disabled: !rowsFor(k).length, title: k === "firstTry" ? FIRST_TRY : "", onclick: () => measure(k) }, MEASURES[k].name)));
    fill(ranges, Object.keys(RANGES).map((k) => el("button", { "aria-pressed": String(k === state.range), disabled: k !== "all" && k !== "last 50" && RANGES[k](rows) < 0, onclick: () => useRange(k) }, k)));
    fill(legend, [["dots", "each test"], ["average", "average of 10 tests"]].map(([k, name]) =>
      el(`button.key-${k}`, { "aria-pressed": String(!state.hide[k]), title: state.hide[k] ? "Show" : "Hide", onclick: () => { state.hide[k] = !state.hide[k]; draw(); } }, el("i"), name)));
    const change = part.length >= 20 ? mean(part.slice(-10)) - mean(part.slice(0, 10)) : null;
    const first = day(rows[a]), last = day(rows[b]);
    seen.textContent = `${part.length} ${part.length === 1 ? "test" : "tests"}, ${first === last ? first : `${first} to ${last}`}: average ${show(mean(part))}, best ${show(Math.max(...part))}`
      + (change === null ? "" : `, ${Math.abs(change) < 0.05 ? "no change" : `${change > 0 ? "up" : "down"} ${show(Math.abs(change))}`} from the first 10 to the last 10`);
    if (at < 0) return fill(card, el("p.note", {}, "Drag across the graph to zoom in. Click a dot to see that test."));
    const r = rows[at], prior = values.slice(Math.max(0, at - 10), at), gap = prior.length ? values[at] - mean(prior) : null;
    const fact = (name, value) => el("div", {}, el("dt", {}, name), el("dd", {}, value));
    const step = (label, to) => el("button.btn", { disabled: to < 0 || to >= n, onclick: () => pick(to) }, label);
    fill(card,
      el("div.pickhead", {}, el("b", {}, `${day(r, { year: "numeric" })}, ${time(r)}`), el("span", {}, `${kind(r)}, ${pretty(r.language)}${r.punctuation ? ", punctuation" : ""}${r.numbers ? ", numbers" : ""}`),
        step("Previous", at - 1), step("Next", at + 1), el("button", { onclick: () => pick(-1) }, "Close")),
      el("dl.facts", {}, fact("wpm", fixed(r.wpm, 1)), hasFirstTry(r) ? fact("first-try wpm", fixed(r.firstTry, 1)) : null, fact("raw wpm", fixed(r.raw, 1)), fact("accuracy", fixed(r.acc, 1) + "%"), fact("consistency", fixed(r.consistency, 1) + "%"),
        gap === null ? null : fact(`${m().name}, against the ${prior.length === 1 ? "test" : `${prior.length} tests`} before`, `${gap >= 0 ? "+" : "-"}${show(Math.abs(gap))}`)));
  }

  // --- mouse, touch and keyboard ------------------------------------------------
  const spot = (node, e) => { const q = node.getBoundingClientRect(); return { px: ((e.clientX - q.left) / q.width) * W, py: ((e.clientY - q.top) * W) / q.width }; };
  const index = (px) => a + ((px - L) / (W - L - R)) * (b - a);
  function nearest({ px, py }) {
    let at = a, least = Infinity;
    for (let i = a; i <= b; i++) { const d = (x(i) - px) ** 2 + (y(values[i]) - py) ** 2; if (d < least) { least = d; at = i; } }
    return at;
  }
  root.onpointerdown = (e) => {
    if (e.button) return;
    const { px } = spot(root, e);
    drag = { from: clamp(px, L, W - R), to: px, moved: false };
    root.setPointerCapture(e.pointerId);
  };
  root.onpointermove = (e) => {
    const p = spot(root, e);
    if (drag) {
      drag.to = clamp(p.px, L, W - R);
      drag.moved ||= Math.abs(p.px - drag.from) > 8;
      showTip("");
      if (drag.moved) draw();
      return;
    }
    const i = nearest(p), r = rows[i];
    if (i !== hover) { hover = i; draw(); }
    showTip(`${show(values[i])} ${m().name}\naverage of 10: ${show(avg[i])}\n${day(r)}, ${time(r)}, ${kind(r)}`, e.clientX, e.clientY);
  };
  root.onpointerup = (e) => {
    const d = drag;
    drag = null;
    if (!d) return;
    if (d.moved) { const [from, to] = [index(d.from), index(d.to)].sort((p, q) => p - q); hover = -1; setView(from, to); }
    else { const i = nearest(spot(root, e)); pick(rows[i].id === state.pick ? -1 : i); }
  };
  root.onpointercancel = () => { drag = null; draw(); };
  root.onpointerleave = () => { showTip(""); if (!drag && hover >= 0) { hover = -1; draw(); } };
  root.ondblclick = () => { state.pick = null; useRange("all"); };
  // Plain scrolling still scrolls the page. Ctrl+scroll and a touchpad pinch zoom; sideways scrolling moves along.
  root.addEventListener("wheel", (e) => {
    if (e.ctrlKey) { e.preventDefault(); zoom(Math.exp(clamp(e.deltaY, -50, 50) / 150), index(spot(root, e).px)); }
    else if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) { e.preventDefault(); const by = Math.sign(e.deltaX) * Math.max(1, Math.round((b - a) / 25)); setView(a + by, b + by); }
  }, { passive: false });
  root.onkeydown = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const at = rows.findIndex((r) => r.id === state.pick);
    const act = { ArrowLeft: () => pick(at < 0 ? b : Math.max(0, at - 1)), ArrowRight: () => pick(at < 0 ? a : Math.min(n - 1, at + 1)),
      "+": () => zoom(0.6, at < 0 ? undefined : at), "=": () => zoom(0.6, at < 0 ? undefined : at), "-": () => zoom(1.7, at < 0 ? undefined : at), 0: () => useRange("all") }[e.key];
    if (act) { e.preventDefault(); act(); }
  };

  let grab = null;
  strip.onpointerdown = (e) => {
    if (e.button) return;
    const { px } = spot(strip, e), i = ((px - L) / (W - L - R)) * (n - 1), near = (k) => Math.abs(sx(k) - px) < 12;
    grab = near(a) && !(near(b) && px > sx(b)) ? "left" : near(b) ? "right" : "move";
    if (grab === "move" && (i < a || i > b)) setView(i - (b - a) / 2, i + (b - a) / 2);
    grab = { how: grab, i, a, b };
    strip.setPointerCapture(e.pointerId);
  };
  strip.onpointermove = (e) => {
    if (!grab) return;
    const i = ((spot(strip, e).px - L) / (W - L - R)) * (n - 1), by = i - grab.i;
    if (grab.how === "move") setView(grab.a + by, grab.b + by);
    else if (grab.how === "left") setView(clamp(i, 0, grab.b - least + 1), grab.b);
    else setView(grab.a, clamp(i, grab.a + least - 1, n - 1));
  };
  strip.onpointerup = strip.onpointercancel = () => { grab = null; };

  if (state.range && state.range !== "all" && (state.range === "last 50" || RANGES[state.range](rows) >= 0)) useRange(state.range);
  else if (state.view && state.view[1] < n) draw();
  else setView(0, n - 1, "all");
  return el("div", {}, el("div.graphbar", {}, measures, ranges), root, strip, legend, seen, card);
}
