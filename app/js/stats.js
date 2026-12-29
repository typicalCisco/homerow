// Totals, progress, personal bests, the weak-key map, and moving results in and out.
const Stats = {
  filter: "all", session: "", limit: 15,

  async draw() {
    const every = await Store.results.all(), names = [...new Set(every.map((r) => r.session).filter(Boolean))];
    if (!names.includes(this.session)) this.session = "";
    const all = this.session ? every.filter((r) => r.session === this.session) : every;
    if (page !== "stats") return;
    const kinds = [...new Set(all.map((r) => (["time", "words", "alphabet"].includes(r.mode) ? `${r.mode} ${r.mode2}` : r.mode)))].sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
    if (!kinds.includes(this.filter)) this.filter = "all";
    const rows = all.filter((r) => this.filter === "all" || `${r.mode} ${r.mode2}` === this.filter || r.mode === this.filter);
    const pick = el("select", { "aria-label": "Show", onchange: (e) => { this.filter = e.target.value; this.limit = 15; this.draw(); } },
      ["all", ...kinds].map((k) => el("option", { value: k, selected: k === this.filter }, k === "all" ? "all tests" : k)));
    fill($("#stats"), 
      el("h1", {}, "Stats"),
      el("div.filters", {}, pick,
        names.length ? el("select", { "aria-label": "Session", onchange: (e) => { this.session = e.target.value; this.limit = 15; this.draw(); } },
          el("option", { value: "" }, "all sessions"), names.map((n) => el("option", { value: n, selected: n === this.session }, n))) : null, el("span.note", {}, `${rows.length} ${rows.length === 1 ? "test" : "tests"}`)),
      ...(rows.length ? [this.totals(rows), this.progress(rows), this.bests(all), this.speeds(), this.keys(), this.table(rows)]
        : [el("p.note", {}, "No results yet. Finish a test, or bring in your Monkeytype history below."), this.speeds(), this.keys()]),
      this.files(every));
  },

  totals(rows) {
    const mean = (xs, f) => xs.reduce((a, r) => a + f(r), 0) / xs.length;
    // Alphabet runs are far faster than text, so they stay out of the overall speeds.
    const text = rows.filter((r) => r.mode !== "alphabet"), scored = this.filter === "all" && text.length ? text : rows;
    const sum = (f) => rows.reduce((a, r) => a + (f(r) || 0), 0);
    const started = rows.length + sum((r) => r.restarts);
    const cell = (name, value, small) => el("div", {}, el("dt", {}, name), el("dd", {}, value, small ? el("small", {}, " " + small) : null));
    const trio = (name, f, unit, speed = scored) => !speed.length ? [] : [cell("highest " + name, fixed(Math.max(...speed.map(f))) + unit), cell("average " + name, fixed(mean(speed, f)) + unit), cell(`average ${name} (last 10 tests)`, fixed(mean(speed.slice(0, 10), f)) + unit)];
    return el("dl.cells", {},
      cell("tests started", String(started)), cell("tests completed", String(rows.length), `${fixed((100 * rows.length) / started)}%`),
      cell("time typing", clock(sum((r) => r.duration) + sum((r) => r.wasted))),
      ...trio("wpm", (r) => r.wpm, ""), ...trio("first-try wpm", (r) => r.firstTry, "", scored.filter(hasFirstTry)),
      ...trio("raw wpm", (r) => r.raw, ""), ...trio("accuracy", (r) => r.acc, "%"), ...trio("consistency", (r) => r.consistency, "%"));
  },

  graph: { of: "", measure: "wpm", range: "all", view: null, pick: null, hide: {} },
  progress(rows) {
    const text = rows.filter((r) => r.mode !== "alphabet"), of = `${this.session}/${this.filter}`;
    if (this.graph.of !== of) Object.assign(this.graph, { of, range: "all", view: null, pick: null }); // other tests: start zoomed out
    return el("div.block", {}, el("h2", {}, "Progress over time"), historyGraph((this.filter === "all" && text.length ? text : rows).slice().reverse(), this.graph));
  },

  bests(all) {
    const groups = [["time", ["15", "30", "60", "120"]], ["words", ["10", "25", "50", "100"]], ["alphabet", ALPHABETS]];
    const cells = groups.flatMap(([mode, sizes]) => sizes.map((n) => {
      const own = all.filter((r) => r.mode === mode && r.mode2 === n);
      const top = own.length ? own.reduce((a, r) => (r.wpm > a.wpm ? r : a)) : null;
      return el("tr", {}, el("td", {}, `${mode} ${n}`), el("td", {}, top ? fixed(top.wpm, 1) + (mode === "alphabet" ? ` (${fixed(top.duration, 2)}s)` : "") : "none yet"), el("td", {}, top ? fixed(top.acc) + "%" : ""),
        el("td", {}, top ? pretty(top.language) : ""), el("td", {}, top ? new Date(top.at).toLocaleDateString() : ""));
    }));
    return el("div.block", {}, el("h2", {}, "Personal bests"), this.grid(["test", "wpm", "accuracy", "language", "date"], cells));
  },

  speedView: "words",
  /** Fastest and slowest words, runs of three words, and letter groups. */
  speeds() {
    const block = el("div.block"), views = { words: "words", runs: "three in a row", groups: "letter groups" };
    const draw = () => {
      const data = Store.load("speeds", {}), view = this.speedView;
      const seg = el("div.seg", {}, Object.entries(views).map(([k, name]) => el("button", { "aria-pressed": String(k === view), onclick: () => { this.speedView = k; draw(); block.querySelector(".seg [aria-pressed=true]").focus({ preventScroll: true }); } }, name)));
      const rows = view === "words" ? rankWords(data.words) : view === "groups" ? rankGroups(data.groups) : data.runs ?? [];
      // Short lists are split in half, so nothing is both fast and slow.
      const size = view === "runs" ? 10 : Math.min(10, Math.ceil(rows.length / 2)), fast = rows.slice(0, size), slow = view === "runs" ? [] : rows.slice(size).slice(-10).reverse();
      const top = rows[0]?.wpm ?? 1;
      const list = (title, part) => el("div", {}, el("h3", {}, title), el("ol.speeds", {}, part.map((r) => {
        const tries = view === "runs" ? new Date(r.at).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })
          : view === "words" ? `average of the last ${r.n} clean tries` + (r.miss ? `\nmistyped ${r.miss} ${r.miss === 1 ? "time" : "times"}` : "") : `typed about ${r.n} times lately`;
        return el("li", { onmousemove: (e) => showTip(`${r.text}: ${fixed(r.wpm)} wpm\n${tries}`, e.clientX, e.clientY), onmouseleave: () => showTip("") },
          el("span.bar", { style: `width:${fixed((100 * r.wpm) / top, 1)}%` }), el("b", {}, r.text), el("span", {}, fixed(r.wpm)));
      })));
      const note = {
        words: "Words of three letters or more, by your average wpm over the last 10 times you typed each one without a mistake.",
        runs: "Your best runs of three words typed one after another without a mistake.",
        groups: "Three letters in a row inside a word, by average wpm.",
      }[view];
      const empty = { words: "Words show up here once you have typed them cleanly at least twice.", runs: "Nothing here yet. Finish a test to set your first one.", groups: "Letter groups show up here once you have typed them a few times." }[view];
      fill(block, el("h2", {}, "Fastest words and groups"), el("div.graphbar", {}, seg), el("p.note", {}, rows.length ? note : `${empty} Tests from before this update did not record it.`),
        rows.length ? el("div.fastslow", {}, list(view === "runs" ? "Your records" : "Fastest", fast), slow.length ? list("Slowest", slow) : null) : null,
        view === "words" && slow.length >= 5 ? el("div.actions", {}, el("button.btn", { onclick: () => {
          Test.lesson = null;
          go("test");
          Test.again(toWords([1, 2, 3].flatMap(() => shuffle(slow.map((r) => r.text)))));
        } }, "Practise the slowest")) : null);
    };
    draw();
    return block;
  },

  keys() {
    const stats = Store.load("keys", {}), ranked = weakest(stats), top = Math.max(1, ranked[0]?.score ?? 1);
    const pairs = slowestPairs(Store.load("pairs", {})).slice(0, 10);
    const heat = (x) => x < 0.5 ? `color-mix(in oklab, #93690f ${x * 200}%, #2f7a4b)` : `color-mix(in oklab, #b0323f ${x * 200 - 100}%, #93690f)`;
    const by = Object.fromEntries(ranked.map((r) => [r.ch, r]));
    const board = el("div.heat");
    drawKeyboard(board, (n, k) => {
      const r = [...k].map((c) => by[c]).filter(Boolean).sort((a, b) => b.score - a.score)[0];
      if (!r) return;
      n.style.background = heat(r.score / top);
      n.style.color = "#fff";
      n.onmousemove = (e) => showTip(`${r.ch}\nmissed ${fixed(100 * r.miss, 1)}%` + (r.avg ? `\n${fixed(r.avg)} ms to reach` : ""), e.clientX, e.clientY);
      n.onmouseleave = () => showTip("");
    });
    return el("div.block", {}, el("h2", {}, "Weak keys"),
      el("p.note", {}, ranked.length ? "Red keys have the most mistakes or the slowest reaches, compared with your other keys. Hover a key for its numbers." : "This fills in as you type here. Monkeytype's export has no per-key data, so it starts empty."),
      board,
      ranked.length ? el("div.scalebar", {}, "strong", el("span.scale"), "weak") : null,
      pairs.length ? el("p.note", { style: "margin:20px auto 0;text-align:center" }, "Your slowest key pairs, first key to second") : null,
      pairs.length ? el("div.pairs", {}, pairs.map((p) => el("span", {}, el("b", {}, [...p.pair].join(" ")), ` ${fixed(p.avg)} ms`))) : null,
      el("div.actions", { style: "justify-content:center" }, el("button.btn", { onclick: () => setMode("drill") }, "Drill weak keys")));
  },

  grid: (head, rows) => el("div.scroll", {}, el("table", {}, el("thead", {}, el("tr", {}, head.map((h) => el("th", {}, h)))), el("tbody", {}, rows))),

  table(rows) {
    return el("div.block", {}, el("h2", {}, "Results"),
      this.grid(["wpm", "first try", "raw", "accuracy", "consistency", "characters", "test", "language", "date"], rows.slice(0, this.limit).map((r) =>
        el("tr", {}, [fixed(r.wpm, 2), hasFirstTry(r) ? fixed(r.firstTry, 2) : "", fixed(r.raw, 2), fixed(r.acc, 2) + "%", fixed(r.consistency, 2) + "%", r.chars.join("/"),
          `${r.mode} ${r.mode2 === r.mode ? "" : r.mode2}`, pretty(r.language), new Date(r.at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })].map((x) => el("td", {}, x))))),
      rows.length > this.limit ? el("div.actions", {}, el("button.btn", { onclick: () => { this.limit += 30; this.draw(); } }, "Load more")) : null);
  },

  files(all) {
    const b = (label, run) => el("button.btn", { onclick: run }, label), day = new Date().toISOString().slice(0, 10);
    return el("div.block", {}, el("h2", {}, "Your data"),
      el("p.note", {}, "Everything is stored on this computer only. Save a backup now and then."),
      el("div.actions", {},
        b("Import Monkeytype CSV", () => pickFile(".csv,text/csv", async (text) => toast(await importCSV(text)))),
        b("Export CSV", () => download(`homerow-${day}.csv`, Store.toCSV(all), "text/csv")),
        b("Save backup", () => download(`homerow-backup-${day}.json`, JSON.stringify({ homerow: 1, results: all, settings, keys: Store.load("keys", {}), pairs: Store.load("pairs", {}), speeds: Store.load("speeds", {}), sessions: Store.sessions.get(), course: Store.load("course", {}), lessonDays: Store.load("lessonDays", []), dose: Store.load("dose", {}), doses: Store.load("doses", null), sentences: Store.load("sentences", []), texts: Store.load("texts", []) }), "application/json")),
        b("Restore backup", () => pickFile(".json", restore)),
        b("Delete all results", async () => {
          if (!confirm(`Delete all ${all.length} results? This cannot be undone.`)) return;
          await Store.results.clear();
          drawBadge();
          this.draw();
        })));
  },
};

