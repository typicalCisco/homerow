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
  const png = await send("Page.captureScreenshot");
  writeFileSync(shot, Buffer.from(png.result.data, "base64"));
  console.log("Typed:", text, "\nResult saved. Version:", await run("navigator.userAgent"));
  await send("Browser.close");
  code = 0;
} catch (err) { console.error(err); }
child.kill();
process.exit(code);
