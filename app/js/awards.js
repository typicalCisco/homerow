// The milestones page, and the celebration on the results screen.
const Awards = {
  NAMES: {
    speed: ["Speed", "Ordinary tests of 5 seconds or more, with at least 90% accuracy."],
    tests: ["Tests completed", "Every test you finish, of any kind."],
    streak: ["Days in a row", "Finish a test or a lesson round each day."],
    time: ["Time typed", "All your tests together."],
    lessons: ["Lessons finished", "Pass all five steps of a lesson."],
  },

  look() {
    const all = [...LESSONS, ...GROUP_LESSONS];
    return milestones({ rows: Store.results.rows, isText, lessonDays: Store.load("lessonDays", []),
      lessons: { done: all.filter((l) => !Lessons.passed(l).includes(false)).length, total: all.length } });
  },

  /** Lessons are not in the results, so their days are kept here for the streak. */
  lessonToday() {
    const days = Store.load("lessonDays", []), today = dayOf(Date.now());
    if (!days.includes(today)) Store.save("lessonDays", [...days, today]);
  },

  banner(won) {
    if (!won.length) return null;
    const colors = ["var(--main)", "var(--text)", "var(--sub)"];
    const bits = Array.from({ length: 36 }, (_, i) => el("i", { style: `background:${colors[i % 3]};--x:${fixed((Math.random() - 0.5) * 90)}vw;--y:${fixed(20 + Math.random() * 45)}vh;--r:${fixed(Math.random() * 900)}deg;animation-delay:${fixed(Math.random() * 150)}ms` }));
    return el("div.won", { role: "status" }, el("div.confetti", { "aria-hidden": "true" }, bits),
      el("span.badge", {}, won.length > 1 ? "milestones reached" : "milestone reached"),
      won.map((w) => el("div", {}, el("b", {}, w.label), el("span", {}, w.next ? `next: ${w.next}` : "the last one, all done"))),
      el("button", { onclick: () => { Test.lesson = null; go("milestones"); } }, "all milestones"));
  },

  draw() {
    const groups = this.look(), earned = groups.flatMap((g) => g.steps).filter((s) => s.done).length;
    const day = (at) => new Date(at).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
    const floor = (x) => String(Math.floor(x * 10) / 10);
    const now = {
      speed: (g) => `best ${floor(g.value)} wpm`, tests: (g) => `${g.value} so far`, time: (g) => `${floor(g.value)} ${floor(g.value) === "1" ? "hour" : "hours"} so far`,
      streak: (g) => `${g.value} now, longest ${g.longest}`, lessons: (g) => `${g.value} so far`,
    };
    fill($("#milestones"), el("h1", {}, "Milestones"), el("p.note", {}, `You have earned ${earned}. Results from before this page existed count too.`),
      groups.map((g) => {
        const [name, note] = this.NAMES[g.id], next = g.steps.find((s) => !s.done), part = next ? Math.min(100, (100 * g.value) / next.n) : 100;
        return el("div.block", {}, el("div.mshead", {}, el("h2", {}, name), el("span", {}, now[g.id](g))), el("p.note", {}, note),
          el("div.msnext", {}, el("span", {}, next ? `next: ${next.label}` : "all earned"),
            el("div.msbar", { role: "progressbar", "aria-label": `${name}, towards the next milestone`, "aria-valuemin": 0, "aria-valuemax": 100, "aria-valuenow": Math.floor(part) }, el("i", { style: `width:${fixed(part, 1)}%` }))),
          el("ul.earned", {}, g.steps.filter((s) => s.done).map((s) => el("li", {}, el("b", {}, s.label), s.at ? el("small", {}, day(s.at)) : null))));
      }));
  },
};
