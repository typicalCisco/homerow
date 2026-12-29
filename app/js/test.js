// The typing page: builds a test, feeds keys to the engine, draws words, caret and result.
const Test = {
  t: null, started: 0, wpmTimer: 0, plan: null,
  repeat: null,     // {words, key, limitMs, more} to use again instead of generating new ones
  tried: {},        // best wpm on each lesson text since the app opened; lessons are not in the results
  lesson: null,     // {lesson, step} while in a lesson
  restarts: 0, wasted: 0, pace: 0, lockedUntil: 0,

  // --- setting up -------------------------------------------------------------
  build() {
    const s = settings, limit = /\d+/.exec(s.suddenDeath);
    const opts = { oneMistake: s.suddenDeath === "one mistake", minAcc: limit ? +limit[0] : 0, stopOnError: s.stopOnError, backspace: s.backspace, difficulty: s.difficulty };
    const list = WORDS[s.language] ?? WORDS.english_1k;
    const base = { opts, info: { mode: s.mode, mode2: "", language: s.language, punctuation: false, numbers: false } };
    const drawn = (src, n) => Array.from({ length: n }, src);
    if (this.lesson) {
      base.info = { ...base.info, mode: "lesson", mode2: this.lesson.lesson.title.toLowerCase(), language: "english" };
      return { ...base, opts: { backspace: "on" }, ...(this.repeat ?? Lessons.text(this.lesson)) };
    }
    if (this.repeat) return { ...base, ...this.repeat, info: { ...base.info, mode: "practice", mode2: "words" } };
    switch (s.mode) {
      case "time": case "words": {
        const src = s.weakKeys ? drillSource(list, this.weak(), s) : wordSource(list, s);
        if (s.weakKeys) base.info.weak = true;
        Object.assign(base.info, { mode2: String(s.mode === "time" ? s.time : s.words), punctuation: s.punctuation, numbers: s.numbers });
        if (s.mode === "words") return { ...base, words: toWords(drawn(src, s.words)) };
        const more = () => drawn(src, 60).map((t) => ({ t, end: " " }));
        return { ...base, words: more().concat(more()), more, limitMs: s.time * 1000 };
      }
      case "quote": {
        const [lo, hi] = { all: [0, 1e9], short: [0, 100], medium: [101, 300], long: [301, 600], epic: [601, 1e9] }[s.quote];
        const [text, source] = pick(QUOTES.filter((q) => q[0].length >= lo && q[0].length <= hi));
        Object.assign(base.info, { mode2: s.quote, language: "english" });
        return { ...base, words: parseText(text), source };
      }
      case "sentences": {
        const own = Store.load("sentences", []), all = Object.values(SENTENCES).flat().concat(own);
        const pool = s.topic === "mine" ? own : SENTENCES[s.topic] ?? all;
        Object.assign(base.info, { mode2: s.topic, language: "english" });
        return { ...base, words: parseText(sentenceText(pool.length ? pool : ["Choose \"add mine\" to write your own sentences here."], s.sentences)) };
      }
      case "daily": {
        const dose = Dose.next();
        Object.assign(base.info, { mode2: dose.topic, language: "english" });
        return { ...base, dose, words: parseText(dose.text) };
      }
      case "alphabet":
        // Each letter has to be right before the next one counts, so times are comparable.
        Object.assign(base.info, { mode2: s.alphabet, language: "english" });
        return { ...base, opts: { ...opts, stopOnError: "letter" }, words: alphabet(s.alphabet) };
      case "zen": return { ...base, zen: true, words: [] };
      case "code": {
        const kind = s.codeKind === "snippets" && !SNIPPETS[s.codeLang] ? "words" : s.codeKind;
        Object.assign(base.info, { mode2: kind, language: kind === "symbols" ? "symbols" : "code_" + s.codeLang });
        if (kind === "symbols") return { ...base, words: toWords(drawn(symbolSource(), 25)) };
        const words = kind === "snippets" ? parseText(pick(SNIPPETS[s.codeLang]), true)
          : toWords(drawn(wordSource(CODEWORDS[s.codeLang]), 30));
        return { ...base, words };
      }
      case "custom": {
        const c = customTexts().find((x) => x.id === s.customId) ?? customTexts()[0];
        let words = parseText(c.text, c.lines);
        if (c.shuffle) words = toWords(words.map((w) => w.t).sort(() => Math.random() - 0.5));
        base.info.mode2 = c.name;
        base.info.language = "own text";
        return { ...base, words };
      }
      case "drill": {
        const weak = this.weak();
        base.info.mode2 = weak.join("");
        return { ...base, words: toWords(drawn(drillSource(list, weak), 30).join(" ").split(" ")) };
      }
    }
  },

  weak() {
    const found = weakest(Store.load("keys", {})).filter((r) => r.score > 0.1).slice(0, 5).map((r) => r.ch);
    return found.length ? found : [..."qzxpb"];
  },

  /** Your best wpm on exactly this text, or 0 if you have not finished it before. */
  textBest() {
    const { key } = this.plan;
    return Math.max(this.tried[key] ?? 0, ...Store.results.rows.filter((r) => r.text === key).map((r) => r.wpm));
  },

  /** wpm of the second caret: your best on this text if you typed it before, or else
   *  from your results on this same kind of test. */
  paceWpm() {
    const s = settings;
    this.repeatPace = s.repeatPace && !this.plan.zen ? this.textBest() : 0;
    if (this.repeatPace) return this.repeatPace;
    if (s.pace === "off" || this.lesson || this.plan.zen) return 0;
    const rows = Store.results.rows, info = { difficulty: s.difficulty, ...this.plan.info };
    let same = rows.filter((r) => sameTest(r, info));
    if (same.length < 5) same = rows.filter((r) => r.mode === info.mode && r.mode2 === info.mode2);
    if (same.length < 5) same = rows.filter(isText);
    if (!same.length) return 0;
    if (s.pace === "best") return Math.max(...same.map((r) => r.wpm));
    return average(s.pace === "last 10" ? same.slice(0, 10) : same);
  },

  movePace(ms) {
    const at = this.pace ? paceAt(this.t.words, this.pace, ms) : null, node = at && this.nodes[at.w];
    $("#pace").hidden = !node;
    if (!node) return;
    const last = node.children[at.k - 1], next = node.children[at.k];
    const x = next ? next.offsetLeft : last.offsetLeft + last.offsetWidth;
    $("#pace").style.transform = `translate(${x - 1}px, ${node.offsetTop + settings.fontSize * 0.18}px)`;
  },

  runPace(t) {
    if (this.t !== t || t.done || !this.started) return;
    this.movePace(performance.now() - this.started);
    requestAnimationFrame(() => this.runPace(t));
  },

  /** Start over. keep: the same words come back. samePlan: the very same test, after sudden death. */
  restart({ keep = false, samePlan = false } = {}) {
    if (this.started && this.t && !this.t.done) {
      this.restarts++;
      this.wasted += (performance.now() - this.started) / 1000;
    }
    clearInterval(this.wpmTimer);
    if (!keep && !samePlan) this.repeat = null;
    this.started = 0;
    if (!samePlan) this.plan = this.build();
    if (!this.plan.words.length && !this.plan.zen) this.plan.words = toWords(["nothing", "to", "type"]);
    if (!this.plan.zen) this.plan.key ??= textKey(this.plan.words, this.plan.limitMs);
    this.pace = this.paceWpm();
    this.t = new TypingTest({ ...this.plan, words: this.plan.words.map((w) => ({ ...w })) });
    document.body.classList.remove("typing");
    $("#result").hidden = true;
    $("#typing").hidden = false;
    $("#live").textContent = "";
    this.drawConfig();
    this.drawWords();
    this.focus();
  },

  focus() {
    if (page !== "test" || document.querySelector("dialog[open]")) return;
    $("#input").focus({ preventScroll: true });
    $("#blur").hidden = true;
  },

  // --- typing -------------------------------------------------------------------
  key(ch, stamp) {
    const t = this.t;
    if (page !== "test" || !t || t.done || stamp < this.lockedUntil) return;
    if (!this.started) {
      if (ch === " " || ch === "\n") return;
      this.started = stamp;
      document.body.classList.add("typing");
      requestAnimationFrame(() => this.runPace(t));
      this.wpmTimer = setInterval(() => { t.tick(performance.now() - this.started); this.live(); if (t.done) this.finish(); }, 100);
    }
    const before = t.i, logged = t.log.length;
    t.input(ch, Math.max(0, stamp - this.started));
    if (t.log.length > logged) Sound.key(t.log.at(-1).ok);
    this.after(before);
  },

  back(whole) {
    const before = this.t.i;
    if (this.t.backspace(whole)) this.after(before);
  },

  after(before) {
    const t = this.t;
    while (this.nodes.length < t.words.length) this.addWord(this.nodes.length);
    if (t.zen) while (this.nodes.length > t.words.length) this.nodes.pop().remove();
    for (let w = Math.min(before, t.i); w <= Math.max(before, t.i); w++) if (this.nodes[w]) this.paint(w);
    this.moveCaret();
    if (t.done) this.finish();
  },

  // --- drawing ------------------------------------------------------------------
  drawWords() {
    const box = $("#words");
    this.nodes = [];
    box.replaceChildren($("#caret"), $("#pace"));
    $("#pace").hidden = true;
    box.style.transform = "";
    box.classList.toggle("blind", settings.blind);
    this.t.words.forEach((_, i) => this.addWord(i));
    const multiline = this.t.words.some((w) => w.end === "\n");
    const lines = multiline ? 9 : 3;
    $("#viewport").style.maxHeight = `calc(${lines} * 1.55em + ${lines * 2}px)`;
    $("#viewport").style.minHeight = this.t.zen ? "calc(3 * 1.55em)" : "";
    const showKeys = settings.keyboard === "always" || (settings.keyboard === "lessons" && !!this.lesson);
    $("#keys").hidden = !showKeys;
    const caret = $("#caret");
    caret.className = settings.caret;
    this.moveCaret();
    requestAnimationFrame(() => caret.classList.toggle("smooth", settings.smoothCaret));
  },

  addWord(i) {
    const w = this.t.words[i], node = el("span.w");
    if (w.pre) node.style.marginLeft = w.pre * 0.6 + "em";
    this.nodes[i] = node;
    this.paint(i);
    $("#words").append(node, " ");
    if (w.end === "\n") $("#words").append(el("br"));
  },

  paint(i) {
    const { t, end } = this.t.words[i], got = this.t.typed[i] ?? "", node = this.nodes[i];
    const kids = [];
    for (let k = 0; k < Math.max(t.length, got.length); k++) {
      const cls = k >= got.length ? "" : k >= t.length ? "ex" : got[k] === t[k] ? "ok" : "no";
      kids.push(el("b", { className: cls }, t[k] ?? got[k]));
    }
    if (end === "\n" && !this.t.zen) kids.push(el("b.nl", {}, "↵"));
    node.replaceChildren(...kids);
    node.classList.toggle("bad", i < this.t.i && got !== t);
  },

  moveCaret() {
    const t = this.t, node = this.nodes[t.i], n = t.cur.length;
    const at = node.children[n], last = node.children[n - 1];
    const x = at ? at.offsetLeft : last ? last.offsetLeft + last.offsetWidth : node.offsetLeft;
    const lineH = parseFloat(getComputedStyle($("#viewport")).lineHeight) + 2;
    $("#caret").style.transform = `translate(${x - 1}px, ${node.offsetTop + settings.fontSize * 0.18}px)`;
    // Keep the current line second from the top, so the next line is always in view.
    const top = Math.max(0, node.offsetTop - lineH * (t.words.some((w) => w.end === "\n") ? 3 : 1));
    $("#words").style.transform = `translateY(${-top}px)`;
    if (!$("#keys").hidden) hintKey($("#keys"), t.zen ? null : t.word.t[n] ?? (t.word.end || null));
  },

  live() {
    const t = this.t, ms = performance.now() - this.started;
    const bits = [t.limitMs ? String(Math.max(0, Math.ceil((t.limitMs - ms) / 1000)))
      : t.zen ? String(t.i) : `${t.i}/${t.words.length}`];
    if (ms > 1000 && (settings.liveWpm || settings.liveAcc)) {
      if (settings.liveWpm) bits.push(`${fixed(t.speed(ms).wpm)} wpm`);
      if (settings.liveAcc) bits.push(`${fixed(t.accuracy())}%`);
    }
    $("#live").textContent = bits.join("   ");
  },

  // --- finishing ------------------------------------------------------------------
  async finish() {
    if (this.finished === this.t) return;
    const t = (this.finished = this.t), plan = this.plan;
    clearInterval(this.wpmTimer);
    document.body.classList.remove("typing");
    if (!t.zen && t.log.length > 3) {
      Store.save("keys", learnKeys(Store.load("keys", {}), t.log));
      Store.save("pairs", learnPairs(Store.load("pairs", {}), t.log));
      if (timesWords(plan.info)) Store.save("speeds", learnSpeeds(Store.load("speeds", {}), t.log, t.words, Date.now()));
    }
    if (t.failed === "mistake" || t.failed === "accuracy") {
      const last = t.log.at(-1);
      toast(t.failed === "mistake" ? `Reset: "${last.got.trim() || "space"}" instead of "${last.exp.trim() || "space"}".`
        : `Reset: accuracy fell to ${fixed(t.accuracy(), 1)}%.`);
      this.restarts++;
      this.wasted += t.endMs / 1000;
      this.lockedUntil = performance.now() + 500; // keys already on their way should not start the next try
      return this.restart({ samePlan: true });
    }
    const r = t.result(), lesson = this.lesson;
    this.endedAt = performance.now();
    const real = !t.failed && r.duration >= 1 && r.acc >= 40 && r.wpm > 0;
    const before = Awards.look();
    let verdict = null, best = null, bestTime = null, isBest = false;
    const textBest = t.zen ? 0 : this.textBest();
    if (real) {
      if (plan.dose && !this.repeat) Dose.record(plan.dose);
      if (lesson) {
        verdict = Lessons.judge(lesson, t, r);
        Awards.lessonToday();
        this.tried[plan.key] = Math.max(textBest, r.wpm);
      }
      else {
        const row = { id: crypto.randomUUID?.() ?? `hr-${Date.now()}`, at: Date.now(), wpm: +r.wpm.toFixed(2), raw: +r.raw.toFixed(2),
          ...(t.zen ? {} : { firstTry: +r.firstTry.toFixed(2) }),
          acc: +r.acc.toFixed(2), consistency: +r.consistency.toFixed(2), chars: r.chars, duration: +r.duration.toFixed(2),
          restarts: this.restarts, wasted: +this.wasted.toFixed(2), difficulty: settings.difficulty, source: "homerow", session: Store.sessions.current().name, ...plan.info, ...(t.zen ? {} : { text: plan.key }), ...(plan.dose ? { dose: plan.dose.id } : {}) };
        this.restarts = 0;
        this.wasted = 0;
        try {
          const same = (await Store.results.all()).filter((x) => sameTest(x, row));
          best = same.length ? Math.max(...same.map((x) => x.wpm)) : null;
          if (row.mode === "alphabet" && same.length) bestTime = Math.min(...same.map((x) => x.duration));
          isBest = ["time", "words", "alphabet"].includes(row.mode) && (best === null || row.wpm > best);
          await Store.results.put([row]);
          drawBadge();
        } catch { toast("This result could not be saved. The disk may be full."); }
      }
    }
    if (this.t === t) this.drawResult(r, { real, best, bestTime, isBest, textBest, plan, lesson, verdict, won: newSteps(before, Awards.look()) });
  },

  drawResult(r, { real, best, bestTime, isBest, textBest, plan, lesson, verdict, won }) {
    const t = this.t, missed = t.zen ? [] : t.missedWords();
    const fact = (name, value, plain) => el("div", {}, el("dt", {}, name), el("dd" + (plain ? ".plain" : ""), {}, value));
    const passed = !!verdict?.passed;
    const s = r.series, top = real && !t.zen && timesWords(plan.info) ? highlights(t.log, t.words) : {};
    const why = t.failed ? `Stopped: ${t.failed} difficulty ends the test on ${t.failed === "master" ? "any mistake" : "a wrong word"}.`
      : !real ? "Too short or too inaccurate to count, so it was not saved." : null;
    const again = (fn, label, key) => el("button.btn", { onclick: fn }, label, key ? el("span", {}, " ", el("kbd", {}, key)) : null);
    const next = lesson
      ? (passed ? again(() => Lessons.next(), Lessons.nextLabel(lesson), "enter") : again(() => this.restart(), "Try again", "enter"))
      : again(() => this.restart(), plan.dose && settings.mode === "daily" ? "Another dose" : "Next test", "enter");
    $("#typing").hidden = true;
    $("#result").hidden = false;
    if (plan.dose) this.drawConfig();
    fill($("#result"), Awards.banner(won),
      el("div.resgrid", {},
        el("dl.big", {},
          el("div", {}, el("dt", {}, "wpm"), el("dd", {}, fixed(r.wpm))),
          el("div", {}, el("dt", {}, "acc"), el("dd", {}, fixed(Math.floor(r.acc)) + "%"))),
        s.length ? lineChart({
          lines: [{ name: "speed in that second", color: "var(--sub)", values: s.map((p) => p.raw) },
            { name: "wpm so far", color: "var(--main)", width: 3, values: s.map((p) => p.wpm) }],
          labels: s.map((p) => fixed(p.t, p.t % 1 ? 1 : 0)), marks: s.flatMap((p, i) => (p.errors ? [i] : [])),
          tip: (i) => `${s[i].words.length ? shorten(s[i].words.join(" ")) + "\n" : ""}wpm ${fixed(s[i].wpm)}\nin that second ${fixed(s[i].raw)}\nmistakes ${s[i].errors}`,
        }) : el("div")),
      el("dl.facts", {},
        fact("test", `${plan.info.mode} ${plan.info.mode2}`, true),
        t.zen ? null : el("div", { title: FIRST_TRY }, el("dt", {}, "first-try wpm"), el("dd", {}, fixed(r.firstTry))), fact("raw", fixed(r.raw)),
        fact("characters", r.chars.join("/")), fact("consistency", fixed(r.consistency) + "%"), fact("time", fixed(r.duration, plan.info.mode === "alphabet" ? 2 : 1) + "s"),
        bestTime !== null ? fact("previous best", fixed(bestTime, 2) + "s") : best !== null && plan.info.mode !== "practice" ? fact("previous best", fixed(best, 1)) : null,
        textBest ? fact("best on this text before", fixed(textBest, 1)) : null,
        top.word ? fact("fastest word", `${top.word.text} (${fixed(top.word.wpm)} wpm)`, true) : null,
        top.run ? fact("fastest three in a row", `${top.run.text} (${fixed(top.run.wpm)} wpm)`, true) : null,
        plan.source ? fact("from", plan.source, true) : null),
      isBest ? el("p", {}, el("span.badge", {}, "new personal best")) : real && textBest && r.wpm > textBest ? el("p", {}, el("span.badge", {}, "new best on this text")) : null,
      verdict ? Lessons.report(verdict) : null,
      plan.dose ? el("div.verdict", {}, el("h2", {}, plan.dose.title), el("p.note", {}, plan.dose.text), el("p", {}, Dose.message())) : null,
      why ? el("p.note", {}, why) : null,
      el("div.actions", {}, next,
        t.zen ? null : again(() => this.again(t.words, plan), "Repeat same text"),
        missed.length && !lesson ? again(() => this.again(toWords(Array.from({ length: 24 }, (_, i) => missed[i % missed.length]).sort(() => Math.random() - 0.5))), `Practise ${missed.length} missed`) : null,
        verdict?.missed.length ? again(() => this.again(Lessons.fix(lesson, verdict)), "Drill what I missed")
          : verdict?.groups?.length > 4 ? again(() => this.again(Lessons.fix(lesson, verdict)), "Drill my slowest groups") : null,
        lesson ? again(() => { this.lesson = null; go("lessons"); }, "All lessons") : null,
        plan.dose ? again(() => go("doses"), "Your doses") : null));
  },

  /** Type these words next. from: the test they came from, to repeat it with its time limit. */
  again(words, { key, limitMs, more, dose } = {}) { this.repeat = { words, key, limitMs, more, dose }; this.restart({ keep: true }); },

  // --- the bar above the test ----------------------------------------------------
  drawConfig() {
    const s = settings, bar = $("#config"), L = this.lesson;
    bar.hidden = !!L;
    $("#lessonbar").hidden = !L;
    $("#zenhint").hidden = s.mode !== "zen" || !!L;
    const langModes = ["time", "words", "drill"].includes(s.mode) && !L && !this.repeat;
    $("#lang").textContent = langModes ? listName(s.language) : this.repeat && !L ? "practice" : "";
    $("#lang").hidden = !$("#lang").textContent;
    const rules = L ? [] : [this.plan.dose ? this.plan.dose.title.toLowerCase() : "", this.pace ? `pace ${fixed(this.pace)}${this.repeatPace ? " (your best on this text)" : ""}` : "", s.suddenDeath !== "off" && !this.plan.zen ? `resets on ${s.suddenDeath.replace("below", "accuracy below")}` : "",
      s.weakKeys && ["time", "words"].includes(s.mode) ? `weak keys ${this.weak().join(" ")}` : ""].filter(Boolean);
    $("#rules").textContent = rules.join(", ");
    if (L) return Lessons.drawBar(L);
    const b = (label, on, run) => el("button", { onclick: run, "aria-pressed": String(on) }, label);
    const choose = (key, xs) => xs.map((x) => b(String(x), s[key] === x, () => setSetting(key, x)));
    const amount = (key, xs, max) => [...choose(key, xs), b(xs.includes(s[key]) ? "other" : `other: ${s[key]}`, !xs.includes(s[key]), () => askNumber(key, max))];
    const extra = {
      time: () => amount("time", [15, 30, 60, 120], 3600),
      words: () => amount("words", [10, 25, 50, 100], 2000),
      quote: () => choose("quote", ["all", "short", "medium", "long", "epic"]),
      alphabet: () => choose("alphabet", ALPHABETS),
      sentences: () => [...["all", ...Object.keys(SENTENCES), "mine"].map((x) => b(x, s.topic === x, () => setSetting("topic", x))),
        b("add mine", false, () => editSentences()), ...choose("sentences", [3, 5, 10])],
      daily: () => [
        el("select", { "aria-label": "Topic", onchange: (e) => setSetting("doseTopic", e.target.value) },
          Object.entries(TOPICS).map(([k, name]) => el("option", { value: k, selected: k === s.doseTopic }, name))),
        el("span", { style: "padding:4px 8px;color:var(--dim)" }, Dose.status())],
      zen: () => [],
      code: () => [
        el("select", { "aria-label": "Code language", onchange: (e) => setSetting("codeLang", e.target.value) },
          Object.keys(CODEWORDS).map((k) => el("option", { value: k, selected: k === s.codeLang }, k))),
        ...choose("codeKind", [...(SNIPPETS[s.codeLang] ? ["snippets"] : []), "words", "symbols"])],
      custom: () => [
        el("select", { "aria-label": "Your texts", onchange: (e) => setSetting("customId", e.target.value) },
          customTexts().map((c) => el("option", { value: c.id, selected: c.id === s.customId }, c.name))),
        b("edit", false, () => editText(customTexts().find((c) => c.id === s.customId))), b("add new", false, () => editText())],
      drill: () => [el("span", { style: "padding:4px 8px;color:var(--dim)" }, "weak keys: ", el("span", { style: "color:var(--main)" }, this.weak().join(" ")))],
    }[s.mode]();
    bar.replaceChildren(...[
      ["time", "words"].includes(s.mode) ? el("div", {}, b("punctuation", s.punctuation, () => setSetting("punctuation", !s.punctuation)), b("numbers", s.numbers, () => setSetting("numbers", !s.numbers)), b("weak keys", s.weakKeys, () => setSetting("weakKeys", !s.weakKeys))) : null,
      el("div", {}, MODES.map((m) => b(m === "daily" && !Dose.doneToday() ? "daily \u2022" : m, s.mode === m, () => setMode(m)))),
      extra.length ? el("div", {}, extra) : null,
    ].filter(Boolean));
  },
};

