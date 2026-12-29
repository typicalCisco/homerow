// Milestones: speed, tests, days in a row, time and lessons. They are worked out from your saved results each time,
// so earlier and imported results count without a celebration, and only a test that reaches a new one gets one.
(function (root) {
  const STEPS = {
    speed: Array.from({ length: 24 }, (_, i) => 20 + i * 10),
    tests: [10, 50, 100, 250, 500, 1000, 2500, 5000, 10000, 25000],
    streak: [3, 7, 14, 30, 60, 100, 200, 365, 500, 1000],
    time: [1, 5, 10, 25, 50, 100, 250, 500, 1000], // hours
  };
  const MIN_ACC = 90, MIN_SECONDS = 5; // a speed counts from here, so one lucky word is not a record
  const many = (n, one) => `${n.toLocaleString("en")} ${one}${n === 1 ? "" : "s"}`;
  const LABEL = { speed: (n) => `${n} wpm`, tests: (n) => many(n, "test"), streak: (n) => `${n} days in a row`, time: (n) => many(n, "hour"), lessons: (n) => many(n, "lesson") };

  /** Calendar days as whole numbers, so that days in a row differ by one, also when the clocks change. */
  const dayOf = (at) => { const d = new Date(at); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5; };

  /** rows: all results. isText: which of them have a comparable speed. lessonDays: days (from dayOf) with a lesson round.
   *  lessons: {done, total}. Gives a group for each kind: {id, value, steps: [{n, label, done, at}]}; at is null if unknown. */
  function milestones({ rows, isText = () => true, lessonDays = [], lessons = { done: 0, total: 0 }, now = Date.now() }) {
    const old = [...rows].sort((a, b) => a.at - b.at);
    const group = (id, value, reached, ns = STEPS[id]) => ({ id, value, steps: ns.map((n) => { const at = reached(n); return { n, label: LABEL[id](n), done: at !== undefined, at: at ?? null }; }) });

    const fair = old.filter((r) => isText(r) && r.acc >= MIN_ACC && r.duration >= MIN_SECONDS);
    let sum = 0;
    const hours = old.map((r) => ({ at: r.at, sum: (sum += (r.duration || 0) + (r.wasted || 0)) / 3600 }));

    const days = new Map(lessonDays.map((d) => [d, null])); // day -> when it was first typed on, if known
    for (const r of old) if (!days.get(dayOf(r.at))) days.set(dayOf(r.at), r.at);
    const runs = [];
    for (const d of [...days.keys()].sort((a, b) => a - b)) runs.push({ d, at: days.get(d) ?? null, n: runs.at(-1)?.d === d - 1 ? runs.at(-1).n + 1 : 1 });
    const last = runs.at(-1), longest = runs.reduce((a, r) => Math.max(a, r.n), 0);

    const sizes = [1, 5, 10, 15].filter((n) => n < lessons.total).concat(lessons.total || []);
    return [
      group("speed", fair.reduce((a, r) => Math.max(a, r.wpm), 0), (n) => fair.find((r) => r.wpm >= n)?.at),
      group("tests", old.length, (n) => old[n - 1]?.at),
      { ...group("streak", last && last.d >= dayOf(now) - 1 ? last.n : 0, (n) => runs.find((r) => r.n >= n)?.at), longest },
      group("time", sum / 3600, (n) => hours.find((h) => h.sum >= n)?.at),
      group("lessons", lessons.done, (n) => (lessons.done >= n ? null : undefined), sizes),
    ];
  }

  /** What was reached between two looks: the highest new step of each group, with the one after it. */
  const newSteps = (before, after) => after.flatMap((g, i) => {
    const step = g.steps.findLast((s, k) => s.done && !before[i].steps[k].done);
    return step ? [{ id: g.id, ...step, next: g.steps.find((s) => !s.done)?.label ?? null }] : [];
  });

  const api = { milestones, newSteps, dayOf };
  if (typeof module !== "undefined") module.exports = api;
  else Object.assign(root, api);
})(globalThis);
