// What only the Mac app does itself: keeping results, menus and panels, plain punctuation. Run it after
// test/window.test.mjs, on the same test copy, because it looks for the results that one left.
// usage: node test/mac.test.mjs PROGRAM
import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import assert from "node:assert";
import { execFileSync } from "node:child_process";
import { openMac } from "./mac-driver.mjs";

const { child, run, send, tell } = await openMac(process.argv[2]);
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
const until = async (what, check) => { console.log("-", what); for (const end = Date.now() + 15000; Date.now() < end;) { const x = await check().catch(() => null); if (x) return x; await sleep(250); } assert.fail(`waited too long for ${what}`); };
// macOS draws the open and save panels outside the app, so their keys must come from the system.
const system = (...keys) => execFileSync("osascript", ["-e", ["tell application \"System Events\"", "set frontmost of process \"Homerow Typing\" to true", "delay 1", ...keys, "end tell"].join("\n")], { stdio: "inherit", timeout: 40000 });
const goTo = (path) => ['keystroke "g" using {command down, shift down}', "delay 2", `keystroke ${JSON.stringify(path)}`, "delay 2", "key code 36", "delay 2"]; // Go to Folder
let code = 1;
try {
  await until("the app", () => run("typeof Test === 'object' && !!Test.t"));
  assert((await run("Store.results.rows.length")) > 0, "results were lost on reopening");
  assert.equal(await run("DOSES.at(-1).id"), "a-new-one", "downloaded doses were lost on reopening");
  assert(await run("document.fonts.check(\"32px 'Roboto Mono'\")"));

  // Quotes, dashes and full stops arrive exactly as typed. macOS likes to replace them.
  const plain = `"don't" -- wait... (it's) teh i'm`;
  await run(`(Test.lesson = null, Test.again(parseText(${JSON.stringify(plain)})))`);
  await sleep(300);
  for (const ch of plain) { await tell("key", ch); await sleep(90); }
  await sleep(500);
  assert.deepEqual(await run("[Test.t.done, Store.results.rows[0].acc]"), [true, 100], "some keys were changed on the way in");

  // Tab restarts, Esc opens the commands, Enter runs one.
  await run("setMode('words')");
  await tell("key", "x");
  await until("typing to start", () => run("!!Test.started"));
  await tell("key", "\t");
  await until("Tab to restart", () => run("!Test.started"));
  await tell("key", "\u001b");
  await until("the command list", () => run("document.querySelector('#palette').open"));
  for (const ch of "theme: nord") { await tell("key", ch); await sleep(30); }
  await tell("key", "\r");
  await until("the theme to change", () => run("settings.theme.startsWith('nord')"));

  // Save backup asks where to put the file; Restore backup asks for one, then asks to be sure.
  const folder = mkdtempSync("/private/tmp/homerow-"), button = async (label, click = "b?.click()") => {
    await run("go('stats')"); // draws itself a moment later
    await until(label, () => run(`(() => { const b = [...document.querySelectorAll('#stats button')].find((b) => b.textContent === '${label}'); ${click}; return !!b; })()`));
  };
  const sheet = (want) => until(want, async () => { const s = await tell("sheet"); return s?.includes(want) && s; });
  /** Click a button in a question. One that is still sliding in may ignore the click, so repeat until it has gone. */
  const reply = async (question, label) => {
    await sheet(question);
    await until(label, async () => { await sleep(700); await tell("click", label); await sleep(700); return !(await tell("sheet")); });
  };
  await button("Save backup");
  await sheet("panel");
  await sleep(1500);
  system(...goTo(folder), "key code 36");
  const [name] = await until("the backup file", async () => { const all = readdirSync(folder); return all.length && all; });
  assert.match(name, /^homerow-backup-.*\.json$/);
  const backup = JSON.parse(readFileSync(join(folder, name), "utf8"));
  assert.equal(backup.results.length, await run("Store.results.rows.length"));
  console.log("Backup saved:", name);

  // Deleting asks first, and Cancel keeps everything.
  await button("Delete all results", "setTimeout(() => b?.click(), 500)"); // later, because an open question stops the page from answering this call
  await reply("Delete all", "Cancel");
  await sleep(500);
  assert.equal(await run("Store.results.rows.length"), backup.results.length, "Cancel deleted the results");
  await button("Delete all results", "setTimeout(() => b?.click(), 500)"); // later, because an open question stops the page from answering this call
  await reply("Delete all", "OK");
  await until("the results to go", () => run("Store.results.rows.length === 0"));

  await button("Restore backup");
  await sheet("panel");
  await sleep(1500);
  system(...goTo(join(folder, name)), "key code 36");
  await reply("Restore", "OK");
  await until("the results to return", () => run(`Store.results.rows.length === ${backup.results.length}`));

  // The one real download, which must get past the web engine's own rules for app pages.
  assert.match(await run("Dose.update()"), /every dose|added|corrected/);

  await run("go('stats')");
  await sleep(500);
  writeFileSync("mac-stats.png", Buffer.from(await tell("shot"), "base64"));
  await send("Browser.close");
  console.log("The Mac app works.");
  code = 0;
} catch (err) { console.error(err); execFileSync("screencapture", ["-x", "mac-failed.png"]); }
child.kill();
process.exit(code);
