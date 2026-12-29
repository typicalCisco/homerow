// Opens the installed app in a real browser window, types a test, and checks that a result appears.
// usage: node test/window.test.mjs SCREENSHOT.png BROWSER [ARGS...]
//        node test/window.test.mjs SCREENSHOT.png --mac PROGRAM   (the copy from tools/package-mac.sh --test)
import { spawn } from "node:child_process";
import { writeFileSync } from "node:fs";
import assert from "node:assert";
import { openMac } from "./mac-driver.mjs";

const [shot, browser, ...args] = process.argv.slice(2), port = 9333;
const mac = browser === "--mac" ? await openMac(args[0]) : null;
const child = mac?.child ?? spawn(browser, [...args, `--remote-debugging-port=${port}`], { stdio: "ignore" });
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
let code = 1;
try {
  let online = null; // what the doses address answers: null for no internet, or [status, body]
  const { send, run } = mac ?? await browserPage();
  async function browserPage() {
    let page;
    for (let i = 0; i < 60 && !page; i++) {
      await sleep(500);
      page = await fetch(`http://127.0.0.1:${port}/json`).then((r) => r.json()).then((all) => all.find((p) => p.type === "page" && p.url.endsWith("/app/index.html"))).catch(() => null);
    }
    assert(page, "the app window did not open");
    const ws = new WebSocket(page.webSocketDebuggerUrl), waiting = new Map();
    await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
    let id = 0;
    ws.onmessage = (e) => {
      const m = JSON.parse(e.data), { requestId } = m.params ?? {};
      if (m.method === "Fetch.requestPaused") return online
        ? send("Fetch.fulfillRequest", { requestId, responseCode: online[0], responseHeaders: [{ name: "Access-Control-Allow-Origin", value: "*" }], body: Buffer.from(online[1]).toString("base64") })
        : send("Fetch.failRequest", { requestId, errorReason: "InternetDisconnected" });
      waiting.get(m.id)?.(m);
      waiting.delete(m.id);
    };
    const send = (method, params = {}) => new Promise((ok) => { waiting.set(++id, ok); ws.send(JSON.stringify({ id, method, params })); });
    const run = async (expression) => {
      const { result } = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
      assert(!result.exceptionDetails, JSON.stringify(result.exceptionDetails));
      return result.result.value;
    };
    return { send, run };
  }
  for (let i = 0; i < 40 && !(await run("typeof Test === 'object' && !!Test.t && document.fonts.check(\"32px 'Roboto Mono'\")")); i++) await sleep(250);

  assert.equal(await run("Store.results.rows.length"), 0, "a new install must start with no results");
  assert.equal(await run("typeof HISTORY"), "undefined", "typing history was packaged");
  assert.deepEqual(await run("[LESSONS.length, DOSES.length > 50, Object.keys(SENTENCES).length > 3]"), [14, true, true]);

  await run("settings.words = 10; setMode('words'); Test.focus()");
  const text = await run("Test.t.words.map((w) => w.t + w.end).join('')");
  for (const ch of text) { await send("Input.insertText", { text: ch }); await sleep(90); } // a human speed: faster runs are not saved
  await sleep(1000);
  assert(await run("Test.t.done && !document.querySelector('#result').hidden"), "no result after typing");
  assert.equal(await run("Store.results.all().then((r) => r.length)"), 1, "the result was not saved");

  // Repeating a text: the pace caret runs at the best speed on that text, also after a slower try.
  const type = async (chars, gap) => { for (const ch of chars) { await send("Input.insertText", { text: ch }); await sleep(gap); } await sleep(500); };
  const press = (label) => run(`[...document.querySelectorAll("#result button")].find((b) => b.textContent.startsWith("${label}")).click()`);
  const first = await run("Store.results.rows[0].wpm"), typed = "Test.t.words.map((w) => w.t + w.end).join('')";
  await press("Repeat same text");
  assert.equal(await run(typed), text, "the repeat used other words");
  assert.equal(await run("Test.pace"), first, "the pace is not the best on this text");
  await type(text.slice(0, 5), 150);
  assert.equal(await run("document.querySelector('#pace').hidden"), false, "no pace caret in the repeat");
  await type(text.slice(5), 150);
  assert((await run("Store.results.rows[0].wpm")) < first, "the second try should be slower");
  await press("Repeat same text");
  assert.equal(await run("Test.pace"), first, "a slower try changed the pace");
  await run("Object.assign(settings, { repeatPace: false, pace: 'off' }); Test.restart({ keep: true })");
  assert.deepEqual(await run(`[${typed}, Test.pace]`), [text, 0], "the pace caret could not be turned off");
  await run("settings.repeatPace = true; Test.restart({ keep: true })");
  assert.equal(await run("Test.pace"), first, "racing your best should not need the other pace setting");

  // First-try wpm: a fixed word counts in wpm only, and older results go without it.
  await run("Test.restart()");
  const words = await run(typed);
  await type((words[0] === "x" ? "y" : "x"), 90);
  await run("Test.t.backspace()");
  await type(words, 90);
  const [slipped, whole] = await run("(({ firstTry, wpm }) => [firstTry, wpm])(Store.results.rows[0])");
  assert(slipped > 0 && slipped < whole, `first-try wpm ${slipped} should be under wpm ${whole}`);
  assert(await run("[...document.querySelectorAll('#result .facts dt')].some((d) => d.textContent === 'first-try wpm')"), "no first-try wpm on the results screen");
  await run("Store.results.put([{ ...Store.results.rows[0], id: 'before', at: 5, wpm: 40, firstTry: undefined }])");
  await run("go('stats')");
  await sleep(300);
  const graph = (label) => run(`[...document.querySelectorAll('.graphbar button')].find((b) => b.textContent === '${label}').click()`), seen = "parseInt(document.querySelector('.seen').textContent)";
  const every = await run(seen);
  await graph("first-try wpm");
  assert.equal(await run(seen), every - 1, "a test without first-try wpm is in its graph");
  await graph("wpm");
  assert.equal(await run(seen), every);
  assert(await run("document.querySelector('.cells').textContent.includes('average first-try wpm')"));
  await run("Store.results.clear().then(() => go('test'))");

  // Lessons are not in the results, but a repeated lesson text is paced too.
  await run("Lessons.start(LESSONS[0]); { const at = performance.now(); [...Test.t.words.map((w) => w.t + w.end).join('')].forEach((ch, i) => Test.key(ch, at + i * 150)); }");
  await sleep(300);
  assert.equal(await run("Test.pace"), 0);
  await press("Repeat same text");
  assert((await run("Test.pace")) > 60, "a repeated lesson text has no pace");

  // Letter group lessons: every step has text, and a round is judged and timed by group.
  // The typing above uses random words, which may or may not be enough for the personal lessons, so both cases are set up here.
  const cards = (keys, pairs) => run(`(() => {
    const names = ["keys", "pairs", "speeds"], before = names.map((k) => Store.load(k, {}));
    [${JSON.stringify(keys)}, ${JSON.stringify(pairs)}, {}].forEach((x, i) => Store.save(names[i], x));
    go('lessons');
    names.forEach((k, i) => Store.save(k, before[i]));
    return [...document.querySelectorAll('.lesson')].map((c) => c.children[1].textContent);
  })()`);
  assert.equal((await cards({}, {})).length, 5 + 14, "lesson cards are missing");
  const weak = Object.fromEntries([..."abc"].map((ch) => [ch, { n: 20, miss: 10, timed: 10, ms: 5000 }])), slow = Object.fromEntries(["ab", "bc", "ca"].map((k) => [k, { n: 20, ms: 9000 }]));
  const own = await cards(weak, slow);
  assert.deepEqual([own.length, own.includes("Your weak spots")], [5 + 14 + 1, true], "no lesson from your own weak spots");
  assert(await run("GROUP_LESSONS.every((l) => [0, 1, 2, 3, 4].every((step) => Lessons.text({ lesson: l, step }).words.length >= 30))"), "a letter group step is too short");
  await run("Lessons.start(GROUP_LESSONS[2], 1); { const at = performance.now(); [...Test.t.words.map((w) => w.t + w.end).join('')].forEach((ch, i) => Test.key(ch, at + i * 150)); }");
  await sleep(300);
  assert(await run("Store.load('course', {}).endings[1].passed"), "a clean round of letter groups did not pass");
  assert(await run("document.querySelector('.verdict').textContent.includes('slowest groups, in wpm')"), "no speed for each group");
  await press("Drill my slowest groups");
  assert.equal(await run("Test.t.words.length"), 36);
  await run("Test.lesson = null");

  // Milestones: earlier results count quietly, a test that reaches a new one is celebrated once, and lessons count too.
  const won = "[...document.querySelectorAll('#result .won b')].map((b) => b.textContent)";
  const quick = (gap) => run(`{ const at = performance.now(); [...Test.t.words.map((w) => w.t + w.end).join('')].forEach((ch, i) => Test.key(ch, at + i * ${gap})); }`).then(() => sleep(400));
  await run("Store.save('course', {}); Store.results.clear().then(() => Store.results.put(Array.from({ length: 9 }, (_, i) => ({ ...{ wpm: 65, raw: 65, acc: 97, consistency: 70, chars: [80, 0, 0, 0], duration: 15, restarts: 0, wasted: 0, mode: 'time', mode2: '15', language: 'english', difficulty: 'normal', source: 'homerow' }, id: 'm' + i, at: Date.now() - 1000 - i }))))");
  await run("settings.words = 25; setMode('words')");
  await quick(160); // 75 wpm
  assert.deepEqual(await run(won), ["70 wpm", "10 tests"], "new milestones were not celebrated");
  await run("Test.restart()");
  await quick(160);
  assert.deepEqual(await run(won), [], "a milestone was celebrated twice");
  await run("{ const pass = { passed: true, run: 1 }; Store.save('course', { [LESSONS[0].id]: [pass, pass, pass, pass] }); } Lessons.start(LESSONS[0], 4)");
  await run("Test.t.limitMs = 20000");
  await quick(120);
  assert.deepEqual(await run(won), ["1 lesson"], "a finished lesson was not celebrated");
  await run("Test.lesson = null; go('milestones')");
  assert.equal(await run("document.querySelectorAll('#milestones .block').length"), 5);
  assert.deepEqual(await run("[...document.querySelectorAll('#milestones .earned')].map((u) => u.lastChild?.firstChild.textContent ?? '')"), ["70 wpm", "10 tests", "", "", "1 lesson"]);
  await run("Test.lesson = null; Store.results.clear()");

  // A timed test keeps its time limit when repeated, and new text has no pace from an old one.
  await run("settings.time = 3; setMode('time'); Test.focus()");
  assert.equal(await run("Test.pace"), 0, "new text was paced as a repeat");
  const timed = await run(typed);
  await type(timed.slice(0, 45), 90);
  await press("Repeat same text");
  assert.deepEqual(await run(`[Test.t.limitMs, ${typed} === ${JSON.stringify(timed)}, Test.pace === Store.results.rows[0].wpm]`), [3000, true, true]);
  await type(timed.slice(0, 14), 110);

  // Doses: results from older versions are matched to theirs, and a dose can be reread and typed again.
  await run(`(async () => {
    const [a, b, c] = ["ice-floats", "opportunity-cost", "parkinson-s-law"].map((id) => DOSES.find((d) => d.id === id));
    Store.save("dose", { days: [], seen: [a.id, b.id, c.id] });
    await Store.results.put([a, b, c].map((d, i) => ({ id: "old" + i, at: 1000 + i, wpm: 50 + i, raw: 50, acc: 97, consistency: 70, chars: [d.text.length - 3, 2, 1, 1], duration: 40, mode: "daily", mode2: d.topic, language: "english", difficulty: "normal", source: "homerow" })));
    await Dose.start();
  })()`);
  assert.deepEqual(await run("['old0', 'old1', 'old2'].map((id) => Store.results.rows.find((r) => r.id === id).dose)"), ["ice-floats", "opportunity-cost", "parkinson-s-law"]);
  // Also when the dose has been corrected since: by its old length, or by the old text's key.
  await run(`(async () => {
    const [a, b] = Dose.FORMER, row = { wpm: 40, raw: 40, acc: 97, consistency: 70, duration: 60, language: "english", difficulty: "normal", source: "homerow" };
    Store.save("dose", { days: [], seen: [a.id, "ice-floats", "opportunity-cost", "parkinson-s-law"] });
    await Store.results.put([{ ...row, id: "was0", at: 10, chars: [a.length, 0, 0, 0], mode: "daily", mode2: a.topic }, { ...row, id: "was1", at: 11, chars: [5, 0, 0, 0], mode: "practice", mode2: "words", text: b.key }]);
    await Dose.start();
  })()`);
  assert.deepEqual(await run("['was0', 'was1'].map((id) => Store.results.rows.find((r) => r.id === id).dose)"), await run("Dose.FORMER.slice(0, 2).map((d) => d.id)"));
  await run("go('doses')");
  assert.equal(await run("document.querySelectorAll('.dose').length"), 5);
  await run("document.querySelector('.dose .btn').click()");
  assert.equal(await run(typed), await run("DOSES.find((d) => d.id === 'parkinson-s-law').text"), "typing a dose again used another text");
  assert.equal(await run("Test.pace"), 0); // old results did not record their text
  await run("{ const at = performance.now(); [...Test.t.words.map((w) => w.t + w.end).join('')].forEach((ch, i) => Test.key(ch, at + i * 100)); }");
  await sleep(400);
  assert.deepEqual(await run("[Store.results.rows[0].dose, Store.results.rows[0].mode, Dose.doneToday()]"), ["parkinson-s-law", "practice", false]);
  await press("Your doses");
  assert(await run("document.querySelector('.dose summary').textContent.includes('typed 2 times')"));

  // New doses: nothing changes when offline or when the file is missing or wrong, and good ones are kept.
  await send("Fetch.enable", { patterns: [{ urlPattern: "https://raw.githubusercontent.com/*" }] });
  const get = async (answer) => { online = answer; await mac?.online(answer); await run("Library.update()"); return run("document.querySelector('.getdoses p').textContent"); };
  const had = await run("DOSES.length"), ice = { id: "ice-floats", topic: "science", title: "Ice floats", text: "Corrected." };
  assert.match(await get(null), /^Could not reach/);
  assert.match(await get([404, "404: Not Found"]), /^No doses have been published/);
  assert.match(await get([200, "<html>sign in</html>"]), /not a list of doses/);
  assert.match(await get([200, JSON.stringify({ homerow: "doses", doses: [{ ...ice, id: "bad", text: "No \u2014 good." }, { id: "worse" }, null] })]), /not a list of doses/);
  assert.deepEqual(await run("[DOSES.length, Store.load('doses', null)]"), [had, null]);
  const fresh = { id: "a-new-one", topic: "space", title: "<b>A new one</b>", text: "This came from the internet." };
  assert.equal(await get([200, JSON.stringify({ homerow: "doses", doses: [ice, fresh] })]), "1 dose added, saved on this computer for offline use. 1 dose corrected.");
  assert.equal(await get([200, JSON.stringify({ homerow: "doses", doses: [ice, fresh] })]), "You already have every dose.");
  assert.equal(await run("fetch('https://example.com').then(() => 'open', () => 'blocked')"), "blocked", "the app can reach other addresses");
  await send("Page.enable");
  await send("Page.reload");
  await sleep(2500);
  assert.deepEqual(await run("[DOSES.length, DOSES.find((d) => d.id === 'ice-floats').text, DOSES.at(-1).title, TOPICS.space]"), [had + 1, "Corrected.", "<b>A new one</b>", "space"], "new doses were lost on reopening");
  await run("setMode('daily'); setSetting('doseTopic', 'space')");
  assert.equal(await run(typed), fresh.text);
  await run("setSetting('doseTopic', 'all'); go('test')");

  const png = await send("Page.captureScreenshot");
  writeFileSync(shot, Buffer.from(png.result.data, "base64"));
  console.log("Typed:", text, "\nResult saved. Version:", await run("navigator.userAgent"));
  await send("Browser.close");
  code = 0;
} catch (err) { console.error(err); }
child.kill();
process.exit(code);
