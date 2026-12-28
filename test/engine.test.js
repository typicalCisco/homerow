const test = require("node:test"), assert = require("node:assert");
const { TypingTest, consistency, learnKeys, learnPairs, slowestPairs, paceAt, weakest } = require("../app/js/engine.js");
const G = require("../app/js/generate.js"), { LESSONS, SNIPPETS } = require("../app/js/content.js");
const feed = (t, s, gap = 100, from = 0) => [...s].forEach((c, i) => t.input(c, from + i * gap));
const make = (s, extra = {}) => new TypingTest({ words: G.toWords(s.split(" ")), ...extra });

test("a clean run", () => {
  const t = make("hello world");
  feed(t, "hello world");
  assert(t.done);
  assert.equal(t.endMs, 1000);
  const r = t.result();
  assert.equal(r.wpm, 132); // 11 characters in 1 s
  assert.equal(r.raw, 132);
  assert.equal(r.acc, 100);
  assert.deepEqual(r.chars, [11, 0, 0, 0]);
});

test("a wrong word gives no wpm but counts as raw", () => {
  const t = make("ab cd");
  feed(t, "ax cd");
  const r = t.result();
  assert.equal(t.speed(60000).wpm, 2 / 5);
  assert.deepEqual(r.chars, [4, 1, 0, 0]);
  assert.equal(r.acc, 60); // the space that submits a wrong word is a mistake too, as in Monkeytype
  assert.deepEqual(t.missedWords(), ["ab"]);
});

test("skipping and extra letters", () => {
  const t = make("abc de fg");
  feed(t, "a dexx ");
  assert.deepEqual([t.chars().missed, t.chars().extra, t.i], [2, 2, 2]);
});

test("backspace only returns to a word with a mistake", () => {
  const t = make("ab cd ef");
  feed(t, "ax ");
  assert(t.backspace()); assert.equal(t.i, 0); assert.equal(t.cur, "ax");
  t.backspace(); feed(t, "b ");
  assert.equal(t.backspace(), false);
  feed(t, "cx"); t.backspace(true); assert.equal(t.cur, "");
});

test("timed test stops at its limit and keeps the unfinished word", () => {
  const t = new TypingTest({ words: G.toWords(["ab", "cd"]), limitMs: 1000, more: () => [{ t: "zz", end: " " }] });
  feed(t, "ab c", 200);
  t.input("d", 1500);
  assert(t.done); assert.equal(t.endMs, 1000); assert.equal(t.result().wpm, 48);
});

test("words keep coming in a timed test", () => {
  const t = new TypingTest({ words: G.toWords(["a", "a"]).map((w) => ({ ...w, end: " " })), limitMs: 1e6, more: () => Array(50).fill({ t: "a", end: " " }) });
  feed(t, "a ".repeat(500));
  assert.equal(t.i, 500); assert(!t.done);
});

test("line breaks need Enter, spaces need space", () => {
  const t = new TypingTest({ words: G.parseText("if x:\n    go()", true) });
  assert.equal(t.words[2].pre, 4);
  feed(t, "if x: "); assert.equal(t.i, 1);
  feed(t, "\ngo()"); assert(t.done);
  assert.equal(t.log.filter((k) => !k.ok).length, 1);
});

test("difficulty and stop on error", () => {
  let t = make("ab cd", { opts: { difficulty: "master" } }); feed(t, "ax"); assert.equal(t.failed, "master");
  t = make("ab cd", { opts: { difficulty: "expert" } }); feed(t, "ax "); assert.equal(t.failed, "expert");
  t = make("ab cd", { opts: { stopOnError: "letter" } }); feed(t, "axxb"); assert.equal(t.cur, "ab");
  t = make("ab cd", { opts: { stopOnError: "word" } }); feed(t, "ax "); assert.equal(t.i, 0);
});

test("zen", () => {
  const t = new TypingTest({ words: [], zen: true });
  feed(t, "hi yo"); t.backspace(); t.finish(1000);
  assert.equal(t.speed(1000).wpm, 48); assert.equal(t.accuracy(), 100);
});

test("alphabet", () => {
  assert.equal(G.alphabet("a to z")[0].t, "abcdefghijklmnopqrstuvwxyz");
  assert.equal(G.alphabet("z to a")[0].t[0], "z");
  assert.equal(G.alphabet("spaced").length, 26);
  assert.equal(new Set(G.alphabet("shuffled")[0].t).size, 26);
  const t = new TypingTest({ words: G.alphabet("a to z"), opts: { stopOnError: "letter" } });
  feed(t, "abd cdefghijklmnopqrstuvwxyz"); // one wrong key and a stray space
  assert(t.done); assert.equal(t.log.filter((k) => !k.ok).length, 2); assert.equal(t.chars().correct, 26);
});

