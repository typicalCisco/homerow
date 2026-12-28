// The typing test itself: no DOM and no clock of its own, so it can be tested in Node.
// A word is {t: text, end: " " | "\n" | "", pre: indent}. Times are ms since the first key.
(function (root) {
  const MAX_EXTRA = 12;

  class TypingTest {
    constructor({ words, limitMs = 0, more = null, zen = false, opts = {} }) {
      this.words = words;
      this.limitMs = limitMs;
      this.more = more; // called for extra words in endless (timed) tests
      this.zen = zen;
      this.opts = opts; // {stopOnError, backspace, difficulty}
      this.i = 0;
      this.typed = [""];
      this.log = []; // {ms, exp, got, ok}
      this.snaps = []; // net wpm at the end of each full second
      this.done = false;
      this.failed = null;
      this.endMs = 0;
      if (zen) this.words = [{ t: "", end: " " }];
    }

    get word() { return this.words[this.i]; }
    get cur() { return this.typed[this.i]; }

    /** Feed one character. Returns true if it changed anything. */
    input(ch, ms) {
      const logged = this.log.length, changed = this.#type(ch, ms);
      if (this.log.length > logged) this.#gate(ms);
      return changed;
    }

    /** Sudden death: one mistake, or accuracy under a limit once there are enough keys to judge. */
    #gate(ms) {
      const { oneMistake, minAcc } = this.opts;
      if (this.zen || this.failed) return;
      if (oneMistake && !this.log.at(-1).ok) this.failed = "mistake";
      else if (minAcc && (this.done || this.log.length >= 25) && this.accuracy() < minAcc) this.failed = "accuracy";
      if (this.failed) this.finish(ms);
    }

    #type(ch, ms) {
      if (this.done) return false;
      if (this.limitMs && ms >= this.limitMs) { this.finish(this.limitMs); return false; }
      this.#snap(ms);
      if (this.zen) return this.#zenInput(ch, ms);
      return ch === " " || ch === "\n" ? this.#separator(ch, ms) : this.#letter(ch, ms);
    }

    #zenInput(ch, ms) {
      if (ch === " " || ch === "\n") {
        if (!this.cur) return false;
        this.word.end = ch;
        this.words.push({ t: "", end: " " });
        this.typed.push("");
        this.i++;
      } else {
        this.word.t += ch;
        this.typed[this.i] += ch;
      }
      this.log.push({ ms, exp: ch, got: ch, ok: true });
      return true;
    }

    #letter(ch, ms) {
      const exp = this.word.t[this.cur.length] ?? this.word.end;
      const ok = ch === exp;
      if (this.cur.length >= this.word.t.length + MAX_EXTRA) return false;
      this.log.push({ ms, exp, got: ch, ok });
      if (!ok && this.opts.difficulty === "master") return this.#fail(ms);
      if (!ok && this.opts.stopOnError === "letter") return true;
      this.typed[this.i] += ch;
      if (this.#last() && this.cur === this.word.t) this.finish(ms);
      return true;
    }

    #separator(ch, ms) {
      if (!this.cur) return false; // a stray space before a word is ignored
      const complete = this.cur === this.word.t;
      const wanted = this.word.end || " ";
      const exp = this.cur.length < this.word.t.length ? this.word.t[this.cur.length] : wanted;
      const ok = complete && ch === wanted;
      this.log.push({ ms, exp, got: ch, ok });
      if (!ok && this.opts.difficulty === "master") return this.#fail(ms);
      // Enter and space are not interchangeable: code and line breaks need the right one.
      if (ch !== wanted) return true;
      if (!complete && this.opts.stopOnError && this.opts.stopOnError !== "off") return true;
      if (!complete && this.opts.difficulty === "expert") return this.#fail(ms);
      if (this.#last()) { this.finish(ms); return true; }
      this.i++;
      this.typed.push("");
      if (this.more && this.words.length - this.i < 60) this.words.push(...this.more());
      return true;
    }

    /** Delete one character, or the whole word. Steps back only into a word with a mistake. */
    backspace(whole = false) {
      if (this.done || this.opts.backspace === "off") return false;
      if (!this.cur) {
        if (!this.i) return false;
        if (!this.zen && this.typed[this.i - 1] === this.words[this.i - 1].t) return false;
        this.typed.pop();
        if (this.zen) this.words.pop();
        this.i--;
        if (whole) this.typed[this.i] = "";
      } else {
        this.typed[this.i] = whole ? "" : this.cur.slice(0, -1);
      }
      if (this.zen) this.word.t = this.cur;
      return true;
    }

    /** Move the clock on without a key. */
    tick(ms) {
      if (this.done) return;
      if (this.limitMs && ms >= this.limitMs) this.finish(this.limitMs);
      else this.#snap(ms);
    }

    finish(ms) {
      if (this.done) return;
      this.#snap(ms);
      this.done = true;
      this.endMs = ms;
    }

    #fail(ms) {
      this.failed = this.opts.difficulty;
      this.finish(ms);
      return true;
    }

    #last() { return !this.more && this.i === this.words.length - 1; }

    #snap(ms) {
      while ((this.snaps.length + 1) * 1000 <= ms) {
        this.snaps.push(this.speed((this.snaps.length + 1) * 1000).wpm);
      }
    }

    /** Correct, incorrect, extra and missed characters. */
    chars() {
      const c = { correct: 0, incorrect: 0, extra: 0, missed: 0, net: 0, seps: 0 };
      for (let w = 0; w <= this.i; w++) {
        const { t, end } = this.words[w], got = this.typed[w], active = w === this.i;
        for (let k = 0; k < Math.max(t.length, got.length); k++) {
          if (k >= got.length) { if (!active) c.missed++; }
          else if (k >= t.length) c.extra++;
          else if (got[k] === t[k]) c.correct++;
          else c.incorrect++;
        }
        if (!active) c.seps++;
        // Only fully correct words count to wpm; the unfinished one counts if right so far.
        if (active ? t.startsWith(got) : got === t) c.net += got.length + (active || !end ? 0 : 1);
      }
      return c;
    }

    speed(ms) {
      const min = Math.max(ms, 1) / 60000, c = this.chars();
      return { wpm: c.net / 5 / min, raw: (c.correct + c.incorrect + c.extra + c.seps) / 5 / min, chars: c };
    }

    accuracy() {
      if (!this.log.length) return 100;
      return (100 * this.log.filter((k) => k.ok).length) / this.log.length;
    }

    /** Accuracy on some characters only, with the ones missed: {n, acc, missed: [[ch, times]]}. */
    accuracyOn(marks) {
      const hits = this.log.filter((k) => k.exp && !/\s/.test(k.exp) && marks.test(k.exp)), missed = {};
      for (const k of hits) if (!k.ok) missed[k.exp] = (missed[k.exp] ?? 0) + 1;
      const bad = hits.filter((k) => !k.ok).length;
      return { n: hits.length, acc: hits.length ? 100 - (100 * bad) / hits.length : 100, missed: Object.entries(missed).sort((a, b) => b[1] - a[1]) };
    }

    result() {
      const { wpm, raw, chars } = this.speed(this.endMs);
      const perSec = this.perSecond();
      return {
        wpm, raw, acc: this.accuracy(),
        consistency: consistency(perSec.map((s) => s.raw)),
        chars: [chars.correct + chars.seps, chars.incorrect, chars.extra, chars.missed],
        duration: this.endMs / 1000,
        series: perSec,
      };
    }

    perSecond() {
      const total = this.endMs / 1000, out = [];
      for (let s = 0; s < total; s++) {
        const span = Math.min(1, total - s);
        if (span < 0.5 && s) break; // too short a tail to give a fair speed
        const keys = this.log.filter((k) => k.ms >= s * 1000 && k.ms < (s + span) * 1000 + (s + span >= total ? 1 : 0));
        out.push({
          t: s + span,
          raw: (keys.length * 12) / span,
          wpm: this.snaps[s] ?? this.speed(this.endMs).wpm,
          errors: keys.filter((k) => !k.ok).length,
        });
      }
      return out;
    }

    missedWords() {
      const seen = new Set();
      for (let w = 0; w < this.i; w++) if (this.typed[w] !== this.words[w].t) seen.add(this.words[w].t);
      return [...seen];
    }
  }

  /** 100 is perfectly even typing. Uses the spread of per-second speed relative to its mean. */
  function consistency(xs) {
    if (xs.length < 2) return 100;
    const mean = xs.reduce((a, b) => a + b, 0) / xs.length;
    if (!mean) return 0;
    const cv = Math.sqrt(xs.reduce((a, x) => a + (x - mean) ** 2, 0) / xs.length) / mean;
    return 100 * (1 - Math.tanh(cv + cv ** 3 / 3 + cv ** 5 / 5));
  }

  /** Where in the text someone typing at `wpm` would be after `ms`: {w, k} or null past the end. */
  function paceAt(words, wpm, ms) {
    let left = (wpm * 5 * ms) / 60000;
    for (let w = 0; w < words.length; w++) {
      if (left <= words[w].t.length) return { w, k: Math.floor(left) };
      left -= words[w].t.length + 1;
      if (left < 0) return { w, k: words[w].t.length };
    }
    return null;
  }

  // --- key statistics -------------------------------------------------------
  // stats[char] = {n, miss, ms, timed}. Old tests fade, so the drill follows you as you improve.

  function learnKeys(stats, log) {
    for (const s of Object.values(stats)) for (const f in s) s[f] *= 0.985;
    let prev = null;
    for (const k of log) {
      if (k.exp && k.exp !== " " && k.exp !== "\n") {
        const s = (stats[k.exp] ??= { n: 0, miss: 0, ms: 0, timed: 0 });
        s.n++;
        if (!k.ok) s.miss++;
        else if (prev !== null && k.ms - prev < 1500) { s.ms += k.ms - prev; s.timed++; }
      }
      prev = k.ms;
    }
    return stats;
  }

  /** pairs["th"] = {n, ms}: the time from the first key to the second, when both were right. */
  function learnPairs(pairs, log) {
    for (const p of Object.values(pairs)) { p.n *= 0.985; p.ms *= 0.985; }
    for (let i = 1; i < log.length; i++) {
      const a = log[i - 1], b = log[i], gap = b.ms - a.ms;
      if (!a.ok || !b.ok || gap >= 1500 || /\s/.test(a.got + b.got)) continue;
      const p = (pairs[a.got + b.got] ??= { n: 0, ms: 0 });
      p.n++;
      p.ms += gap;
    }
    return pairs;
  }

  const slowestPairs = (pairs, minSeen = 4) => Object.entries(pairs).filter(([, p]) => p.n >= minSeen)
    .map(([pair, p]) => ({ pair, avg: p.ms / p.n })).sort((a, b) => b.avg - a.avg);

  /** Characters from weakest to strongest: errors weigh most, then slowness. */
  function weakest(stats, minSeen = 6) {
    const rows = Object.entries(stats).filter(([, s]) => s.n >= minSeen)
      .map(([ch, s]) => ({ ch, miss: s.miss / s.n, avg: s.timed > 1 ? s.ms / s.timed : null }));
    const times = rows.map((r) => r.avg).filter((x) => x !== null).sort((a, b) => a - b);
    const mid = times[times.length >> 1] || 1;
    for (const r of rows) r.score = r.miss * 5 + Math.max(0, (r.avg ?? mid) / mid - 1);
    return rows.sort((a, b) => b.score - a.score);
  }

  const api = { TypingTest, consistency, paceAt, learnKeys, learnPairs, slowestPairs, weakest };
  if (typeof module !== "undefined") module.exports = api;
  else Object.assign(root, api);
})(globalThis);
