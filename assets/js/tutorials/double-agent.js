// Three looping six-second slides. Base attributes hold each finished scene, so
// the art still reads with its <animate> elements removed.
const D = 6;
const FONT = "ui-rounded,'Arial Rounded MT Bold',system-ui,sans-serif";
const C = {
  ink: "#0b1530",
  panel: "#1a2a55",
  line: "#3a5196",
  cream: "#fff4da",
  gold: "#ffc865",
  coral: "#ff7a62",
  mint: "#7be3be",
  sky: "#80c8ff",
};

const at = (times) => times.map((t) => +(t / D).toFixed(4)).join(";");
const ease = (n) => Array(n - 1).fill(".3 0 .2 1").join(";");
const timing = (times) =>
  `dur="${D}s" repeatCount="indefinite" calcMode="spline" keyTimes="${at(times)}" keySplines="${ease(times.length)}"`;
const animate = (attr, times, values) =>
  `<animate attributeName="${attr}" values="${values.join(";")}" ${timing(times)}/>`;
const transform = (type, times, values) =>
  `<animateTransform attributeName="transform" type="${type}" values="${values.join(";")}" ${timing(times)}/>`;

// Visible from a to b, or until the loop resets.
const show = (a, b = 5.75) =>
  animate("opacity", [0, a, a + 0.15, b, b + 0.15, D], [0, 0, 1, 1, 0, 0]);
const pop = (a) =>
  transform("scale", [0, a, a + 0.25, a + 0.45, D], [0.3, 0.3, 1.15, 1, 1]);
const popIn = (x, y, a, body) =>
  `<g transform="translate(${x} ${y})"><g>${show(a)}<g>${pop(a)}${body}</g></g></g>`;

const label = (x, y, size, fill, text) =>
  `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}">${text}</text>`;