const sameTest = (a, b) => ["mode", "mode2", "punctuation", "numbers"].every((k) => a[k] === b[k]) &&
  a.language === b.language && !!a.weak === !!b.weak && (a.difficulty ?? "normal") === (b.difficulty ?? "normal");

/** Ordinary text, so its speed can be compared: not alphabet runs, zen or repeated practice. */
const shorten = (s, n = 60) => (s.length > n ? s.slice(0, n - 1) + "…" : s);
const isText = (r) => ["time", "words", "quote", "sentences", "daily"].includes(r.mode);
/** Tests whose words count towards your fastest: repeated texts, lessons and the alphabet do not. */
const timesWords = (r) => isText(r) || ["custom", "drill", "code"].includes(r.mode);
const average = (rows) => rows.reduce((a, r) => a + r.wpm, 0) / rows.length;

function setMode(mode) {
  if (mode === "custom" && !Store.load("texts", []).length) settings.customId = customTexts()[0].id;
  Test.lesson = null;
  if (page !== "test") { settings.mode = mode; Store.saveSettings(); go("test"); } else setSetting("mode", mode);
}

// --- your own texts -------------------------------------------------------------
function customTexts() {
  const own = Store.load("texts", []);
  return own.length ? own : [{ id: "sample", name: "sample", lines: false, shuffle: false,
    text: "This is a sample. Choose \"add new\" to paste your own notes, or load a text file." }];
}

