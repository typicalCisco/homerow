// Punctuation lessons, letter group lessons and code snippets. Edit freely: the app reads whatever is here.
// In `shapes`, w is a random word, W a capitalised one and 9 a digit. `marks` says which characters
// a lesson trains; they have to be accurate on their own, not just the text as a whole.
(function (root) {
  const LESSONS = [
    { id: "stops", title: "Commas and full stops", keys: ",.",
      tip: "Right middle finger drops to the comma, right ring finger to the full stop. Let the hand stay on J K L while the finger moves.",
      use: "A comma is a short pause inside a sentence. A full stop ends it.",
      shapes: ["w,", "w.", "w", "w,", "w."],
      sentences: ["I came, I saw, I went back to bed.", "The bread, the milk, and the eggs are in the bag.", "It rained all day. We stayed in.", "After lunch, the shop was quiet.", "Slow down, breathe, and start again.", "The road was long, dry, and empty.", "She read the note, smiled, and left.",
        "If it breaks, fix it. If it works, leave it.", "Red, green, blue, and white. Pick one.", "He ran, slipped, fell, and got up again.", "At noon, the bell rang. By one, the hall was empty.", "Yes, I know. No, I won't tell.", "In short, plan less, do more, rest well.", "Salt, pepper, oil, and heat. That is all.", "The phone, the keys, the card. Now go."] },
    { id: "capitals", title: "Capital letters", keys: "Shift",
      tip: "Hold Shift with the opposite hand: right Shift for letters on the left, left Shift for letters on the right. Press Shift first, then tap the letter.",
      use: "Capitals start sentences and mark names, days, months and places.",
      shapes: ["W", "w", "W", "W", "w"],
      sentences: ["Ama met Kofi in Kumasi on Monday.", "The Nile runs north through Egypt.", "In March, Lena moved from Oslo to Rome.", "Every Friday, Sam calls Aunt Joy.", "Mars, Venus, and Saturn were all visible.", "Paul and Rita study at Open Hall.",
        "Dr. Osei flew from Accra to New York in July.", "Mr. Bell and Mrs. Hall met Prince Henry.", "The BBC and NASA made a film about Mars.", "Tuesday, Wednesday, and Thursday are full.", "Lake Volta is in Ghana; Lake Chad is not.", "Send it to Room B, Floor C, Tower Hill.", "Java, Python, Rust, and Go are languages.", "I told Yaw that Esi and Adwoa left for Paris."] },
    { id: "apostrophe", title: "Apostrophes", keys: "'",
      tip: "Right little finger slides one key right of the semicolon. No Shift needed.",
      use: "It marks missing letters (don't) and ownership (Ama's book). \"Its\" takes one only when it means \"it is\".",
      shapes: ["w's", "don't", "w's", "it's", "we're", "can't", "I'm", "you'll", "they've"],
      sentences: ["It's late, and I don't think he's coming.", "The dog lost its ball, and it's upset.", "That's my sister's bike, isn't it?", "We're early, so they won't mind.", "You'll see why she didn't call.", "The boys' room is next to Ama's.",
        "I'd say she's right, but he'll say she isn't.", "Who's got Kwame's keys? They aren't in the car.", "It isn't that we won't; it's that we can't.", "The cat's bowl's empty, and she's not happy.", "Don't tell me what I shouldn't've heard.", "There's no reason they'd be late, is there?", "Yesterday's bread's fine; today's isn't ready.", "You've done what you could, haven't you?"] },
    { id: "ends", title: "Questions and exclamations", keys: "?!",
      tip: "Question mark: left Shift with the right little finger on the slash key. Exclamation mark: right Shift with the left little finger on 1.",
      use: "One mark is enough. A question inside a statement (\"I asked why\") takes a full stop.",
      shapes: ["w?", "w!", "w?", "w!", "w"],
      sentences: ["Who left the gate open?", "Stop! The paint is still wet.", "Are you sure? I can check again.", "What a day!", "Where did you put the keys?", "Look out! Did you see that?",
        "Really? You did it! How?", "What? No! Who told you that?", "Can we go now? Please! It's late!", "Ready? Set? Go!", "Why me? Why now? Why not!", "Is it on? Is it hot? Careful!", "You won! Did you hear? You won!", "Hello? Is anyone there? Hello!", "Help! Where's the switch? Quick!", "How far? How long? How much?"] },
    { id: "quotes", title: "Quotation marks", keys: "\"'",
      tip: "Double quotes are left Shift plus the apostrophe key, right little finger. Press Shift just before the key and let go just after.",
      use: "Double quotes hold someone's exact words. A quote inside a quote takes single marks.",
      shapes: ["\"w\"", "\"w", "w\"", "'w'", "\"W,\"", "\"w.\""],
      sentences: ["\"Come in,\" she said.", "He asked, \"Is this seat free?\"", "\"I heard him say 'never' twice,\" Ama said.", "The sign read \"Closed\" all week.", "\"Wait,\" he called, \"you forgot this.\"", "They call it \"the long way home.\"",
        "\"No,\" I said. \"Not yet.\"", "\"Who's there?\" she asked. \"It's me,\" he said.", "He typed \"yes\", then \"no\", then \"maybe\".", "\"I said 'left', not 'right',\" she sighed.", "The words \"free\" and \"easy\" sell well.", "\"Ready?\" \"Ready.\" \"Then go.\"", "She calls it 'the box'; I call it \"the bin\".", "\"Stop,\" he said, \"and read the word 'danger'.\""] },
    { id: "hyphens", title: "Hyphens and dashes", keys: "-",
      tip: "Right little finger reaches up to the key right of 0. It is a long stretch, so let the hand move and come back to home row.",
      use: "A hyphen joins words (well-known). A dash, typed here with a space on each side, sets off a thought.",
      shapes: ["w-w", "w-w", "w", "w-w-w", "well-w"],
      sentences: ["The two-hour trip took a full day.", "It was a well-known, last-minute fix.", "He had one rule - be on time.", "My sister-in-law is a part-time nurse.", "The old one - the red one - still works.", "Use an up-to-date, easy-to-read map.",
        "A ten-year-old boy won the 100-metre race.", "It's a low-cost, low-risk, high-reward plan.", "She re-read the well-worn, hand-written note.", "The north-east wind - cold, dry - blew all day.", "Twenty-one, thirty-two, forty-three, fifty-four.", "My mother-in-law's half-finished, full-size quilt.", "The check-in desk - not the drop-off - is open.", "A so-called self-made man with old-time manners."] },
    { id: "colons", title: "Colons and semicolons", keys: ";:",
      tip: "Your right little finger already rests here. Semicolon is a plain tap; colon adds left Shift.",
      use: "A colon introduces what follows. A semicolon links two full sentences that belong together.",
      shapes: ["w;", "w:", "w", "w;", "w:"],
      sentences: ["Bring three things: water, a hat, and a map.", "I wanted to stay; the others were tired.", "The result was clear: we had won.", "Some call it luck; I call it practice.", "Note: the office opens at noon.", "She had one goal: finish the race.",
        "Time: 10:30; place: Room 4; topic: safety.", "He was tired; she was not; they went on.", "Two rules: be kind; be on time.", "To do: read; write; rest.", "From: Ama; to: Kofi; subject: lunch.", "The score: 3:1; the mood: good.", "It was cold; it was dark; it was home.", "Pack this: soap; socks; one book: yours."] },
    { id: "parens", title: "Parentheses", keys: "()",
      tip: "Left Shift with the right ring finger on 9 to open and the right little finger on 0 to close. Hold Shift for each mark, not through the words.",
      use: "They hold an aside. The full stop goes outside unless the whole sentence is inside.",
      shapes: ["(w)", "(w", "w)", "w(w)", "(w)"],
      sentences: ["The hall (built last year) is already full.", "Call me later (after six).", "Water boils sooner up here (we are quite high).", "Bring a pen (or two).", "The trip was short (and cheap).", "(No one had told me.)",
        "Add salt (a little), oil (a lot), and rice (two cups).", "He (the tall one) spoke to her (the quick one).", "f(x) = g(h(x)) (see note)", "Area (m2) is length (m) times width (m).", "The first (and last) time (I hope) was in May.", "Run it (twice), save it (once), send it (now).", "Print(sum(range(10))) gives 45 (try it).", "We left (late), ate (badly), and slept (well)."] },
    { id: "slashes", title: "Slashes and underscores", keys: "/\\_",
      tip: "Slash: right little finger down. Backslash: little finger up and right. Underscore: left Shift plus the hyphen key.",
      use: "Slashes build paths and dates. Underscores join words in file and variable names.",
      shapes: ["w/w", "w_w", "/w/w", "w\\w", "w_w_w", "~/w"],
      sentences: ["Open ~/.config/hypr and edit the file.", "Save it as final_report_v2 in /home/shared.", "The old path was C:\\Users\\Public on that machine.", "Set max_line_width and tab_size first.", "The logs are in /var/log/app/today.", "Pick yes/no for each and/or question.",
        "cd ~/projects/web_app/src/main_page", "Date: 27/12/2026 or 2026/12/27?", "his/her, and/or, on/off, in/out, yes/no", "my_file_name_v3 and your_file_name_v4", "C:\\temp\\new_dir\\old_file", "https://example.org/docs/user_guide/", "/etc/hosts and /usr/local/bin/run_me", "left_side / right_side = side_ratio"] },
    { id: "brackets", title: "Brackets and braces", keys: "[]{}<>",
      tip: "Square brackets: right little finger, up and right of P. Add left Shift for braces. Angle brackets are Shift plus comma and full stop.",
      use: "Mostly for code: [] for lists, {} for blocks and maps, <> for tags and comparisons.",
      shapes: ["[w]", "{w}", "<w>", "w[9]", "{w: 9}", "[w, w]"],
      sentences: ["items[0] = {name: \"box\", size: 4}", "let point = {x: 1, y: [2, 3]}", "<b>Hello</b> <i>there</i>", "if (a < b) { swap(a, b) }", "grid[x][y] = cells[y][x]", "map<string, list<int>> table",
        "a[0] < b[1] && c[2] > d[3]", "{ [ ( < > ) ] }", "const x = {a: [1, 2], b: [3, 4]};", "<div><p>[draft]</p></div>", "for (i in [1, 2, 3]) { list[i] = {}; }", "type Box<T> = { item: T[] };", "data[\"key\"][0] = {on: true}", "if (x[i] > y[j]) { return [i, j]; }"] },
    { id: "digits", title: "Numbers", keys: "0-9",
      tip: "Each finger reaches straight up: 1 left little, 2 ring, 3 middle, 4 and 5 index; 6 and 7 right index, 8 middle, 9 ring, 0 little. Come back to home row every time.",
      use: "Read a long number in groups of two or three, not digit by digit.",
      shapes: ["9999", "99", "w99", "9.9", "99,999", "99:99"],
      sentences: ["Call 555 0142 before 17:30 on 28 June.", "The 1957 map shows 36 towns and 208 villages.", "Room 415 holds 60; room 416 holds 75.", "It took 3.14 hours to drive 289 km.", "Orders 1024, 1025, and 1027 shipped; 1026 did not.", "Mix 250 g with 375 ml, then wait 40 minutes.", "Bus 69 leaves at 06:48, 07:23, and 08:15.", "In 2026 we sold 13,579 units, up from 8,642.", "Page 90, line 17, column 63.", "Pi starts 3.14159 26535 89793.", "Flat 7, 120 High Road, postcode 40583.", "Scores: 98, 87, 76, 65, and 54."] },
    { id: "symbols", title: "Number-row symbols", keys: "@#$%^&*",
      tip: "Same finger as the digit, with the opposite Shift. Left hand: @ # $ %. Right hand: ^ & *.",
      use: "Look at the key once, then type it blind. These get quick with short daily repeats.",
      shapes: ["w@w", "#w", "$9", "99%", "w&w", "*w*", "^w"],
      sentences: ["Save 20% on tea & coffee today.", "It cost $45, up 5% from $43.", "Tag it #draft and email team@example.org.", "Use *bold* for titles & #labels.", "x^2 is not the same as x*2.", "About 60% chose plan #3 at $12.",
        "user@site.org paid $30 & got 15% off", "#1 is 50% of $200 & that's $100", "2^8 * 4 = 1024 & 2^10 = 1024", "@ama & @kofi: see #42 *today*", "5% of $80 is $4; 10% is $8", "*.txt & *.md & #tags", "a & b ^ c % d * e", "$5 @ 20% = $1 & $9 @ 10% = 90c"] },
    { id: "maths", title: "Plus, equals and friends", keys: "+=|`~",
      tip: "Equals is two keys right of 0; add Shift for plus. Pipe is Shift plus backslash. The backtick sits left of 1, and Shift makes it a tilde.",
      use: "Pipes chain shell commands. Backticks mark code in Markdown.",
      shapes: ["9+9=9", "w=w", "w|w", "`w`", "~w", "w+=9"],
      sentences: ["cat notes.txt | sort | uniq > list.txt", "total += price * 2", "a = b + c || d", "Run `ls -la ~` to see it all.", "x == y && y == z", "Type `git log | head` and press Enter.",
        "a += 1; b -= 2; c = a + b", "ls | grep `date` | wc", "x = y + z || w", "1 + 2 + 3 = 6 = 3 + 2 + 1", "~/bin | ~/lib | ~/src", "`a` | `b` | `c`", "if a == b || c == d", "n = n + 1 | m = m + n"] },
    { id: "review", title: "Everything together", keys: "all",
      tip: "Keep one steady pace. Slow down before a hard mark instead of rushing the easy letters.",
      use: "Aim for clean first and quick second. Repeat this one on different days.",
      shapes: ["w,", "\"w\"", "w's", "(w)", "w;", "w-w", "w?", "w: w", "w/w", "[w]", "W!"],
      sentences: ["\"Don't wait,\" he said; \"it's nearly six!\"", "Three items (see page 9): tea, sugar, and milk.", "Who's there? It's me - your well-meaning neighbour.", "She wrote: \"Meet me at 5, not 6.\"", "The file is ~/notes/to-do_list.txt; don't delete it!", "Is it 50% off, or $50 off? (Ask first.)", "Ama's plan was simple: sleep, eat, repeat.",
        "\"Who's in?\" he asked. (Nobody was.)", "Cost: $45 + 10% = $49.50; paid: 27/12.", "I'm half-asleep; you're wide-awake. Why?!", "Email me@example.org (not info@example.org)!", "Set x[0] = \"a\"; y = {b: 'c'}; done?", "~/my-notes/week_52.txt: \"rest, read, run\"", "50% + 50% = 100%; that's the easy bit!", "\"Wait - what?\" Ama said. \"It's only 9:15!\""] },
  ];

  const MARKS = { capitals: /[A-Z]/, digits: /[0-9]/, review: /[^a-z ]/ };
  for (const l of LESSONS) {
    const own = new Set(l.keys);
    l.marks = MARKS[l.id] ?? { test: (ch) => own.has(ch) };
  }

  const SNIPPETS = {
    python: [
`def read_lines(path):
    with open(path) as f:
        return [line.strip() for line in f if line.strip()]`,
`class Stack:
    def __init__(self):
        self.items = []

    def push(self, item):
        self.items.append(item)

    def pop(self):
        if not self.items:
            raise IndexError("empty stack")
        return self.items.pop()`,
`def fib(n, seen={}):
    if n < 2:
        return n
    if n not in seen:
        seen[n] = fib(n - 1) + fib(n - 2)
    return seen[n]`,
`counts = {}
for word in text.lower().split():
    counts[word] = counts.get(word, 0) + 1
top = sorted(counts.items(), key=lambda kv: -kv[1])[:10]`,
`import numpy as np

x = np.linspace(0, 10, 200)
y = np.exp(-x / 3) * np.cos(2 * x)
print(f"max {y.max():.3f} at x = {x[y.argmax()]:.2f}")`,
    ],
    javascript: [
`const debounce = (fn, ms = 200) => {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), ms);
  };
};`,
`async function getJSON(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(\`HTTP \${res.status}\`);
  return res.json();
}`,
`const groupBy = (items, key) =>
  items.reduce((out, item) => {
    (out[item[key]] ||= []).push(item);
    return out;
  }, {});`,
`document.querySelectorAll("button").forEach((btn) => {
  btn.addEventListener("click", () => {
    btn.classList.toggle("active");
  });
});`,
    ],
    bash: [
`#!/usr/bin/env bash
set -euo pipefail
for f in *.jpg; do
  name="\${f%.jpg}"
  convert "$f" -resize 50% "small/$name.png"
done`,
`backup() {
  local src="$1" dest="$2"
  mkdir -p "$dest"
  tar -czf "$dest/$(date +%F).tar.gz" "$src"
}`,
`if [[ -z "\${1:-}" ]]; then
  echo "usage: $0 <file>" >&2
  exit 1
fi`,
`find . -name "*.log" -mtime +7 -print0 |
  xargs -0 -r rm --
du -sh ./* | sort -h | tail -5`,
    ],
    rust: [
`fn largest(values: &[i32]) -> Option<i32> {
    let mut best = *values.first()?;
    for &v in values {
        if v > best {
            best = v;
        }
    }
    Some(best)
}`,
`#[derive(Debug, Clone)]
struct Point {
    x: f64,
    y: f64,
}

impl Point {
    fn dist(&self, other: &Point) -> f64 {
        ((self.x - other.x).powi(2) + (self.y - other.y).powi(2)).sqrt()
    }
}`,
`match input.trim().parse::<u32>() {
    Ok(n) if n > 0 => println!("got {n}"),
    Ok(_) => println!("zero is not allowed"),
    Err(e) => eprintln!("bad number: {e}"),
}`,
    ],
    c: [
`#include <stdio.h>

int main(void) {
    for (int i = 1; i <= 10; i++) {
        printf("%d squared is %d\\n", i, i * i);
    }
    return 0;
}`,
`void swap(int *a, int *b) {
    int tmp = *a;
    *a = *b;
    *b = tmp;
}`,
`struct node *push(struct node *head, int value) {
    struct node *n = malloc(sizeof(*n));
    if (n == NULL) {
        return head;
    }
    n->value = value;
    n->next = head;
    return n;
}`,
    ],
    matlab: [
`x = linspace(0, 2*pi, 100);
y = sin(x) .* exp(-x/4);
plot(x, y, 'LineWidth', 1.5);
xlabel('x'); ylabel('y');
grid on;`,
`function r = bisect(f, a, b, tol)
    while (b - a) / 2 > tol
        r = (a + b) / 2;
        if f(a) * f(r) < 0
            b = r;
        else
            a = r;
        end
    end
end`,
    ],
    sql: [
`SELECT c.name, COUNT(*) AS orders, SUM(o.total) AS spent
FROM customers c
JOIN orders o ON o.customer_id = c.id
WHERE o.created_at >= '2026-01-01'
GROUP BY c.name
HAVING SUM(o.total) > 100
ORDER BY spent DESC;`,
`CREATE TABLE results (
  id INTEGER PRIMARY KEY,
  wpm REAL NOT NULL,
  acc REAL CHECK (acc <= 100),
  taken_at TEXT DEFAULT CURRENT_TIMESTAMP
);`,
    ],
  };

  // Letter group lessons, for speed: the bits English words are made of, typed as one movement.
  // `where` says where a group counts: "any" place in a word, only at its "start", or only at its "end".
  const GROUPS = [
    { id: "pairs", title: "Common pairs", where: "any", groups: "th he in er an re on at en nd or es st te it".split(" "),
      tip: "Think of each pair as one movement, not two keys. TH and AN pass from hand to hand; ER, RE and IN roll across neighbouring fingers.",
      use: "Let the pairs run together inside each word, and keep the beat even from one word to the next.",
      sentences: ["The other three went there in the end.", "He then read the letter to his sister.", "An honest answer is better than a neat one.", "Her brother lent them the tent on the hill.", "They were here at ten and then went on.", "The best tea in the store is on the top shelf.", "One of the men sat near the rest of them.", "Send the note on the desk to the printer.", "It is the first test, and the hardest one yet.", "The interest rate went over ten percent.", "There is another street at the end of the road.", "Rita sent her mother an orange winter hat."] },
    { id: "threes", title: "Common threes", where: "any", groups: "the and ing ion ent for tha her ter ate ver all you his".split(" "),
      tip: "THE and AND change hands on every key, so they can be very quick. ION stays on the right hand: middle, ring, index.",
      use: "Read a word ahead. Your hands know these groups, so let your eyes move on while they finish.",
      sentences: ["The water and the weather were both getting colder.", "You all have the same information in your letter.", "They are waiting for the other version of the story.", "After the meeting, we all went for another long walk.", "His father and mother never forgot that evening.", "Are you going to the central station later this evening?", "That question went over the heads of all the students.", "She handed the form to the director and waited for the answer.", "Every winter, the whole village gathers for the lantern festival.", "You can create a better plan than that before the event.", "The painter spent all morning mixing the right shade of green.", "For this recipe, you need all the butter and half the water."] },
    { id: "endings", title: "Word endings", where: "end", groups: "ing tion ment ed ly ers ent ence able ness ity ive ate ous".split(" "),
      tip: "Start the ending before you have finished the word. TION is left index, then right middle, ring and index; roll through it.",
      use: "Speed drops at the end of long words. Push through the ending and straight into the space.",
      sentences: ["The management made an announcement about the payment.", "She quickly noticed the difference and corrected the mistake.", "Kindness and honesty are more valuable than cleverness.", "The players started training early and finished slowly.", "Nobody mentioned the possibility of another investment.", "The solution needed patience, attention, and a little creativity.", "Drivers complained loudly about the parking arrangement.", "His confidence and calmness made the interview enjoyable.", "The government promised action on education and employment.", "An active community is a safe and comfortable environment.", "They carefully separated the dangerous and expensive equipment.", "Reading daily is a reliable way of improving your concentration."] },
    { id: "beginnings", title: "Word beginnings", where: "start", groups: "con com pro pre dis int exp per res tra sta imp".split(" "),
      tip: "Come out of the space bar already aiming at the first three letters. CON and COM go left middle, right ring, right index.",
      use: "A fast start makes the whole word fast. Look at the next word while your thumb is on the space.",
      sentences: ["The company promised to complete the project this month.", "Please contact the person responsible for the contract.", "The professor explained the results of the experiment.", "It is impossible to predict the price of transport.", "Perhaps we should discuss the problem in private first.", "Students prepared a presentation on the internet and trade.", "The committee expects to respond to every complaint.", "Constant practice will improve your performance.", "Our products are protected during international transport.", "The staff compared the proposal with the previous contract.", "She started an interesting conversation with a stranger on the train.", "Imported computers are expensive, so protect them properly."] },
    { id: "chunks", title: "Longer chunks", where: "any", groups: "ation ight ould ough ther ever ment ence able ction port ress".split(" "),
      tip: "Four or five letters in one go. If a chunk breaks up, slow it down until it is smooth, then speed up again.",
      use: "These chunks turn long words into short ones: in-form-ation is three movements, not eleven keys.",
      sentences: ["You could have brought the other information last night.", "We thought the operation might take the whole night.", "They would rather travel together, even in rough weather.", "The report should mention every action the department took.", "Nevertheless, the right equipment made a real difference.", "I bought enough light bulbs for the whole apartment.", "Whatever happens, the reservation should be comfortable.", "Their father caught the last flight to the northern airport.", "She fought for better education throughout her life.", "The station might close, although nobody has confirmed it.", "In the address, he expressed support for a new direction.", "Everything in this section is important, so read it through."] },
  ];

  const api = { LESSONS, GROUPS, SNIPPETS };
  if (typeof module !== "undefined") module.exports = api;
  else Object.assign(root, api);
})(globalThis);
