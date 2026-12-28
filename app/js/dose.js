// One short true thing to type each day. Doses come in order and do not repeat until all are seen.
const Dose = {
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
    return `${n === 1 ? "Day 1" : `${n} days in a row`}. You have typed ${seen} of ${DOSES.length} doses.`;
  },
};