const scene = (id, title, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 240" role="img" aria-labelledby="${id}-title" font-family="${FONT}" font-weight="800" text-anchor="middle"><title id="${id}-title">${title}</title><defs><radialGradient id="${id}-bg" cx=".5" cy=".35" r=".8"><stop offset="0" stop-color="#1b2b5e"/><stop offset="1" stop-color="${C.ink}"/></radialGradient><pattern id="${id}-dots" width="24" height="24" patternUnits="userSpaceOnUse"><circle cx="12" cy="12" r="1.2" fill="#8fa8ff" opacity=".16"/></pattern></defs><rect width="480" height="240" fill="url(#${id}-bg)"/><rect width="480" height="240" fill="url(#${id}-dots)"/>${body}</svg>`;

// Bust centred on 0,0, about 56 wide and 62 tall.
const eyes = (look = "") =>
  `<g fill="${C.ink}">${look}<circle cx="-7" cy="-7" r="2.8"/><circle cx="7" cy="-7" r="2.8"/></g>`;
const bust = (color, extra = "", look = "") =>
  `<path d="M-28 31C-28 15-15 11 0 11S28 15 28 31Z" fill="${color}"/><circle cy="-6" r="19" fill="#ffd9b3"/>${eyes(look)}<path d="M-6 3Q0 8 6 3" fill="none" stroke="${C.ink}" stroke-width="2.4" stroke-linecap="round"/>${extra}`;
const shifty = transform(
  "translate",
  [0, 2, 2.3, 3, 3.3, 4, 4.3, D],
  ["0 0", "0 0", "-4 0", "-4 0", "4 0", "4 0", "0 0", "0 0"],
);
const headset = `<path d="M-20-6a20 20 0 0 1 40 0" fill="none" stroke="${C.mint}" stroke-width="5"/><rect x="-25" y="-11" width="9" height="16" rx="4" fill="${C.mint}"/><rect x="16" y="-11" width="9" height="16" rx="4" fill="${C.mint}"/>`;
const hat = `<path d="M-15-17-11-34Q0-29 11-34L15-17Z" fill="#7c2e3f"/><path d="M-15-21H15V-16H-15Z" fill="${C.gold}"/><rect x="-27" y="-18" width="54" height="6" rx="3" fill="#7c2e3f"/>`;
const lens = `<g transform="translate(20 8)"><path d="M6 6 15 15" stroke="${C.gold}" stroke-width="5" stroke-linecap="round"/><circle r="9" fill="#bfe6ff" fill-opacity=".55" stroke="${C.gold}" stroke-width="4"/></g>`;

/* Slide 1: the same word reaches two of the three roles. */
const roleCard = (x, start, color, role, avatar, word, reveal) =>
  `<g transform="translate(${x} 0)"><g>${transform("translate", [0, start, start + 0.5, 5.6, D], ["0 250", "0 250", "0 0", "0 0", "0 250"])}
<rect x="-66" y="20" width="132" height="200" rx="16" fill="${C.panel}" stroke="${color}" stroke-width="3"/>
<circle cy="78" r="42" fill="${color}" opacity=".18"/><g transform="translate(0 80)">${avatar}</g>
${label(0, 145, 21, color, role)}
<g transform="translate(0 184)"><rect x="-54" y="-20" width="108" height="40" rx="9" fill="${C.ink}"/>
<g>${transform("scale", [0, reveal, reveal + 0.35, D], ["0 1", "0 1", "1 1", "1 1"])}${word}</g></g></g></g>`;
const secret = `<rect x="-54" y="-20" width="108" height="40" rx="9" fill="${C.gold}"/>${label(0, 9, 24, C.ink, "GUITAR")}`;
const unknown = `<rect x="-54" y="-20" width="108" height="40" rx="9" fill="#304680"/><g>${transform("rotate", [0, 3, 3.15, 3.3, 3.45, 3.6, D], [0, 0, -9, 9, -5, 0, 0])}${label(0, 10, 28, C.sky, "???")}</g>`;

const roles = scene(
  "double-agent-roles",
  "The Handler and Agent cards show the word guitar. The Analyst card shows question marks.",
  roleCard(88, 0.05, C.mint, "Handler", bust("#2f9d7c", headset), secret, 1) +
    roleCard(240, 0.2, C.coral, "Agent", bust("#c94b3c", hat, shifty), secret, 1.6) +
    roleCard(392, 0.35, C.sky, "Analyst", bust("#3d7fd0", lens), unknown, 2.3),
);

/* Slide 2: spoken questions, tapped answers, then a solve. */
const REPLIES = { Yes: C.mint, No: C.coral, Maybe: C.gold };
const rounds = [
  { from: 0.1, tap: 0.8, to: 1.45, ask: "Is it alive?", reply: "No", who: bust("#3d7fd0") },
  { from: 1.5, tap: 2.2, to: 2.85, ask: "Is it musical?", reply: "Yes", who: bust("#8a5bd6") },
  { from: 2.9, tap: 3.6, to: 4.15, ask: "Is it a toy?", reply: "Maybe", who: bust("#c94b3c", hat), agent: true },
];
const bubble = (color, text, size) =>
  `<path d="M106 38H292a14 14 0 0 1 14 14V98a14 14 0 0 1-14 14H106a14 14 0 0 1-14-14V88L76 82 92 72V52a14 14 0 0 1 14-14Z" fill="${color}"/>${label(199, 83, size, C.ink, text)}`;
const speaker = (who) => `<g transform="translate(44 84)">${who}</g>`;
const question = (q) =>
  `<g opacity="0">${show(q.from, q.to)}${speaker(q.who)}${bubble(q.agent ? "#ffd0c5" : C.cream, q.ask, 26)}${q.agent ? label(44, 136, 17, C.coral, "Agent") : ""}</g>`;

const press = (tap) =>
  transform("scale", [0, tap - 0.15, tap, tap + 0.25, D], [1, 1, 0.86, 1, 1]);
const flash = (tap) =>
  `<rect x="-52" y="-15" width="104" height="30" rx="9" fill="none" stroke="#fff" stroke-width="4" opacity="0">${animate("opacity", [0, tap - 0.1, tap, tap + 0.5, D], [0, 0, 1, 0, 0])}</rect>`;
const button = (y, color, text, tap) =>
  `<g transform="translate(392 ${y})"><g>${press(tap)}<rect x="-52" y="-15" width="104" height="30" rx="9" fill="${color}"/>${label(0, 6.5, 19, C.ink, text)}${flash(tap)}</g></g>`;
const phone =
  `<rect x="328" y="10" width="128" height="174" rx="18" fill="#101c3f" stroke="${C.line}" stroke-width="4"/>${label(392, 33, 17, C.mint, "Handler")}` +
  rounds
    .map((q) => ({ ...q, y: { Yes: 57, No: 91, Maybe: 125 }[q.reply] }))
    .map((q) => button(q.y, REPLIES[q.reply], q.reply, q.tap))
    .join("") +
  button(162, "#fff", "Solved!", 5);

const slot = (i) => 44 + i * 35.6;
const mark = (reply) =>
  `<rect x="-15" y="-15" width="30" height="30" rx="7" fill="${REPLIES[reply]}"/>${label(0, 7, 20, C.ink, reply[0])}`;
const tape =
  Array.from(
    { length: 12 },
    (_, i) =>
      `<rect x="${slot(i) - 15}" y="197" width="30" height="30" rx="7" fill="${C.ink}" stroke="${C.line}" stroke-width="2"/>`,
  ).join("") +
  ["No", "Yes", "No"]
    .map((r, i) => `<g transform="translate(${slot(i)} 212)">${mark(r)}</g>`)
    .join("") +
  rounds
    .map((q, i) => popIn(slot(i + 3), 212, q.tap + 0.1, mark(q.reply)))
    .join("");

const countdown = [
  [0, 0.9, 3],
  [0.95, 2.3, 2],
  [2.35, 3.7, 1],
]
  .map(
    ([a, b, n]) =>
      `<g opacity="0">${animate("opacity", a ? [0, a, a + 0.1, b, b + 0.05, D] : [0, 0.1, b, b + 0.05, D], a ? [0, 0, 1, 1, 0, 0] : [1, 1, 1, 0, 0])}${label(199, 165, 20, C.sky, `First letter in ${n}`)}</g>`,
  )
  .join("");
const clue = popIn(
  199,
  158,
  3.8,
  `<rect x="-94" y="-20" width="188" height="40" rx="20" fill="${C.gold}"/>${label(0, 8, 23, C.ink, "Starts with G")}`,
);

const questions = scene(
  "double-agent-questions",
  "Players ask questions. The Handler taps answers. The sixth answer reveals the first letter and someone solves guitar.",
  phone +
    rounds.map(question).join("") +
    `<g>${show(4.3)}${speaker(bust("#3d7fd0"))}${bubble("#fff", "Guitar!", 36)}</g>` +
    countdown +
    clue +
    tape,
);

/* Slide 3: votes land, the middle suspect is unmasked, points appear. */
const suspect = (x, color, name, extra = "", border = "") =>
  `<g transform="translate(${x} 0)">${extra}<rect x="-60" y="18" width="120" height="146" rx="16" fill="${C.panel}" stroke="${C.line}" stroke-width="3">${border}</rect><g transform="translate(0 66)">${bust(color)}</g>${label(0, 126, 19, C.cream, name)}</g>`;
const dim = (body) =>
  `<g opacity=".5">${animate("opacity", [0, 2.9, 3.2, 5.7, D], [1, 1, 0.5, 0.5, 1])}${body}</g>`;
const vote = (x, start) =>
  `<g transform="translate(${x} 146)"><g>${show(start)}<g>${transform("translate", [0, start, start + 0.45, D], [`${(240 - x) * 0.6} 90`, `${(240 - x) * 0.6} 90`, "0 0", "0 0"])}<circle r="12" fill="${C.gold}"/><path d="M-5 0-1 4 6-4" fill="none" stroke="${C.ink}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/></g></g></g>`;
const badge = (x, start, color, text, points) =>
  popIn(
    x,
    203,
    start,
    `<rect x="-106" y="-22" width="212" height="44" rx="22" fill="${color}"/>${label(-26, 7, 20, C.ink, text)}<circle cx="80" r="17" fill="${C.ink}"/>${label(79, 7, 20, color, points)}`,
  );
const glow = `<rect x="-68" y="10" width="136" height="162" rx="22" fill="${C.coral}" opacity=".45">${animate("opacity", [0, 2.9, 3.2, 3.7, 4.2, 4.7, 5.7, D], [0, 0, 0.6, 0.25, 0.6, 0.25, 0.45, 0])}</rect>`;

const accusations = scene(
  "double-agent-vote",
  "Three of four votes land on Zoe, who is caught as the Agent. Solving earns two points and a correct vote earns one.",
  dim(suspect(88, "#3d7fd0", "Ava") + vote(88, 0.9)) +
    dim(suspect(392, "#8a5bd6", "Max")) +
    suspect(
      240,
      "#c94b3c",
      "Zoe",
      glow,
      animate("stroke", [0, 2.9, 3.1, 5.7, D], [C.line, C.line, C.coral, C.coral, C.line]),
    ) +
    vote(212, 0.4) +
    vote(240, 1.4) +
    vote(268, 1.9) +
    `<g transform="translate(240 66)"><g>${show(2.9)}<g>${transform("translate", [0, 2.9, 3.25, D], ["0 -50", "0 -50", "0 0", "0 0"])}${hat}</g></g></g>` +
    popIn(
      240,
      88,
      3.3,
      `<g transform="rotate(-5)"><rect x="-68" y="-15" width="136" height="30" rx="8" fill="${C.coral}" stroke="${C.cream}" stroke-width="3"/>${label(0, 7.5, 22, C.ink, "CAUGHT!")}</g>`,
    ) +
    badge(124, 3.8, C.mint, "Word solved", "+2") +
    badge(356, 4.1, C.gold, "Right vote", "+1"),
);

export default [
  {
    title: "Keep your role secret",
    text: "The Handler and the Agent know the word. The Agent tries to throw you off.",
    art: roles,
  },
  {
    title: "“Is it musical?”",
    text: "Ask yes or no questions out loud. The Handler taps Solved when you guess the word.",
    art: questions,
  },
  {
    title: "Who steered you wrong?",
    text: "Vote for the Agent. A correct vote earns a point, even if the Agent escapes on a tie.",
    art: accusations,
  },
];