function editText(existing) {
  const box = $("#textbox"), c = existing && existing.id !== "sample" ? existing : null;
  const name = el("input.field", { type: "text", value: c?.name ?? "", placeholder: "Name, such as biology notes", "aria-label": "Name", required: true });
  const text = el("textarea", { value: c?.text ?? "", placeholder: "Paste your text here", "aria-label": "Text", required: true, spellcheck: false });
  const check = (label, on) => { const i = el("input", { type: "checkbox", checked: on }); return [i, el("label", {}, i, " " + label)]; };
  const [lines, linesL] = check("Keep line breaks (type Enter at each one)", c?.lines ?? false);
  const [shuffle, shuffleL] = check("Shuffle the words", c?.shuffle ?? false);
  const keep = (texts, id) => { Store.save("texts", texts); box.close(); setSetting("customId", id); };
  box.replaceChildren(el("form", { onsubmit: (e) => {
    e.preventDefault();
    const row = { id: c?.id ?? "t" + Date.now(), name: name.value.trim(), text: text.value, lines: lines.checked && !shuffle.checked, shuffle: shuffle.checked };
    if (!parseText(row.text).length) return toast("Add some text first.");
    const own = Store.load("texts", []);
    keep(c ? own.map((x) => (x.id === c.id ? row : x)) : [...own, row], row.id);
  } }, el("h2", {}, c ? "Edit text" : "Add your own text"), name, text, linesL, shuffleL,
    el("div.actions", { style: "margin:0" }, el("button.btn", {}, "Save"),
      el("button.btn", { type: "button", onclick: () => pickFile(".txt,.md,text/*", (body, file) => { text.value = body; name.value ||= file.replace(/\.\w+$/, ""); }) }, "Load a file"),
      c ? el("button.btn", { type: "button", onclick: () => { const own = Store.load("texts", []).filter((x) => x.id !== c.id); keep(own, own[0]?.id ?? "sample"); } }, "Delete") : null,
      el("button", { type: "button", onclick: () => box.close() }, "Cancel"))));
  box.showModal();
}

