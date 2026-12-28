// Small helpers shared by every page, plus the command palette.
const $ = (sel, from = document) => from.querySelector(sel);
const { settings } = Store;

/** el("div.note", {onclick}, "text", child) */
function el(spec, props = {}, ...kids) {
  const [tag, ...cls] = spec.split(".");
  const node = document.createElement(tag || "div");
  if (cls.length) node.className = cls.join(" ");
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith("on") || k in node) node[k] = v;
    else node.setAttribute(k, v);
  }
  node.append(...kids.flat().filter((x) => x !== null && x !== undefined && x !== false));
  return node;
}

/** replaceChildren that skips empty entries, as el() does. */
const fill = (node, ...kids) => node.replaceChildren(...kids.flat().filter((x) => x !== null && x !== undefined && x !== false));

const pretty = (name) => name.replace(/_/g, " ");
/** A word list's name, with its size where the name does not say it: "english (200 words)". */
const listName = (name) => pretty(name) + (/_\d+k$/.test(name) ? "" : ` (${WORDS[name].length} words)`);
const fixed = (n, d = 0) => Number(n).toFixed(d);
const clock = (sec, s = Math.round(sec)) => [s / 3600, (s / 60) % 60, s % 60].map((x) => String(Math.floor(x)).padStart(2, "0")).join(":");

let toastTimer;
function toast(text) {
  $("#toast").textContent = text;
  $("#toast").classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $("#toast").classList.remove("show"), 3500);
}

function showTip(text, x, y) {
  const tip = $("#tip");
  tip.hidden = !text;
  if (!text) return;
  tip.textContent = text;
  tip.style.left = Math.min(x + 14, innerWidth - tip.offsetWidth - 8) + "px";
  tip.style.top = Math.max(8, y - tip.offsetHeight - 10) + "px";
}

function download(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  el("a", { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

function pickFile(accept, use) {
  const input = el("input", { type: "file", accept });
  input.onchange = async () => {
    if (!input.files[0]) return;
    try { await use(await input.files[0].text(), input.files[0].name); }
    catch (err) { toast(err.message); }
  };
  input.click();
}

const MODES = ["time", "words", "quote", "sentences", "daily", "alphabet", "zen", "code", "custom", "drill"];
const ALPHABETS = ["a to z", "z to a", "spaced", "shuffled"];

/** Corner badge: average of the last ten ordinary tests, and the best ever. */
function drawBadge() {
  const rows = Store.results.rows.filter(isText), last = rows.slice(0, 10);
  $("#badge").hidden = !rows.length;
  if (rows.length) $("#badge").replaceChildren("last 10 ", el("b", {}, fixed(average(last), 1)), "  best ", el("b", {}, fixed(Math.max(...rows.map((r) => r.wpm)), 1)));
}

function drawSessions() {
  const now = Store.sessions.current();
  $("#session").replaceChildren(...Store.sessions.get().list.map((s) => el("option", { value: s.id, selected: s.id === now.id }, s.name)),
    el("option", { value: "+" }, "new session..."));
}

function useSession(id) {
  Store.sessions.use(id);
  drawSessions();
  applyLook();
  Test.lesson = null;
  go("test");
}

/** Ask for a name; used to add and to rename sessions. */
function askName(title, value, done) {
  const box = $("#textbox"), name = el("input.field", { type: "text", value, required: true, maxLength: 40, "aria-label": "Name" });
  box.replaceChildren(el("form", { onsubmit: (e) => { e.preventDefault(); if (!name.value.trim()) return; box.close(); done(name.value.trim()); } },
    el("h2", {}, title), name, el("div.actions", { style: "margin:0" }, el("button.btn", {}, "Save"), el("button", { type: "button", onclick: () => box.close() }, "Cancel"))));
  box.showModal();
  name.select();
}
const newSession = () => askName("New session", "", (name) => {
  Store.sessions.add(name);
  drawSessions();
  go("test");
  toast(`"${name}" starts with the settings you have now. Anything you change stays in it.`);
});

// --- pages ------------------------------------------------------------------
const pages = {}; // name -> function that draws it
let page = "test";
function go(name) {
  page = name;
  for (const s of document.querySelectorAll("main > section")) s.hidden = s.id !== name;
  for (const b of document.querySelectorAll("nav button")) b.classList.toggle("on", b.dataset.go === name);
  showTip("");
  pages[name]();
}

/** Change a setting, remember it, and redraw what depends on it. */
function setSetting(key, value) {
  settings[key] = value;
  Store.saveSettings();
  if (key === "theme") applyLook();
  else if (page === "test") Test.restart();
  if (page === "settings") pages.settings();
}

function applyLook() {
  applyTheme(settings.theme);
  document.documentElement.style.setProperty("--size", settings.fontSize + "px");
  $("#themename").textContent = settings.theme;
}

// --- command palette ----------------------------------------------------------
const Palette = {
  items: [], shown: [], at: 0,
  open(query = "") {
    this.items = commands();
    $("#query").value = query;
    $("#palette").showModal();
    this.filter();
  },
  filter() {
    const terms = $("#query").value.toLowerCase().split(/\s+/).filter(Boolean);
    this.shown = this.items.filter((c) => terms.every((t) => c.name.toLowerCase().includes(t))).slice(0, 200);
    this.at = 0;
    this.draw();
  },
  draw() {
    $("#options").replaceChildren(...this.shown.map((c, i) =>
      el("div.opt", { role: "option", "aria-selected": String(i === this.at), onclick: () => this.run(i) },
        el("span", {}, c.name), c.on ? el("span", {}, "current") : null)));
    if (!this.shown.length) $("#options").append(el("div.opt", {}, "Nothing matches that."));
    $("#options").children[this.at]?.scrollIntoView({ block: "nearest" });
    applyTheme(this.shown[this.at]?.theme ?? settings.theme); // preview
  },
  run(i) {
    const c = this.shown[i];
    if (!c) return;
    $("#palette").close();
    c.run();
  },
};
$("#query").oninput = () => Palette.filter();
$("#palette").onclose = () => { applyLook(); if (page === "test") Test.focus(); };
$("#palette").onclick = (e) => { if (e.target === e.currentTarget) e.currentTarget.close(); };
$("#query").onkeydown = (e) => {
  const n = Palette.shown.length;
  const step = { ArrowDown: 1, ArrowUp: -1, Tab: e.shiftKey ? -1 : 1 }[e.key];
  if (step && n) { e.preventDefault(); Palette.at = (Palette.at + step + n) % n; Palette.draw(); }
  else if (e.key === "Enter") { e.preventDefault(); e.stopPropagation(); Palette.run(Palette.at); }
};
