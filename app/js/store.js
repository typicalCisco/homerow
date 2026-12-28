// Everything saved on this computer. Settings and key statistics are in localStorage,
// results in IndexedDB. Your data is never sent anywhere.
(function (root) {
  const DEFAULTS = {
    mode: "time", time: 15, words: 25, quote: "all", alphabet: "a to z", topic: "all", sentences: 3, doseTopic: "all", codeLang: "python", codeKind: "snippets",
    customId: null, punctuation: false, numbers: false, weakKeys: false, language: "english_1k",
    theme: "serika dark", fontSize: 32, caret: "line", smoothCaret: true,
    liveWpm: false, liveAcc: false, difficulty: "normal", stopOnError: "off", backspace: "on",
    suddenDeath: "off", pace: "average", repeatPace: true, blind: false, keyboard: "lessons", lessonLevel: "standard", sound: "off",
  };

  const load = (key, fallback) => {
    try { return JSON.parse(localStorage.getItem("homerow." + key)) ?? fallback; } catch { return fallback; }
  };
  const save = (key, value) => localStorage.setItem("homerow." + key, JSON.stringify(value));

  const settings = { ...DEFAULTS, ...load("settings", {}) };

  let opening;
  const db = () => (opening ??= new Promise((ok, no) => {
    const req = indexedDB.open("homerow", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("results", { keyPath: "id" });
    req.onsuccess = () => ok(req.result);
    req.onerror = () => no(req.error);
  }));

  async function tx(mode, work) {
    const t = (await db()).transaction("results", mode);
    const req = work(t.objectStore("results"));
    return new Promise((ok, no) => {
      t.oncomplete = () => ok(req?.result);
      t.onabort = t.onerror = () => no(t.error);
    });
  }

  const results = {
    rows: [], // the latest copy, newest first, for things that cannot wait
    all: async () => (results.rows = (await tx("readonly", (s) => s.getAll())).sort((a, b) => b.at - a.at)),
    put: async (rows) => { await tx("readwrite", (s) => { for (const r of rows) s.put(r); }); await results.all(); },
    clear: async () => { await tx("readwrite", (s) => s.clear()); results.rows = []; },
  };

  // --- sessions ---------------------------------------------------------------
  // A session is a named set of settings. How the app looks is shared by all of them.
  const SHARED = ["theme", "fontSize", "caret", "smoothCaret"];
  const own = (from) => Object.fromEntries(Object.keys(DEFAULTS).filter((k) => !SHARED.includes(k)).map((k) => [k, from[k]]));
  const starter = (id, name, changes) => ({ id, name, settings: { ...own(DEFAULTS), ...changes } });
  const sessions = {
    get: () => load("sessions", null) ?? { active: "everyday", list: [
      { id: "everyday", name: "Everyday", settings: own(settings) },
      starter("warmup", "Morning warmup", { mode: "time", time: 30, sound: "soft" }),
      starter("code", "Code drill", { mode: "code", codeKind: "symbols" }),
    ] },
    current() { const s = this.get(); return s.list.find((x) => x.id === s.active) ?? s.list[0]; },
    /** Write the settings in use into the active session. */
    keep() { const s = this.get(); (s.list.find((x) => x.id === s.active) ?? s.list[0]).settings = own(settings); save("sessions", s); },
    use(id) {
      this.keep();
      const s = this.get(), next = s.list.find((x) => x.id === id);
      if (!next) return;
      Object.assign(settings, own(DEFAULTS), next.settings);
      save("sessions", { ...s, active: id });
      save("settings", settings);
    },
    add(name) {
      this.keep();
      const s = this.get(), id = "s" + Date.now();
      s.list.push({ id, name, settings: own(settings) });
      save("sessions", { active: id, list: s.list });
    },
    rename(id, name) { const s = this.get(); s.list.find((x) => x.id === id).name = name; save("sessions", s); },
    remove(id) {
      if (this.get().list.length < 2) return;
      if (this.get().active === id) this.use(this.get().list.find((x) => x.id !== id).id);
      const s = this.get();
      save("sessions", { ...s, list: s.list.filter((x) => x.id !== id) });
    },
  };

  // --- files ----------------------------------------------------------------
  // Same columns as Monkeytype's "Export CSV", so files go both ways.
  const COLS = ["_id", "isPb", "wpm", "acc", "rawWpm", "consistency", "charStats", "mode", "mode2",
    "quoteLength", "restartCount", "testDuration", "afkDuration", "incompleteTestSeconds", "punctuation",
    "numbers", "language", "funbox", "difficulty", "lazyMode", "blindMode", "bailedOut", "tags", "timestamp"];

  function toCSV(rows) {
    const cell = (x) => { const s = String(x ?? ""); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
    return [COLS.join(","), ...rows.map((r) => [r.id, "", r.wpm, r.acc, r.raw, r.consistency, r.chars.join(";"),
      r.mode, r.mode2, "", r.restarts, r.duration, 0, r.wasted, r.punctuation, r.numbers, r.language, "",
      r.difficulty, "", "", "", "", r.at].map(cell).join(","))].join("\n");
  }

  function fromCSV(text) {
    const lines = text.replace(/^\ufeff/, "").split(/\r?\n/).filter((l) => l.trim());
    const head = (lines.shift() ?? "").split(",").map((h) => h.trim());
    for (const need of ["wpm", "acc", "mode", "timestamp"]) {
      if (!head.includes(need)) throw new Error(`This does not look like a Monkeytype export: there is no "${need}" column.`);
    }
    const rows = [];
    let skipped = 0;
    for (const line of lines) {
      const v = line.split(",");
      // Monkeytype does not quote its cells, so a comma inside one shifts the columns after it.
      // The timestamp is always last; read it from the end.
      const get = (k) => v[head.indexOf(k)];
      const num = (k, d = 0) => { const n = parseFloat(get(k)); return Number.isFinite(n) ? n : d; };
      const at = Number(head.at(-1) === "timestamp" ? v.at(-1) : get("timestamp"));
      const wpm = parseFloat(get("wpm")), acc = parseFloat(get("acc"));
      if (!at || !Number.isFinite(wpm) || !Number.isFinite(acc)) { skipped++; continue; }
      const mode = get("mode");
      rows.push({
        id: get("_id") || `mt-${at}`, at, wpm, acc, raw: num("rawWpm", wpm), consistency: num("consistency"),
        chars: (get("charStats") || "0;0;0;0").split(";").map(Number), mode, mode2: get("mode2") || "",
        duration: num("testDuration"), restarts: num("restartCount"), wasted: num("incompleteTestSeconds"),
        punctuation: get("punctuation") === "true", numbers: get("numbers") === "true",
        language: get("language") || "english", difficulty: get("difficulty") || "normal", source: "monkeytype",
      });
    }
    return { rows, skipped };
  }

  const api = { DEFAULTS, settings, load, save, results, sessions, toCSV, fromCSV,
    saveSettings: () => { save("settings", settings); sessions.keep(); } };
  root.Store = api;
  if (typeof module !== "undefined") module.exports = api;
})(globalThis);
