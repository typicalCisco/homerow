// The doses page: everything you have typed, to reread or type again, and the button that gets new ones.
const Library = {
  topic: "all", sort: "latest", find: "", all: false, open: new Set(), news: "", busy: false,

  /** Every dose you have typed, with its results newest first. */
  typed() {
    const { seen } = Dose.state(), tries = {};
    for (const r of Store.results.rows) if (r.dose) (tries[r.dose] ??= []).push(r);
    return DOSES.filter((d) => tries[d.id] || seen.includes(d.id)).map((dose) => {
      const rows = tries[dose.id] ?? [];
      return { dose, rows, at: rows[0]?.at ?? 0, turn: seen.indexOf(dose.id), best: rows.length ? Math.max(...rows.map((r) => r.wpm)) : null };
    });
  },

  draw() {
    const typed = this.typed(), topics = [...new Set(typed.map((x) => x.dose.topic))];
    if (!topics.includes(this.topic)) this.topic = "all";
    const list = el("div.doses"), count = el("span.note"), redraw = () => this.list(typed, list, count);
    const choose = (label, key, options) => el("select", { "aria-label": label, onchange: (e) => { this[key] = e.target.value; redraw(); } },
      Object.entries(options).map(([k, name]) => el("option", { value: k, selected: k === this[key] }, name)));
    const texts = el("button", { "aria-pressed": String(this.all), onclick: () => { this.all = !this.all; texts.setAttribute("aria-pressed", String(this.all)); this.open.clear(); redraw(); } }, "show all texts");
    fill($("#doses"),
      el("h1", {}, "Your doses"),
      el("p.note", {}, `You have typed ${typed.length} of the ${DOSES.length} doses on this computer.`),
      this.updates(),
      typed.length ? el("div.filters", {},
        el("input.field", { type: "search", placeholder: "Search your doses", "aria-label": "Search your doses", value: this.find, oninput: (e) => { this.find = e.target.value; redraw(); } }),
        choose("Topic", "topic", { all: TOPICS.all, ...Object.fromEntries(topics.map((t) => [t, TOPICS[t]])) }),
        choose("Order", "sort", { latest: "latest first", fastest: "fastest first", slowest: "slowest first" }), texts, count) : null,
      typed.length ? list : el("div.actions", {}, el("button.btn", { onclick: () => setMode("daily") }, "Type your first dose")));
    redraw();
  },

  list(typed, box, count) {
    const words = this.find.toLowerCase().split(/\s+/).filter(Boolean);
    const shown = typed.filter(({ dose: d }) => (this.topic === "all" || d.topic === this.topic) && words.every((w) => `${d.title} ${d.text}`.toLowerCase().includes(w)));
    const latest = (a, b) => b.at - a.at || b.turn - a.turn;
    // Doses without a recorded speed go last when sorting by speed.
    shown.sort({ latest, fastest: (a, b) => (b.best ?? -1) - (a.best ?? -1) || latest(a, b), slowest: (a, b) => (a.best ?? 1e9) - (b.best ?? 1e9) || latest(a, b) }[this.sort]);
    count.textContent = `${shown.length} shown`;
    fill(box, shown.length ? shown.map((x) => this.card(x)) : el("p.note", {}, "None of your doses match that."));
  },

  card({ dose, rows, best }) {
    const day = (at) => new Date(at).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
    const facts = rows.length ? `best ${fixed(best)} wpm, ${rows.length === 1 ? "typed once" : `typed ${rows.length} times`}, ${day(rows[0].at)}` : "speed not recorded";
    return el("details.dose", { open: this.all || this.open.has(dose.id), ontoggle: (e) => { if (!this.all) this.open[e.target.open ? "add" : "delete"](dose.id); } },
      el("summary", {}, el("b", {}, dose.title), el("small", {}, TOPICS[dose.topic]), el("span", {}, facts)),
      el("p", {}, dose.text),
      rows.length ? el("ul.tries", { "aria-label": "Your speeds" }, rows.slice(0, 12).map((r) => el("li", {}, el("b", {}, `${fixed(r.wpm)} wpm`), ` ${fixed(r.acc)}%, ${day(r.at)}`)),
        rows.length > 12 ? el("li", {}, `and ${rows.length - 12} earlier`) : null) : null,
      el("div.actions", {}, el("button.btn", { onclick: () => { Test.lesson = null; go("test"); Test.again(parseText(dose.text), { dose }); } }, "Type it again")));
  },

  updates() {
    const { at } = Store.load("doses", null) ?? {};
    return el("div.getdoses", {}, el("button.btn", { disabled: this.busy, onclick: () => this.update() }, this.busy ? "Checking..." : "Get new doses"),
      el("p.note", { role: "status" }, this.news || (at ? `Last updated ${new Date(at).toLocaleDateString(undefined, { dateStyle: "medium" })}.` : "Needs internet. This is the only button that goes online, and it sends nothing about you or your typing.")));
  },

  async update() {
    if (this.busy) return;
    const redraw = () => { if (page === "doses") $(".getdoses").replaceWith(this.updates()); };
    this.busy = true;
    this.news = "";
    redraw();
    this.news = await Dose.update();
    this.busy = false;
    if (page === "doses") this.draw(); else toast(this.news);
  },
};
