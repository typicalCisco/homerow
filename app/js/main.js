// Wires the keyboard to the app and starts it.
Object.assign(pages, { test: () => Test.restart(), lessons: () => Lessons.draw(), doses: () => Library.draw(), stats: () => Stats.draw(), milestones: () => Awards.draw(), settings: drawSettings });

const input = $("#input");
input.addEventListener("beforeinput", (e) => {
  if (e.inputType === "insertCompositionText") return; // wait for the finished character
  e.preventDefault();
  if (e.inputType === "insertText" && e.data) for (const ch of e.data) Test.key(ch, e.timeStamp);
});
input.addEventListener("compositionend", (e) => {
  for (const ch of e.data) Test.key(ch, e.timeStamp);
  input.value = "";
});

document.addEventListener("keydown", (e) => {
  $("#caps").hidden = !e.getModifierState("CapsLock");
  if (document.querySelector("dialog[open]") || e.isComposing) return;
  if (e.key === "Escape") { e.preventDefault(); return Palette.open(); }
  if (page !== "test") return;
  const onButton = e.target instanceof HTMLButtonElement || e.target instanceof HTMLSelectElement;
  if (e.key === "Tab" && !e.shiftKey) { e.preventDefault(); return Test.restart({ keep: !!Test.repeat && !Test.t.done }); }
  const done = !Test.t || Test.t.done;
  if (e.key === "Enter") {
    if (onButton) return;
    e.preventDefault();
    if (done) {
      // A key pressed as the clock ran out should not skip the result.
      if (!$("#result").hidden && performance.now() - Test.endedAt > 400) $("#result .btn").click();
    } else if (e.shiftKey) {
      if (Test.started) { Test.t.finish(e.timeStamp - Test.started); Test.finish(); }
    } else Test.key("\n", e.timeStamp);
    return;
  }
  if (done || (onButton && e.key === " ")) return;
  if (e.key === "Backspace") {
    e.preventDefault();
    Test.back(e.ctrlKey || e.altKey);
  } else if (!e.ctrlKey && !e.metaKey && !["Shift", "Alt", "Tab"].includes(e.key)) Test.focus();
});

input.addEventListener("blur", () => { if (page === "test" && Test.t && !Test.t.done) $("#blur").hidden = !!document.querySelector("dialog[open]"); });
input.addEventListener("focus", () => { $("#blur").hidden = true; });
$("#typing").addEventListener("mousedown", (e) => { if (!(e.target instanceof HTMLButtonElement)) { e.preventDefault(); Test.focus(); } });
addEventListener("focus", () => Test.focus());
addEventListener("resize", () => { if (page === "test" && Test.t && !Test.t.done) Test.moveCaret(); });
document.addEventListener("mousemove", (e) => { if (e.movementX || e.movementY) document.body.style.cursor = "auto"; });
document.addEventListener("keydown", () => { document.body.style.cursor = ""; });

for (const b of document.querySelectorAll("[data-go]")) b.onclick = () => { Test.lesson = null; go(b.dataset.go); };
$("#badge").onclick = () => { Test.lesson = null; go("stats"); };
$("#session").onchange = (e) => {
  const id = e.target.value;
  drawSessions();
  e.target.blur();
  if (id === "+") newSession(); else useSession(id);
};
$("#restart").onclick = () => Test.restart();
$("#lang").onclick = () => Palette.open("language: ");
$("#themename").onclick = () => Palette.open("theme: ");

// On the web page, point to the version that works without internet.
$("#getapp").hidden = !location.protocol.startsWith("http");

(async () => {
  applyLook();
  await document.fonts.load("400 32px 'Roboto Mono'");
  await Store.results.all().catch(() => toast("Your saved results could not be opened."));
  await Dose.start().catch(() => toast("Your downloaded doses could not be opened."));
  drawSessions();
  drawBadge();
  go("test");
  if (globalThis.HISTORY && !Store.load("seeded", false)) {
    try { toast(await importCSV(HISTORY)); Store.save("seeded", true); drawBadge(); if (!Test.started) Test.restart(); } catch (err) { toast(err.message); }
  }
})();