/** Your own practice sentences, one on each line. */
function editSentences() {
  const box = $("#textbox"), text = el("textarea", { value: Store.load("sentences", []).join("\n"), "aria-label": "Your sentences", spellcheck: false,
    placeholder: "One sentence on each line. Write things you really type, such as project updates, notes or messages." });
  box.replaceChildren(el("form", { onsubmit: (e) => {
    e.preventDefault();
    Store.save("sentences", text.value.split("\n").map((x) => plain(x).trim().replace(/\s+/g, " ")).filter(Boolean));
    box.close();
    setSetting("topic", "mine");
  } }, el("h2", {}, "Your sentences"), text, el("div.actions", { style: "margin:0" }, el("button.btn", {}, "Save"),
    el("button.btn", { type: "button", onclick: () => pickFile(".txt,.md,text/*", (body) => { text.value = (text.value.trim() + "\n" + body).trim(); }) }, "Load a file"),
    el("button", { type: "button", onclick: () => box.close() }, "Cancel"))));
  box.showModal();
}

function askNumber(key, max) {
  const box = $("#textbox");
  const n = el("input.field", { type: "number", min: 1, max, value: settings[key], required: true, "aria-label": key });
  box.replaceChildren(el("form", { onsubmit: (e) => { e.preventDefault(); box.close(); setSetting(key, Math.round(n.valueAsNumber)); } },
    el("h2", {}, key === "time" ? "Seconds" : "Number of words"), n, el("div.actions", { style: "margin:0" }, el("button.btn", {}, "Set"))));
  box.showModal();
  n.select();
}
$("#textbox").onclose = () => Test.focus();

// --- sound ------------------------------------------------------------------------
const Sound = {
  ctx: null,
  key(ok) {
    if (settings.sound === "off") return;
    const c = (this.ctx ??= new AudioContext()), now = c.currentTime;
    const osc = c.createOscillator(), gain = c.createGain();
    const soft = settings.sound === "soft";
    osc.type = soft ? "sine" : "square";
    osc.frequency.value = ok ? (soft ? 420 : 1500) + Math.random() * 80 : 160;
    gain.gain.setValueAtTime(soft ? 0.12 : 0.05, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + (ok ? 0.04 : 0.12));
    osc.connect(gain).connect(c.destination);
    osc.start(now);
    osc.stop(now + 0.13);
  },
};
