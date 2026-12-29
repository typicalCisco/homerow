const test = require("node:test"), assert = require("node:assert");
const { TypingTest, consistency, learnKeys, learnPairs, slowestPairs, paceAt, textKey, weakest, learnSpeeds, rankWords, rankGroups, groupSpeeds, highlights } = require("../app/js/engine.js");
const G = require("../app/js/generate.js"), { LESSONS, GROUPS, SNIPPETS } = require("../app/js/content.js");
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

test("first-try wpm leaves out words that were fixed", () => {
  const t = make("ab cd ef");
  feed(t, "ax"); t.backspace(); feed(t, "b cd ", 100, 200); feed(t, "ef", 100, 900);
  assert(t.done);
  const r = t.result(), min = t.endMs / 60000;
  assert.equal(r.wpm, 8 / 5 / min); // the fixed word counts here
  assert.equal(r.firstTry, 5 / 5 / min); // "cd " and "ef"
  const back = make("ab cd ef"); // fixed after leaving the word
  feed(back, "ax "); back.backspace(); back.backspace(); feed(back, "b cd ef", 100, 300);
  assert.equal(back.firstTry(60000), 1);
  const early = make("ab cd"); feed(early, "a "); // a space too soon is a mistake
  assert.equal(early.firstTry(60000), 0);
  const clean = make("ab cd"); feed(clean, "ab cd");
  assert.equal(clean.result().firstTry, clean.result().wpm);
  const held = make("ab cd", { opts: { stopOnError: "letter" } }); feed(held, "axb cd");
  assert.deepEqual([held.firstTry(60000), held.speed(60000).wpm], [2 / 5, 1]);
  const zen = new TypingTest({ words: [], zen: true }); feed(zen, "hi you");
  assert.equal(zen.result().firstTry, null);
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

test("word speeds: clean words only, timed from the space before", () => {
  const t = make("one stone, stnoe there"); feed(t, "one stone, stx"); t.backspace(); feed(t, "noe there", 50, 1400);
  const s = learnSpeeds({}, t.log, t.words);
  assert.deepEqual(s.words, { stone: { ms: [500], miss: 0 }, stnoe: { ms: [], miss: 1 }, there: { ms: [250], miss: 0 } }); // the first word has no key before it
  assert.equal(s.groups.sto.n, 1); assert(!s.groups.stn);
  assert.deepEqual(highlights(t.log, t.words).word, { text: "there", wpm: 240 });
  assert.equal(s.runs.length, 0); // no three clean words in a row after the first
});

test("a word fixed after going back is not clean", () => {
  const t = make("one two three four"); feed(t, "one twx "); t.backspace(true); t.backspace(true); feed(t, "two three four", 100, 900);
  const s = learnSpeeds({}, t.log, t.words);
  assert.deepEqual(s.words.two, { ms: [], miss: 1 }); assert.deepEqual(s.words.three.ms, [500]);
});

test("runs of three words keep the best and never overlap", () => {
  const text = "go stone there large small house plant";
  let t = make(text); feed(t, text);
  let s = learnSpeeds({}, t.log, t.words, 1);
  assert.equal(s.runs.length, 2); assert.equal(s.runs[0].wpm, 120); assert.equal(s.runs[0].text, "stone there large");
  t = make(text); feed(t, text, 50); s = learnSpeeds(s, t.log, t.words, 2);
  assert.deepEqual(s.runs.map((r) => [r.wpm, r.at]), [[240, 2], [240, 2]]);
  t = make(text); feed(t, text, 200); assert.deepEqual(learnSpeeds(s, t.log, t.words, 3).runs, s.runs);
});

test("ranking words and letter groups", () => {
  let s = {};
  for (let i = 0; i < 12; i++) { const t = make("a quick there slow"); feed(t, "a quick", 50); feed(t, " there", 100, 350); feed(t, " slow", 200, 1000); s = learnSpeeds(s, t.log, t.words); }
  assert.deepEqual(rankWords(s.words).map((r) => [r.text, r.n]), [["quick", 10], ["there", 10], ["slow", 10]]);
  assert.equal(Math.round(rankGroups(s.groups)[0].wpm), 240); assert.equal(rankGroups(s.groups).at(-1).text, "low");
});

test("old words make room for new ones", () => {
  const list = Array.from({ length: 4100 }, (_, i) => "w" + [...String(i)].map((d) => "abcdefghij"[d]).join("") + "x");
  const t = make(["go", ...list].join(" ")); feed(t, ["go", ...list].join(" "));
  const names = Object.keys(learnSpeeds({}, t.log, t.words).words);
  assert.equal(names.length, 4000); assert.equal(names.at(-1), list.at(-1));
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

test("letter group lessons are full of their groups", () => {
  global.window = {};
  require("../app/data/words.js");
  const lists = [window.WORDS.english_1k, window.WORDS.english_5k];
  GROUPS.forEach((l, i) => {
    const has = (w) => G.findGroups(w, l).length > 0;
    for (const g of l.groups) assert(lists[1].filter((w) => w !== g && G.findGroups(w, l).some((x) => x.g === g)).length >= 3, `${l.id} ${g}`);
    for (const n of [20, 50, 90]) {
      assert(G.groupText(l, "reaches", n, lists).every((w) => l.groups.includes(w)));
      const words = G.groupText(l, "words", n, lists), mixed = G.groupText(l, "mixed", n, lists, GROUPS.slice(0, i));
      assert(words.length === n && words.every(has), l.id);
      assert(mixed.length === n && mixed.filter(has).length >= n * 0.4, l.id);
    }
    assert(l.sentences.length >= 12 && l.sentences.every((s) => /^[\x20-\x7e]+$/.test(s) && s.split(" ").filter(has).length >= 3), l.id);
  });
  const own = { id: "slowgroups", groups: ["str", "ght"] };
  assert(/str|ght/.test(G.groupText(own, "sentences", 5, lists, [], [...Array(40).fill("Bright street."), ...Array(40).fill("Dull one here.")]).join(" ")));
});

test("groups count only where they belong", () => {
  const at = (w, groups, where) => G.findGroups(w, { groups, where }).map((x) => [x.g, x.from]);
  assert.deepEqual(at("Mention,", ["tion", "ion"], "end"), [["tion", 3]]);
  assert.deepEqual(at("incontrol", ["con"], "start"), []);
  assert.deepEqual(at("banana", ["an"], "any"), [["an", 1], ["an", 3]]);
});

test("letter groups are timed and judged on their own", () => {
  const find = (w) => G.findGroups(w, { groups: ["th", "ing"] }), t = make("thing bath the");
  feed(t, "thing "); feed(t, "bax", 100, 600); t.backspace(); feed(t, "th the", 200, 1000);
  assert(t.done);
  assert.deepEqual(groupSpeeds(t.log, t.words, find), [{ text: "th", n: 3, miss: 1, wpm: 80 }, { text: "ing", n: 1, miss: 0, wpm: 120 }]);
  const m = t.accuracyOn({ test: (ch, at, w) => find(w).some((x) => at >= x.from && at < x.to) });
  assert.deepEqual([m.n, m.missed], [10, [["t", 1]]]);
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
  assert.equal(require("node:fs").readFileSync(__dirname + "/../doses.json", "utf8"), require("../tools/doses.js"), "doses.json is out of date: run node tools/doses.js");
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

test("a repeated text is recognised, with its time limit", () => {
  const words = (s) => G.toWords(s.split(" "));
  assert.equal(textKey(words("one two three")), textKey(words("one two three")));
  assert.notEqual(textKey(words("one two three")), textKey(words("one two there")));
  assert.notEqual(textKey(words("one two three"), 15000), textKey(words("one two three"), 30000));
  assert.equal(new Set(Array.from({ length: 5000 }, (_, i) => textKey(words(`word ${i}`)))).size, 5000);
});

test("each second knows the words typed in it", () => {
  const t = make("hello great people");
  feed(t, "hello gr", 100, 0); // the space at 500 ms belongs to neither word
  feed(t, "eat ", 100, 3000); // after a pause
  feed(t, "people", 100, 4000);
  assert.deepEqual(t.result().series.map((s) => s.words), [["hello", "great"], ["great"], ["great"], ["great"], ["people"]]);
  const z = new TypingTest({ words: [], zen: true });
  feed(z, "one two", 200);
  z.finish(1500);
  assert.deepEqual(z.result().series.map((s) => s.words), [["one", "two"], ["two"]]);
});

test("milestones", () => {
  const { milestones, newSteps, dayOf } = require("../app/js/milestones.js"), noon = (d) => new Date(2026, 9, d, 12).getTime(); // October, when clocks change
  const row = (d, wpm, extra = {}) => ({ at: noon(d), wpm, acc: 95, duration: 15, wasted: 0, mode: "time", ...extra });
  const look = (rows, extra = {}) => milestones({ rows, isText: (r) => r.mode === "time", lessons: { done: 0, total: 19 }, now: noon(27), ...extra });
  const done = (all, id) => all.find((g) => g.id === id).steps.filter((s) => s.done).map((s) => s.n);
  const some = [row(24, 45), row(25, 61.2), row(26, 90, { acc: 89.9 }), row(26, 90, { duration: 4 }), row(26, 90, { mode: "alphabet" })];
  assert.deepEqual(done(look(some), "speed"), [20, 30, 40, 50, 60]);
  assert.equal(look(some)[0].steps[4].at, noon(25)); // the day it was reached, in any order
  assert.equal(look([...some].reverse())[0].steps[4].at, noon(25));
  assert.deepEqual(done(look(some), "streak"), [3]);
  assert.equal(look(some)[2].value, 3); // yesterday still counts today
  assert.deepEqual([look(some, { now: noon(28) })[2].value, look(some, { now: noon(28) })[2].longest], [0, 3]);
  assert.deepEqual(done(look([row(24, 45), row(26, 45)]), "streak"), []);
  assert.deepEqual(done(look([row(24, 45), row(26, 45)], { lessonDays: [dayOf(noon(25))] }), "streak"), [3]);
  assert.deepEqual(done(look([row(1, 30, { duration: 3000, wasted: 600 })]), "time"), [1]);
  assert.deepEqual(done(look([], { lessons: { done: 19, total: 19 } }), "lessons"), [1, 5, 10, 15, 19]);
  const nine = Array.from({ length: 9 }, () => row(24, 45)), after = look([...nine, row(24, 70)]);
  assert.deepEqual(newSteps(look(nine), after).map((s) => [s.label, s.next]), [["70 wpm", "80 wpm"], ["10 tests", "50 tests"]]);
  assert.deepEqual(newSteps(after, after), []);
});