/** Add a Monkeytype export. Results already here are matched by id, so repeats are harmless. */
async function importCSV(text) {
  const { rows, skipped } = Store.fromCSV(text), have = new Set((await Store.results.all()).map((r) => r.id));
  const fresh = rows.filter((r) => !have.has(r.id));
  await Store.results.put(fresh);
  drawBadge();
  if (page === "stats") Stats.draw();
  return `Added ${fresh.length} results` + (rows.length > fresh.length ? `, ${rows.length - fresh.length} already here` : "") + (skipped ? `, ${skipped} unreadable` : "") + ".";
}

async function restore(text) {
  let b;
  try { b = JSON.parse(text); } catch { /* handled below */ }
  if (b?.homerow !== 1 || !Array.isArray(b.results)) throw new Error("That file is not a Homerow backup.");
  if (!confirm(`Restore ${b.results.length} results and replace your settings, key data, lessons and texts?`)) return;
  await Store.results.put(b.results);
  for (const k of ["keys", "pairs", "speeds", "sessions", "course", "lessonDays", "dose", "sentences", "texts"]) if (b[k]) Store.save(k, b[k]);
  if (b.doses) Dose.keep(b.doses.list, b.doses.at);
  await Dose.start();
  Object.assign(settings, b.settings);
  Store.saveSettings();
  applyLook();
  drawSessions();
  drawBadge();
  Stats.draw();
  toast("Backup restored.");
}
