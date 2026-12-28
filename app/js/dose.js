// One short true thing to type each day. Doses come in order and do not repeat until all are seen.
const Dose = {
  FEED: "https://raw.githubusercontent.com/typicalCisco/homerow/main/doses.json",
  BUILT: [...DOSES], // the ones that came with the app, before any downloads
  // How doses looked before they were corrected on 28 December 2026, to recognise results from then.
  FORMER: [
    { id: "why-thunder-follows-lightning", topic: "science", length: 265, key: "1sv0rw1x3js9o" },
    { id: "the-hobby-that-runs-the-world", topic: "computing", length: 208, key: "clvn5f1ch1ucl" },
    { id: "nile-and-amazon", topic: "world", length: 209, key: "y898ak14669jm" },
    { id: "comparative-advantage", topic: "money", length: 208, key: "ve8dgn1d2hd9d" },
    { id: "eleven-time-zones", topic: "world", length: 206, key: "11o0fiojchho4" },
    { id: "the-smallest-bone", topic: "mind", length: 222, key: "197stg83pqcoe" },
    { id: "sound-under-water", topic: "science", length: 209, key: "gfuxdb16gw0bj" },
  ],

  state: () => ({ days: [], seen: [], ...Store.load("dose", {}) }),
  day: (back = 0) => { const d = new Date(); d.setDate(d.getDate() - back); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; },
  doneToday() { return this.state().days.includes(this.day()); },

  next() {
    const pool = DOSES.filter((d) => settings.doseTopic === "all" || d.topic === settings.doseTopic), { seen } = this.state();
    const fresh = pool.find((d) => !seen.includes(d.id));
    if (fresh) return fresh;
    // All seen: start with the one typed longest ago.
    return [...pool].sort((a, b) => seen.lastIndexOf(a.id) - seen.lastIndexOf(b.id))[0];
  },

  record(dose) {
    const s = this.state(), today = this.day();
    if (!s.days.includes(today)) s.days.push(today);
    s.seen = s.seen.filter((id) => id !== dose.id).concat(dose.id);
    Store.save("dose", s);
  },

  /** Days in a row, counting today or up to yesterday. */
  streak() {
    const { days } = this.state();
    let n = 0;
    for (let back = this.doneToday() ? 0 : 1; days.includes(this.day(back)); back++) n++;
    return n;
  },

  status() {
    const n = this.streak();
    return this.doneToday() ? `done today, ${n} in a row` : n ? `${n} in a row so far` : "today's dose";
  },

  message() {
    const n = this.streak(), seen = this.state().seen.length;
    return `${n === 1 ? "Day 1" : `${n} days in a row`}. You have typed ${seen} of ${DOSES.length} doses.` + (seen >= DOSES.length ? " That is all of them, so they start again from the oldest." : "");
  },

  // --- downloads ----------------------------------------------------------------
  /** Runs when the app opens, and after a backup is restored. */
  async start() {
    await this.link();
    this.merge(Store.load("doses", {})?.list);
  },

  /** Results from before they recorded their dose: work out which built-in dose each one was. */
  async link() {
    const { seen } = this.state(), length = (r) => r.chars[0] + r.chars[1] + r.chars[3], found = [], groups = {};
    const now = this.BUILT.map((d) => ({ id: d.id, topic: d.topic, length: d.text.length, key: textKey(parseText(d.text)) }));
    const byKey = new Map([...now, ...this.FORMER].map((d) => [d.key, d.id]));
    const first = [...now.filter((d) => !this.FORMER.some((f) => f.id === d.id)), ...this.FORMER];
    for (const r of [...Store.results.rows].reverse()) { // oldest first
      if (r.dose) continue;
      if (r.text) { if (byKey.has(r.text)) found.push({ ...r, dose: byKey.get(r.text) }); }
      else if (r.mode === "daily" && r.source === "homerow") (groups[`${r.mode2} ${length(r)}`] ??= []).push(r);
    }
    // The oldest results kept only the topic and the number of characters, which is nearly always enough.
    // Where doses share both, their order decides, because none came back before all were seen.
    for (const rows of Object.values(groups)) {
      const fits = first.filter((d) => d.topic === rows[0].mode2 && d.length === length(rows[0]) && seen.includes(d.id))
        .sort((a, b) => seen.indexOf(a.id) - seen.indexOf(b.id));
      if (fits.length === 1 || fits.length === rows.length) rows.forEach((r, i) => found.push({ ...r, dose: (fits.length === 1 ? fits[0] : fits[i]).id }));
    }
    if (found.length) await Store.results.put(found);
  },

  /** Only well-formed doses get in: a downloaded file is not trusted. */
  clean: (list) => (Array.isArray(list) ? list : []).slice(0, 5000).filter((d) => d && /^[a-z0-9-]{1,100}$/.test(d.id) && /^[a-z]{2,20}$/.test(d.topic)
    && [d.title, d.text].every((x) => typeof x === "string" && /^[\x20-\x7e]+$/.test(x)) && d.title.length <= 80 && d.text.length <= 400 && /[.?!]["']?$/.test(d.text))
    .map(({ id, topic, title, text }) => ({ id, topic, title, text })),

  /** Put downloaded doses into the list. One with a known id replaces it, so mistakes can be corrected. */
  merge(list) {
    let added = 0, corrected = 0;
    for (const d of this.clean(list)) {
      const i = DOSES.findIndex((x) => x.id === d.id);
      if (i < 0) { DOSES.push(d); added++; }
      else if (["topic", "title", "text"].some((k) => DOSES[i][k] !== d[k])) { DOSES[i] = d; corrected++; }
      if (!Object.hasOwn(TOPICS, d.topic)) TOPICS[d.topic] = d.topic;
    }
    return { added, corrected };
  },

  keep: (list, at) => Store.save("doses", { at, list: Dose.clean(list) }),

  /** Fetch the published doses. The only time the app goes online. Says what happened. */
  async update() {
    let res, data;
    try { res = await fetch(this.FEED, { cache: "no-cache", credentials: "omit", referrerPolicy: "no-referrer", signal: AbortSignal.timeout(20000) }); }
    catch { return "Could not reach the internet. Nothing changed; try again when you are online."; }
    if (res.status === 404) return "No doses have been published online yet. Nothing changed.";
    if (!res.ok) return `The download did not work (error ${res.status}). Nothing changed; try again later.`;
    try { data = await res.json(); } catch { /* handled below */ }
    const list = this.clean(data?.doses);
    if (data?.homerow !== "doses" || !list.length) return "The download was not a list of doses, so nothing changed.";
    try { this.keep(list, Date.now()); } catch { return "The new doses could not be saved. The disk may be full."; }
    const { added, corrected } = this.merge(list), n = (k) => `${k} ${k === 1 ? "dose" : "doses"}`;
    return (added ? `${n(added)} added, saved on this computer for offline use.` : "You already have every dose.") + (corrected ? ` ${n(corrected)} corrected.` : "");
  },
};
