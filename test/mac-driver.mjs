// Opens the test copy of the Mac app (tools/package-mac.sh --test) and controls it through mac/Bridge.swift.
import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import assert from "node:assert";

export async function openMac(program) {
  const child = spawn(program, { stdio: ["pipe", "pipe", "inherit"] }), waiting = new Map();
  const gone = new Promise((ok) => child.on("exit", (code, signal) => ok(signal ?? code)));
  gone.then((code) => { for (const ok of waiting.values()) ok({ error: `the app closed (${code})` }); });
  createInterface({ input: child.stdout }).on("line", (line) => {
    const m = JSON.parse(line);
    waiting.get(m.id)?.(m);
    waiting.delete(m.id);
  });
  let id = 0;
  const ask = (what, text) => new Promise((ok) => { waiting.set(++id, ok); setTimeout(() => ok({ error: `no answer to ${what} ${text}` }), 30000).unref(); child.stdin.write(JSON.stringify({ id, do: what, text }) + "\n"); });
  const tell = async (what, text) => { const { value, error } = await ask(what, text); assert(!error, error); return value; };

  /** Like typing into the browser's console: gives back the value of an expression, or runs statements. */
  async function run(code) {
    let r = await ask("run", `const value = await (${code}\n); return value === undefined ? null : JSON.stringify(value);`);
    if (/SyntaxError/.test(r.error)) r = await ask("run", code);
    assert(!r.error, `${r.error}\nin ${code}`);
    return r.value === null ? undefined : JSON.parse(r.value);
  }

  // The commands that test/window.test.mjs gives a browser.
  const commands = {
    "Input.insertText": ({ text }) => tell("key", text),
    "Page.reload": () => tell("reload"),
    "Page.captureScreenshot": async () => ({ result: { data: await tell("shot") } }),
    "Browser.close": () => { child.stdin.end(); return gone; },
  };
  const send = async (method, params) => commands[method]?.(params);

  /** What the doses address answers from now on: null for no internet, or [status, body]. */
  const online = (answer) => run(`(() => {
    const answer = ${JSON.stringify(answer)}, real = globalThis.realFetch ??= globalThis.fetch;
    globalThis.fetch = (url, ...rest) => !String(url).startsWith("https://raw.githubusercontent.com/") ? real(url, ...rest)
      : answer ? Promise.resolve(new Response(answer[1], { status: answer[0] })) : Promise.reject(new TypeError("offline"));
  })()`);
  return { child, run, send, tell, online };
}
