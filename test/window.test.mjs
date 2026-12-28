// Opens the installed app in a real browser window, types a test, and checks that a result appears.
// usage: node test/window.test.mjs SCREENSHOT.png BROWSER [ARGS...]
import { spawn } from "node:child_process";
import { writeFileSync } from "node:fs";
import assert from "node:assert";

const [shot, browser, ...args] = process.argv.slice(2), port = 9333;
const child = spawn(browser, [...args, `--remote-debugging-port=${port}`], { stdio: "ignore" });
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
let code = 1;
try {
  let page;
  for (let i = 0; i < 60 && !page; i++) {
    await sleep(500);
    page = await fetch(`http://127.0.0.1:${port}/json`).then((r) => r.json()).then((all) => all.find((p) => p.type === "page" && p.url.endsWith("/app/index.html"))).catch(() => null);
  }
  assert(page, "the app window did not open");
  const ws = new WebSocket(page.webSocketDebuggerUrl), waiting = new Map();
  await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
  let id = 0;
  ws.onmessage = (e) => { const m = JSON.parse(e.data); waiting.get(m.id)?.(m); waiting.delete(m.id); };
  const send = (method, params = {}) => new Promise((ok) => { waiting.set(++id, ok); ws.send(JSON.stringify({ id, method, params })); });
  const run = async (expression) => {
    const { result } = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    assert(!result.exceptionDetails, JSON.stringify(result.exceptionDetails));
    return result.result.value;
  };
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

  // Lessons are not in the results, but a repeated lesson text is paced too.
  await run("Lessons.start(LESSONS[0]); { const at = performance.now(); [...Test.t.words.map((w) => w.t + w.end).join('')].forEach((ch, i) => Test.key(ch, at + i * 150)); }");
  await sleep(300);
  assert.equal(await run("Test.pace"), 0);
  await press("Repeat same text");
  assert((await run("Test.pace")) > 60, "a repeated lesson text has no pace");

  // Letter group lessons: every step has text, and a round is judged and timed by group.
  await run("go('lessons')");
  assert.equal(await run("document.querySelectorAll('.lesson').length"), 5 + 14, "lesson cards are missing");
  assert(await run("GROUP_LESSONS.every((l) => [0, 1, 2, 3, 4].every((step) => Lessons.text({ lesson: l, step }).words.length >= 30))"), "a letter group step is too short");
  await run("Lessons.start(GROUP_LESSONS[2], 1); { const at = performance.now(); [...Test.t.words.map((w) => w.t + w.end).join('')].forEach((ch, i) => Test.key(ch, at + i * 150)); }");
  await sleep(300);
  assert(await run("Store.load('course', {}).endings[1].passed"), "a clean round of letter groups did not pass");
  assert(await run("document.querySelector('.verdict').textContent.includes('slowest groups, in wpm')"), "no speed for each group");
  await press("Drill my slowest groups");
  assert.equal(await run("Test.t.words.length"), 36);
  await run("Test.lesson = null");

  // A timed test keeps its time limit when repeated, and new text has no pace from an old one.
  await run("settings.time = 3; setMode('time'); Test.focus()");
  assert.equal(await run("Test.pace"), 0, "new text was paced as a repeat");
  const timed = await run(typed);
  await type(timed.slice(0, 45), 90);
  await press("Repeat same text");
  assert.deepEqual(await run(`[Test.t.limitMs, ${typed} === ${JSON.stringify(timed)}, Test.pace === Store.results.rows[0].wpm]`), [3000, true, true]);
  await type(timed.slice(0, 14), 110);

  const png = await send("Page.captureScreenshot");
  writeFileSync(shot, Buffer.from(png.result.data, "base64"));
  console.log("Typed:", text, "\nResult saved. Version:", await run("navigator.userAgent"));
  await send("Browser.close");
  code = 0;
} catch (err) { console.error(err); }
child.kill();
process.exit(code);
