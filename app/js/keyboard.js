// A US QWERTY keyboard, used for finger hints and for the weak-key map.
const ROWS = ["`~ 1! 2@ 3# 4$ 5% 6^ 7& 8* 9( 0) -_ =+", "qQ wW eE rR tT yY uU iI oO pP [{ ]} \\|",
  "aA sS dD fF gG hH jJ kK lL ;: '\"", "zZ xX cC vV bB nN mM ,< .> /?"].map((r) => r.split(" "));
const FINGERS = [["left little finger", "`1qaz"], ["left ring finger", "2wsx"], ["left middle finger", "3edc"],
  ["left index finger", "45rtfgvb"], ["right index finger", "67yuhjnm"], ["right middle finger", "8ik,"],
  ["right ring finger", "9ol."], ["right little finger", "0-=p[]\\;'/"]];

function whereIs(ch) {
  if (ch === " ") return { key: " ", shift: null, finger: "either thumb" };
  if (ch === "\n") return { key: "\n", shift: null, finger: "right little finger" };
  for (const k of ROWS.flat()) {
    if (!k.includes(ch)) continue;
    const finger = FINGERS.find(([, keys]) => keys.includes(k[0]))[0];
    return { key: k[0], finger, shift: k[1] === ch ? (finger.startsWith("left") ? "right" : "left") : null };
  }
  return null; // not on this layout
}

/** Draw the keys; dress(node, key) can colour each one. */
function drawKeyboard(into, dress = () => {}) {
  const key = (k, cls = "") => {
    const letter = /[a-z]/.test(k[0]);
    const n = el("div.key" + cls, { "data-key": k[0] }, letter ? k[0] : el("span", {}, k[1], el("br"), k[0]));
    dress(n, k);
    return n;
  };
  const wide = (label, id) => el("div.key.wide", { "data-key": id }, label);
  into.replaceChildren(
    ...ROWS.map((row, i) => el("div.krow", {},
      i === 3 ? wide("shift", "left") : null, row.map((k) => key(k)),
      i === 2 ? wide("enter", "\n") : null, i === 3 ? wide("shift", "right") : null)),
    el("div.krow", {}, el("div.key.space", { "data-key": " " }, "")));
}

function hintKey(into, ch) {
  if (!into.childElementCount) { drawKeyboard(into); into.append(el("div", { id: "finger" })); }
  for (const n of into.querySelectorAll(".next")) n.classList.remove("next");
  const at = ch && whereIs(ch);
  $("#finger").textContent = at ? at.finger + (at.shift ? `, with ${at.shift} shift` : "") : "";
  if (!at) return;
  for (const n of into.querySelectorAll(".key")) {
    if (n.dataset.key === at.key || n.dataset.key === at.shift) n.classList.add("next");
  }
}