test("sudden death", () => {
  let t = make("abc def", { opts: { oneMistake: true } }); feed(t, "abx"); assert.equal(t.failed, "mistake"); assert(t.done);
  const line = "abcd ".repeat(12).trim();
  t = make(line, { opts: { minAcc: 96 } }); feed(t, "x"); t.backspace(); feed(t, line.slice(0, 24)); assert.equal(t.failed, null); // 24 of 25 is 96%
  t = make(line, { opts: { minAcc: 96 } }); feed(t, "xx"); t.backspace(true); feed(t, line.slice(0, 23)); assert.equal(t.failed, "accuracy");
  t = make("abc", { opts: { minAcc: 96 } }); feed(t, "ax"); t.backspace(); feed(t, "bc"); assert.equal(t.failed, "accuracy"); // short text, judged at the end
});

test("pace caret", () => {
  const w = G.toWords(["abc", "de"]);
  assert.deepEqual(paceAt(w, 60, 0), { w: 0, k: 0 }); // 60 wpm is 5 keys a second
  assert.deepEqual(paceAt(w, 60, 600), { w: 0, k: 3 });
  assert.deepEqual(paceAt(w, 60, 1000), { w: 1, k: 1 });
  assert.equal(paceAt(w, 60, 9000), null);
});

test("slow key pairs", () => {
  const log = [];
  let ms = 0;
  for (let i = 0; i < 10; i++) for (const [c, gap] of [["t", 100], ["h", 300], ["e", 90], [" ", 80]]) log.push({ ms: (ms += gap), exp: c, got: c, ok: true });
  assert.deepEqual(slowestPairs(learnPairs({}, log)).map((p) => [p.pair, Math.round(p.avg)]), [["th", 300], ["he", 90]]);
});

test("symbols are typable", () => {
  const next = G.symbolSource();
  for (let i = 0; i < 1000; i++) assert(/^[\x21-\x7e]+$/.test(next()));
});

test("consistency", () => { assert.equal(consistency([60, 60, 60]), 100); assert(consistency([10, 90, 20]) < 50); });

test("weak keys rise to the top", () => {
  const log = [];
  for (let i = 0; i < 200; i++) log.push({ ms: i * 100, exp: "abcd"[i % 4], got: "", ok: i % 4 !== 2 || i % 8 === 2 });
  assert.equal(weakest(learnKeys({}, log))[0].ch, "c");
});

test("lessons are typable and full of the marks they train", () => {
  const list = ["alpha", "quiz", "zebra", "over", "yes", "jumps"], ascii = /^[\x21-\x7e]+$/;
  LESSONS.forEach((l, i) => {
    for (const kind of ["reaches", "words", "mixed", "sentences"]) {
      const w = G.lessonText(l, kind, kind === "sentences" ? 8 : 50, list, LESSONS.slice(0, i));
      assert(w.length >= 20 && w.every((x) => ascii.test(x)), l.id + kind);
      const marks = [...w.join("")].filter((c) => l.marks.test(c)).length;
      assert(marks >= (kind === "reaches" ? 45 : 12), `${l.id} ${kind} ${marks}`);
    }
    assert(l.sentences.length >= 12, l.id);
  });
});

test("the personal lesson leans on weak letters and pairs", () => {
  const spots = { chars: ["y", "v"], pairs: ["rg", "tr"] }, list = ["try", "very", "large", "stone", "moon", "tree", "hello", "energy"];
  assert(G.personalText("reaches", 20, spots, list, []).every((w) => ["rgrg", "trtr"].includes(w)));
  assert(!G.personalText("words", 40, spots, list, []).some((w) => ["moon", "hello", "stone"].includes(w)));
  const s = [...Array(60).fill("Dull one here."), ...Array(30).fill("Try every energy bar.")];
  assert(!G.personalText("sentences", 15, spots, list, s).includes("Dull"));
});

test("marks are judged on their own", () => {
  const t = make("a, bcdefgh"); feed(t, "ax"); t.backspace(); feed(t, ", bcdefgh");
  const m = t.accuracyOn(LESSONS[0].marks);
  assert.equal(m.acc, 50); assert.deepEqual(m.missed, [[",", 1]]); assert(t.accuracy() > 90);
});

test("sentences and doses", () => {
  const { SENTENCES, DOSES, TOPICS } = require("../app/js/reading.js"), ok = /^[\x20-\x7e]+$/;
  for (const s of Object.values(SENTENCES).flat()) assert(ok.test(s) && !/ {2}/.test(s), s);
  for (const d of DOSES) assert(ok.test(d.text) && TOPICS[d.topic] && d.text.length < 280, d.id);
  assert.equal(new Set(DOSES.map((d) => d.id)).size, DOSES.length);
  const pool = SENTENCES.project, some = G.sentenceText(pool, 10);
  assert.equal(pool.filter((s) => some.includes(s)).length, 10);
});

test("generated text is always typable words", () => {
  const list = ["alpha", "quiz", "zebra", "over", "yes", "jumps"];
  for (const code of Object.values(SNIPPETS).flat()) assert(G.parseText(code, true).every((x) => /^[\x21-\x7e]+$/.test(x.t)), code);
  const drill = G.drillSource(list, ["z", "q", "(", "7", "A", "-"]);
  for (let i = 0; i < 500; i++) assert(drill().length);
  const src = G.wordSource(list, { punctuation: true, numbers: true });
  for (let i = 0; i < 500; i++) assert(!/\s/.test(src()));
});
