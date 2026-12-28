// Turns settings into the words of a test.
(function (root) {
  const rnd = (n) => Math.floor(Math.random() * n);
  const pick = (xs) => xs[rnd(xs.length)];
  const cap = (w) => w.charAt(0).toUpperCase() + w.slice(1);

  /** Typographic characters that have no key of their own become the ones that do. */
  const plain = (s) => s.replace(/[‘’‛]/g, "'").replace(/[“”„]/g, '"').replace(/…/g, "...")
    .replace(/[–—]/g, "-").replace(/[\u00a0\u2009\u202f]/g, " ").replace(/[\u200b\ufeff\u00ad]/g, "");

  const toWords = (list) => list.map((t, i) => ({ t, end: i === list.length - 1 ? "" : " " }));

  /** Text to words. With keepLines, each line ends in Enter and its indent is filled in. */
  function parseText(text, keepLines) {
    text = plain(text).replace(/\t/g, "  ");
    if (!keepLines) return toWords(text.split(/\s+/).filter(Boolean));
    const out = [];
    for (const line of text.split(/\r?\n/)) {
      const parts = line.trim().split(/\s+/).filter(Boolean);
      parts.forEach((t, i) => out.push({
        t, end: i === parts.length - 1 ? "\n" : " ", pre: i ? 0 : line.length - line.trimStart().length,
      }));
    }
    if (out.length) out[out.length - 1].end = "";
    return out;
  }

  function number() {
    return String(rnd(9) + 1) + Array.from({ length: rnd(4) }, () => rnd(10)).join("");
  }

  /** An endless source of words from a list, with optional numbers and punctuation. */
  function wordSource(list, { punctuation = false, numbers = false, shaped = true } = {}) {
    let prev = "", before = "", sentenceStart = true, sinceStop = 0;
    return () => {
      let w = pick(list);
      for (let i = 0; i < 20 && (w === prev || w === before) && list.length > 2; i++) w = pick(list);
      before = prev; prev = w;
      if (numbers && Math.random() < 0.1) w = number();
      if (!punctuation || !shaped) return w;
      if (sentenceStart) { w = cap(w); sentenceStart = false; sinceStop = 0; }
      sinceStop++;
      const r = Math.random();
      if (sinceStop > 3 && r < 0.12) {
        sentenceStart = true;
        return w + (Math.random() < 0.8 ? "." : pick(["?", "!"]));
      }
      if (r < 0.22) return w + ",";
      if (r < 0.245) return `"${w}"`;
      if (r < 0.265) return `'${w}'`;
      if (r < 0.285) return `(${w})`;
      if (r < 0.300) return w + ":";
      if (r < 0.315) return w + ";";
      if (r < 0.335) return `${w}-${pick(list)}`;
      return w;
    };
  }

  /** Words that lean on the given characters; marks and digits are attached to words. */
  function drillSource(list, chars, opts = {}) {
    const letters = chars.filter((c) => /\p{L}/u.test(c));
    const marks = chars.filter((c) => !/\p{L}/u.test(c));
    const low = [...new Set(letters.map((c) => c.toLowerCase()))];
    const upper = letters.filter((c) => c !== c.toLowerCase());
    const hit = list.map((w) => [w, low.filter((c) => w.toLowerCase().includes(c)).length])
      .filter(([, n]) => n).flatMap(([w, n]) => Array(n * n).fill(w));
    const pool = hit.length ? hit : list;
    const pairs = { "(": ")", "[": "]", "{": "}", "<": ">", '"': '"', "'": "'", "`": "`" };
    const openers = { ")": "(", "]": "[", "}": "{", ">": "<" };
    const next = wordSource(pool, opts);
    return () => {
      let w = Math.random() < 0.15 ? pick(list) : next();
      if (upper.length && Math.random() < 0.5) {
        const u = pick(upper), own = list.filter((x) => x.toUpperCase().startsWith(u));
        w = cap(own.length ? pick(own) : w);
      }
      if (marks.length && Math.random() < (low.length ? 0.35 : 0.85)) {
        const m = pick(marks), o = openers[m] ?? m;
        if (/\d/.test(m)) w = number().slice(0, 2) + m;
        else if (pairs[o]) w = o + w + pairs[o];
        else if (/[-_/\\=+*&|]/.test(m)) w = `${w}${m}${pick(list)}`;
        else if (/[@#$~]/.test(m)) w = m + w;
        else w += m;
      }
      return w;
    };
  }

  const SYMBOLS = "{} [] () => != += == === -> && || <= >= :: // ++ -- -= *= ?. ?? ... <> </ /> ${} := |> << >> ** ~= !== [0] (); }; #{} \\n %d $1 @ _".split(" ");
  const SYMBOL_SHAPES = ["w()", "w[9]", "w!=9", "w+=9", "w=>{", "()=>w", "{w}", "[w,", "w];", "w==w", "w->w", "w::w", "!w", "&w", "<w>", "</w>", "w<=9", "(w)", "w&&w", "$w", "w||w", "#w", "w:", "w.w();", "'w'", "\"w\""];
  /** Programming symbols, alone and wrapped around short names. */
  function symbolSource() {
    const names = "x y i n id key val item list data fn arr str map node user".split(" ");
    return () => Math.random() < 0.5 ? pick(SYMBOLS)
      : pick(SYMBOL_SHAPES).replace(/w/g, () => pick(names)).replace(/9/g, () => String(rnd(10)));
  }

  const shuffle = (xs) => { for (let i = xs.length - 1; i > 0; i--) { const j = rnd(i + 1); [xs[i], xs[j]] = [xs[j], xs[i]]; } return xs; };
  const SHORT = "a s d f j k l as so do if go he me we up on it at by".split(" ");
  const shape = (s, names) => s.replace(/W/g, () => cap(pick(names))).replace(/w/g, () => pick(names)).replace(/9/g, () => String(rnd(10)));
  /** The shapes of a lesson that really contain what it trains. */
  const busy = (lesson) => lesson.shapes.filter((s) => [...s.replace(/W/g, "A").replace(/w/g, "a").replace(/9/g, "1")].some((c) => lesson.marks.test(c)));

  /** Text for one step of a lesson, as an array of words. n is how many shapes or sentences.
   *  kind: reaches, words, mixed (with marks from the lessons before it) or sentences. */
  function lessonText(lesson, kind, n, list, before = []) {
    if (kind === "sentences") {
      const out = [];
      while (out.length < n) out.push(...shuffle([...lesson.sentences]));
      return out.slice(0, n).join(" ").split(" ");
    }
    const common = list.filter((w) => w.length > 2 && w.length < 8 && /^[a-z]+$/.test(w)), own = busy(lesson);
    if (kind === "reaches") {
      // The first half repeats one shape at a time, the second half jumps between them.
      const half = Math.ceil(n / 2), run = Math.max(2, Math.floor(half / own.length));
      return Array.from({ length: n }, (_, i) => shape(i < half ? own[Math.floor(i / run) % own.length] : pick(own), SHORT)).join(" ").split(" ");
    }
    const old = kind === "mixed" ? before.flatMap(busy) : [];
    return Array.from({ length: n }, () => shape(old.length && Math.random() < 0.45 ? pick(old) : pick(own), common)).join(" ").split(" ");
  }

  /** Text for the personal lesson: weak letters and slow pairs, in real words and sentences. */
  function personalText(kind, n, { chars, pairs }, list, sentences) {
    const load = (s) => { const t = s.toLowerCase(); return chars.filter((c) => t.includes(c)).length + 2 * pairs.filter((p) => t.includes(p)).length; };
    if (kind === "sentences") {
      const best = [...sentences].sort((a, b) => load(b) / b.length ** 0.5 - load(a) / a.length ** 0.5).slice(0, Math.max(30, n * 2));
      return sentenceText(best, n).split(" ");
    }
    if (kind === "reaches" && pairs.length) {
      const run = Math.max(2, Math.floor(n / 2 / pairs.length));
      return Array.from({ length: n }, (_, i) => { const p = i < n / 2 ? pairs[Math.floor(i / run) % pairs.length] : pick(pairs); return p + p; });
    }
    const hits = list.filter((w) => w.length > 2 && w.length < 10 && load(w) >= 2), pool = hits.length > 20 ? hits : list.filter(load);
    const heavy = pool.flatMap((w) => Array(Math.min(4, load(w))).fill(w));
    return Array.from({ length: n }, wordSource(heavy.length ? heavy : list, { punctuation: kind === "mixed" }));
  }

  /** Where the groups of a lesson sit in a word: [{g, from, to}]. A longer group wins over one inside it. */
  function findGroups(word, { groups, where = "any" }) {
    const text = word.toLowerCase().replace(/[^a-z]+$/, ""), out = [];
    for (const g of groups) {
      for (let from = text.indexOf(g); from >= 0; from = text.indexOf(g, from + 1)) {
        const to = from + g.length;
        if (where === "start" ? from === 0 : where === "end" ? to === text.length : true) out.push({ g, from, to });
      }
    }
    return out.filter((a) => !out.some((b) => b.g.length > a.g.length && b.from <= a.from && b.to >= a.to));
  }

  /** Text for one step of a letter group lesson, as an array of words. lists: word lists, most common first.
   *  kind: reaches (the groups alone), words (three words for each group), mixed (with earlier lessons) or sentences. */
  function groupText(lesson, kind, n, lists, before = [], pool = []) {
    if (kind === "sentences") {
      return lesson.sentences ? lessonText(lesson, kind, n) : personalText(kind, n, { chars: [], pairs: lesson.groups }, [], pool);
    }
    const rounds = function* (xs) { for (;;) yield* shuffle([...xs]); };
    if (kind === "reaches") {
      // Each group a few times in a row, then jumping between them.
      const out = lesson.groups.flatMap((g) => Array(n < 40 ? 2 : 3).fill(g)), size = Math.max(n, out.length + lesson.groups.length);
      for (const g of rounds(lesson.groups)) { if (out.length >= size) return out; out.push(g); }
    }
    const usable = lists.map((list) => list.filter((w) => w.length > 2 && w.length < 13 && /^[a-z]+$/.test(w))), known = new Map();
    const wordsFor = (l, g) => {
      const id = l.id + g;
      if (!known.has(id)) {
        const long = { start: 5, end: Math.max(6, g.length + 3) }[l.where] ?? 3; // "thing" is no word ending in -ing
        const hits = usable.map((list) => list.filter((w) => w !== g && w.length >= long && findGroups(w, l).some((x) => x.g === g)));
        known.set(id, hits.find((h) => h.length >= 6) ?? hits.at(-1) ?? []);
      }
      return known.get(id);
    };
    const own = lesson.groups.filter((g) => wordsFor(lesson, g).length).map((g) => [lesson, g]);
    const old = kind === "mixed" ? before.flatMap((l) => l.groups.filter((g) => wordsFor(l, g).length).map((g) => [l, g])) : [];
    if (!own.length) return Array.from({ length: n }, () => pick(lesson.groups));
    const out = [], next = rounds(own), run = kind === "words" ? 3 : 1;
    while (out.length < n) {
      const [l, g] = old.length && Math.random() < 0.35 ? pick(old) : next.next().value;
      const fresh = wordsFor(l, g).filter((w) => !out.slice(-4).includes(w));
      out.push(...shuffle(fresh.length ? fresh : [...wordsFor(l, g)]).slice(0, run));
    }
    return out.slice(0, n);
  }

  /** Sentences on a topic, never the same one twice in a row of n when there are enough. */
  function sentenceText(pool, n) {
    const out = [];
    while (out.length < n) out.push(...shuffle([...pool]));
    return out.slice(0, n).join(" ");
  }

  /** The alphabet as one run of letters, or spaced out, forwards, backwards or shuffled. */
  function alphabet(kind) {
    const az = [..."abcdefghijklmnopqrstuvwxyz"];
    if (kind === "z to a") return toWords([az.reverse().join("")]);
    if (kind === "spaced") return toWords(az);
    if (kind === "shuffled") {
      for (let i = az.length - 1; i > 0; i--) { const j = rnd(i + 1); [az[i], az[j]] = [az[j], az[i]]; }
    }
    return toWords([az.join("")]);
  }

  const api = { rnd, pick, plain, toWords, parseText, wordSource, drillSource, lessonText, personalText, findGroups, groupText, sentenceText, shuffle, symbolSource, alphabet };
  if (typeof module !== "undefined") module.exports = api;
  else Object.assign(root, api);
})(globalThis);
