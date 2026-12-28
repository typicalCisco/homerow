// The punctuation course. Each lesson has five steps, judged on the marks it trains as well as on the whole text.
const Lessons = {
  STEPS: [["reaches", "reaches"], ["words", "in words"], ["mixed", "mixed with earlier marks"], ["sentences", "in sentences"], ["test", "timed test"]],
  // How many shapes or sentences per step, seconds in the timed test, clean passes in a row, and the
  // share of your usual speed that the test asks for.
  LEVELS: {
    light: { size: [24, 20, 20, 4], seconds: 30, runs: 1, pace: 0 },
    standard: { size: [50, 40, 40, 8], seconds: 60, runs: 1, pace: 0.7 },
    intense: { size: [90, 80, 80, 14], seconds: 120, runs: 2, pace: 0.8 },
  },
  ACC: 95, // whole text
  MARKS: 93, // the marks alone

  level: () => Lessons.LEVELS[settings.lessonLevel] ?? Lessons.LEVELS.standard,
  done: () => Store.load("course", {}), // id -> [{passed, run, acc, marks, wpm} for each step]

  /** Speed asked for in the timed test, from your last ten ordinary tests. */
  target() {
    const last = Store.results.rows.filter(isText).slice(0, 10), { pace } = this.level();
    return pace ? Math.round((last.length ? average(last) : 30) * pace) : 0;
  },

  /** A lesson made from your own typing: weakest letters and slowest pairs. Null until there is enough of it. */
  personal() {
    const letter = /^[a-z]+$/;
    const chars = weakest(Store.load("keys", {})).filter((r) => letter.test(r.ch) && r.score > 0.1).slice(0, 6).map((r) => r.ch);
    const pairs = slowestPairs(Store.load("pairs", {}), 5).filter((p) => letter.test(p.pair)).slice(0, 8).map((p) => p.pair);
    if (chars.length < 3 || pairs.length < 3) return null;
    return { id: "personal", title: "Your weak spots", keys: chars.join(""), chars, pairs, marks: { test: (ch) => chars.includes(ch.toLowerCase()) },
      tip: `Your slowest pairs: ${pairs.join(", ")}. Start slowly and keep an even beat; the second key matters more than the first.`,
      use: `Real sentences, chosen because they are full of ${chars.join(", ")} and your slow pairs.` };
  },

  /** How much you miss what a lesson trains, from 0 to 1, or null with too little to go on. */
  missRate(lesson) {
    const seen = Object.entries(Store.load("keys", {})).filter(([ch]) => lesson.marks.test(ch)).map(([, k]) => k);
    const n = seen.reduce((a, k) => a + k.n, 0);
    return n >= 2 ? seen.reduce((a, k) => a + k.miss, 0) / n : null;
  },

  /** The lesson to do next: one already begun, else the one whose marks you miss most. */
  suggestion() {
    const open = LESSONS.slice(0, -1).filter((l) => this.passed(l).includes(false));
    return open.find((l) => this.passed(l).includes(true)) ??
      open.reduce((best, l) => ((this.missRate(l) ?? -1) > (best ? this.missRate(best) ?? -1 : -1) ? l : best), null) ??
      open[0] ?? LESSONS.find((l) => this.passed(l).includes(false)) ?? null;
  },

  startPersonal() {
    const all = this.done(), lesson = this.personal();
    if (!this.passed(lesson).includes(false)) { delete all.personal; Store.save("course", all); } // a new round, from newer data
    this.start(lesson, this.firstOpen(lesson));
  },

  text({ lesson, step, review }) {
    if (review) return { words: toWords(this.reviewText(60)) };
    const kind = this.STEPS[step][0], { size, seconds } = this.level();
    if (lesson.id === "personal") {
      const pool = Object.values(SENTENCES).flat().concat(DOSES.flatMap((d) => d.text.match(/[^.?!]+[.?!]+["']?(?= |$)/g).map((x) => x.trim())).filter((x) => x.length > 30 && x.length < 90));
      const make = (k, n) => personalText(k, n, lesson, WORDS.english_5k, pool);
      if (kind !== "test") return { words: toWords(make(kind, size[step])) };
      const more = () => make("sentences", 8).map((t) => ({ t, end: " " }));
      return { words: more().concat(more()), more, limitMs: seconds * 1000 };
    }
    if (kind === "test") {
      const more = () => lessonText(lesson, "sentences", 8, WORDS.english_1k).map((t) => ({ t, end: " " }));
      return { words: more().concat(more()), more, limitMs: seconds * 1000 };
    }
    return { words: toWords(lessonText(lesson, kind, size[step], WORDS.english_1k, LESSONS.slice(0, LESSONS.indexOf(lesson)))) };
  },

  /** A mixed round that leans on the lessons whose marks you miss or reach slowest. */
  reviewText(n) {
    const weak = weakest(Store.load("keys", {}), 3), whole = LESSONS.at(-1);
    const bag = LESSONS.slice(0, -1).flatMap((l) => {
      const own = weak.filter((r) => l.marks.test(r.ch)), score = own.length ? Math.max(...own.map((r) => r.score)) : 0.5;
      return Array(1 + Math.min(6, Math.round(score * 3))).fill(l);
    });
    const parts = Array.from({ length: Math.ceil(n / 6) }, (_, i) => i % 2 ? lessonText(pick(bag), "sentences", 1, WORDS.english_1k) : lessonText(pick(bag), "words", 6, WORDS.english_1k));
    return parts.flat().concat(lessonText(whole, "sentences", 1, WORDS.english_1k));
  },

  judge({ lesson, step, review }, t, r) {
    const marks = t.accuracyOn(lesson.marks), timed = !review && this.STEPS[step][0] === "test", target = timed ? this.target() : 0;
    const okAcc = r.acc >= this.ACC, okMarks = marks.acc >= this.MARKS, okSpeed = r.wpm >= target;
    const v = { okAcc, okMarks, okSpeed, target, acc: r.acc, marks: marks.acc, n: marks.n, missed: marks.missed, wpm: r.wpm, clean: okAcc && okMarks && okSpeed, runs: 1, run: 1 };
    v.passed = v.clean;
    if (review || Test.repeat) return { ...v, practice: true };
    const all = this.done(), rows = (all[lesson.id] ??= []), row = (rows[step] ??= { run: 0 });
    v.runs = this.level().runs;
    row.run = v.clean ? (row.run ?? 0) + 1 : 0;
    v.run = row.run;
    v.passed = v.clean && row.run >= v.runs;
    row.passed ||= v.passed;
    for (const [k, x] of [["acc", r.acc], ["marks", marks.acc], ["wpm", r.wpm]]) row[k] = Math.max(row[k] ?? 0, Math.round(x * 10) / 10);
    Store.save("course", all);
    return v;
  },

  report(v) {
    const line = (ok, text) => el("span" + (ok ? "" : ".miss"), {}, (ok ? "ok: " : "not yet: ") + text);
    return el("div.verdict", {},
      el("span", {}, v.practice ? "Practice round. It doesn't change your lesson progress." : v.passed ? "Step passed." : v.clean ? `Clean. Do it ${v.runs - v.run} more time in a row to pass.` : "Not passed yet. Slow down on the marks, then try again."),
      line(v.okAcc, `whole text ${fixed(v.acc, 1)}%, needs ${this.ACC}%`),
      v.n ? line(v.okMarks, `the marks alone ${fixed(v.marks, 1)}%, needs ${this.MARKS}%`) : null,
      v.target ? line(v.okSpeed, `speed ${fixed(v.wpm)} wpm, needs ${v.target}`) : null,
      v.missed.length ? el("span", {}, "missed: " + v.missed.slice(0, 8).map(([ch, n]) => `${ch} ${n}x`).join("   ")) : null);
  },

  /** A short drill made only of the marks just missed. */
  fix({ lesson }, v) {
    const src = drillSource(WORDS.english_1k, v.missed.slice(0, 4).map(([ch]) => ch));
    return toWords(Array.from({ length: 30 }, src).join(" ").split(" "));
  },

  start(lesson, step = 0) {
    Test.lesson = { lesson, step };
    go("test");
  },

  startReview() {
    Test.lesson = { lesson: LESSONS.at(-1), step: 0, review: true };
    go("test");
  },

  nextLabel({ step, review }) {
    if (review || Test.repeat) return review ? "Another round" : "Back to the step";
    return step < this.STEPS.length - 1 ? "Next step" : "Next lesson";
  },

  next() {
    const { lesson, step, review } = Test.lesson;
    if (review || Test.repeat) return Test.restart();
    if (step < this.STEPS.length - 1) return this.start(lesson, step + 1);
    const following = lesson.id === "personal" ? null : this.suggestion();
    if (following) return this.start(following, this.firstOpen(following));
    Test.lesson = null;
    go("lessons");
  },

  drawBar({ lesson, step, review }) {
    const kind = this.STEPS[step][0], target = this.target();
    $("#lessonbar").replaceChildren(
      el("h2", {}, review ? "Review: a mix that leans on your weakest marks" : `${lesson.title}, step ${step + 1} of ${this.STEPS.length}: ${this.STEPS[step][1]}`),
      el("p.note", {}, review ? "Do this on days without a new lesson. Every round is different."
        : kind === "test" ? `${this.level().seconds} seconds.${target ? ` Aim for ${target} wpm with clean marks.` : ""}` : kind === "sentences" ? lesson.use : lesson.tip));
  },

  passed(lesson) { return this.STEPS.map((_, i) => !!this.done()[lesson.id]?.[i]?.passed); },
  firstOpen(lesson) { return Math.max(0, this.passed(lesson).indexOf(false)); },

  draw() {
    const first = this.suggestion(), own = this.personal(), rate = first && this.missRate(first);
    fill($("#lessons"), 
      el("h1", {}, "Punctuation lessons"),
      el("p.note", { style: "margin-top:8px" }, `Each lesson has five steps and ends in a timed test. To pass a step you need ${this.ACC}% on the whole text and ${this.MARKS}% on the marks themselves. Finger hints assume a US keyboard.`),
      el("div.actions", {},
        el("button.btn", { onclick: () => (first ? this.start(first, this.firstOpen(first)) : this.start(LESSONS.at(-1), 4)) }, first ? `Next: ${first.title}` : "Take the last test again"),
        el("button.btn", { onclick: () => this.startReview() }, "Review my weak marks"),
        el("div.seg", { role: "group", "aria-label": "Lesson level" }, Object.keys(this.LEVELS).map((k) =>
          el("button", { "aria-pressed": String(settings.lessonLevel === k), onclick: () => { setSetting("lessonLevel", k); this.draw(); } }, k)))),
      rate ? el("p.note", { style: "margin-top:12px" }, `${first.title} comes next because you have missed about ${fixed(100 * rate)}% of those keys so far.`) : null,
      el("div.lessongrid", {}, (own ? [own, ...LESSONS] : LESSONS).map((l) => {
        const steps = this.passed(l), n = steps.filter(Boolean).length, wpm = this.done()[l.id]?.[4]?.wpm;
        return el("button.lesson", { onclick: () => (l === own ? this.startPersonal() : this.start(l, n === steps.length ? 4 : this.firstOpen(l))) },
          el("span.glyph", {}, l !== own && /^[a-z0-9-]{3,}$/i.test(l.keys) ? l.keys : [...l.keys].join(" ")), el("span", {}, l.title),
          el("small", {}, (n === steps.length ? "passed" : `${n} of ${steps.length} steps passed`) + (wpm ? `, best test ${fixed(wpm)} wpm` : "")),
          el("div.pips", {}, steps.map((on) => el("i", { className: on ? "on" : "" }))));
      })));
  },
};
