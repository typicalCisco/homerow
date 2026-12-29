// The settings page and the command palette are both drawn from this one list.
const OPTIONS = [
  { key: "fontSize", name: "text size", values: [20, 24, 28, 32, 40, 48] },
  { key: "caret", name: "caret", values: ["line", "block", "underline", "off"] },
  { key: "smoothCaret", name: "smooth caret", values: [true, false] },
  { key: "liveWpm", name: "live speed", values: [true, false], note: "Show wpm while typing." },
  { key: "liveAcc", name: "live accuracy", values: [true, false] },
  { key: "pace", name: "pace caret", values: ["off", "average", "last 10", "best"], note: "A faint second caret moves at your usual speed on the same kind of test." },
  { key: "repeatPace", name: "race your best on repeats", values: [true, false], note: "When you type the same text again, the pace caret moves at your best speed on that text, whatever the setting above." },
  { key: "suddenDeath", name: "sudden death", values: ["off", "one mistake", "below 98%", "below 96%", "below 94%"], note: "Restarts the same text at once. Accuracy limits start after 25 keys." },
  { key: "difficulty", name: "difficulty", values: ["normal", "expert", "master"], note: "Expert ends the test on a wrong word, master on any wrong key." },
  { key: "stopOnError", name: "stop on error", values: ["off", "letter", "word"], note: "Do not move on until the letter or word is right." },
  { key: "backspace", name: "backspace", values: ["on", "off"], note: "Off trains you to get it right the first time." },
  { key: "blind", name: "blind mode", values: [true, false], note: "Hide mistakes until the end." },
  { key: "keyboard", name: "on-screen keyboard", values: ["lessons", "always", "never"], note: "Shows the next key and which finger to use." },
  { key: "lessonLevel", name: "lesson level", values: ["light", "standard", "intense"], note: "Intense doubles the length and asks for two clean passes in a row on every step." },
  { key: "sound", name: "key sound", values: ["off", "soft", "click"] },
];
const say = (v) => (v === true ? "on" : v === false ? "off" : String(v));
const change = (key, v) => { setSetting(key, v); applyLook(); };

function commands() {
  const s = settings, list = [];
  const add = (name, run, on = false, theme = null) => list.push({ name, run, on, theme });
  for (const m of MODES) add(`mode: ${m}`, () => setMode(m), s.mode === m);
  for (const p of ["test", "lessons", "doses", "stats", "milestones", "settings"]) add(`go to ${p === "test" ? "typing" : p}`, () => { Test.lesson = null; go(p); });
  for (const k of ["punctuation", "numbers", "weakKeys"]) add(`${k === "weakKeys" ? "weak keys" : k}: ${s[k] ? "turn off" : "turn on"}`, () => setSetting(k, !s[k]));
  for (const x of Store.sessions.get().list) add(`session: ${x.name}`, () => useSession(x.id), x.id === Store.sessions.current().id);
  add("session: new", newSession);
  add("code: programming symbols", () => { s.codeKind = "symbols"; setMode("code"); }, s.mode === "code" && s.codeKind === "symbols");
  add("get new doses", () => { Test.lesson = null; go("doses"); Library.update(); });
  add("add your own sentences", () => { s.topic = "mine"; setMode("sentences"); editSentences(); });
  if (Lessons.personal()) add("lesson: your weak spots", () => Lessons.startPersonal());
  const slow = Lessons.slowGroups();
  if (slow) add("lesson: your slowest groups", () => Lessons.startPersonal(slow));
  for (const l of GROUP_LESSONS) add(`lesson: ${l.title.toLowerCase()}`, () => Lessons.start(l));
  add("lesson: daily review", () => Lessons.startReview());
  add("add your own text", () => { setMode("custom"); editText(); });
  for (const t in THEMES) add(`theme: ${t}`, () => setSetting("theme", t), s.theme === t, t);
  for (const l in WORDS) add(`language: ${listName(l)}`, () => setSetting("language", l), s.language === l);
  for (const l in CODEWORDS) add(`code: ${l}`, () => { s.codeLang = l; setMode("code"); }, s.mode === "code" && s.codeLang === l);
  for (const l of LESSONS) add(`lesson: ${l.title.toLowerCase()}`, () => Lessons.start(l));
  for (const o of OPTIONS) for (const v of o.values) add(`${o.name}: ${say(v)}`, () => change(o.key, v), s[o.key] === v);
  return list;
}

function drawSettings() {
  const s = settings, scroll = scrollY;
  fill($("#settings"), 
    el("h1", {}, "Settings"),
    el("h2", { style: "margin-top:24px" }, "Sessions"),
    el("p.note", {}, "Each session remembers its own test type and rules. Theme, text size and caret are shared."),
    ...Store.sessions.get().list.map((x, _, all) => el("div.set", {}, el("span", {}, x.name), el("span.note", {}, x.id === Store.sessions.current().id ? "in use" : ""),
      el("div.ctl.seg", {},
        el("button", { onclick: () => useSession(x.id) }, "use"),
        el("button", { onclick: () => askName("Rename session", x.name, (name) => { Store.sessions.rename(x.id, name); drawSessions(); drawSettings(); }) }, "rename"),
        all.length > 1 ? el("button", { onclick: () => { if (confirm(`Delete the session "${x.name}"? Your results stay.`)) { Store.sessions.remove(x.id); drawSessions(); drawSettings(); } } }, "delete") : null))),
    el("div.actions", {}, el("button.btn", { onclick: newSession }, "New session")),
    el("h2", { style: "margin-top:30px" }, "Theme"),
    THEMES.omarchy ? el("p.note", {}, "\"omarchy\" copies your desktop theme each time the app opens.") : null,
    el("div.swatches", {}, Object.entries(THEMES).map(([name, t]) =>
      el("button", { className: name === s.theme ? "on" : "", style: `background:${t.bg};color:${t.text}`, onclick: () => setSetting("theme", name) },
        name, el("span", {}, [t.main, t.text, t.sub].map((c) => el("i", { style: `background:${c}` })))))),
    el("div.set", {}, el("span", {}, "language"), el("span.note", {}, "Used by time, words and drill."),
      el("div.ctl", {}, el("select", { "aria-label": "Language", onchange: (e) => setSetting("language", e.target.value) },
        Object.keys(WORDS).map((l) => el("option", { value: l, selected: l === s.language }, listName(l)))))),
    ...OPTIONS.map((o) => el("div.set", {}, el("span", {}, o.name), el("span.note", {}, o.note ?? ""),
      el("div.ctl.seg", {}, o.values.map((v) => el("button", { "aria-pressed": String(s[o.key] === v), onclick: () => change(o.key, v) }, say(v)))))),
    el("p.note", { style: "margin-top:24px;font-size:13px" }, "Homerow is made by Cisc and is free software (GPL-3.0). Claude, an AI by Anthropic, wrote the code, lessons, practice sentences and daily doses to Cisc's ideas. Word lists and quotes come from Monkeytype (GPL-3.0). This app is separate from Monkeytype and works offline. It goes online only when you press \"Get new doses\"."));
  scrollTo(0, scroll);
}
