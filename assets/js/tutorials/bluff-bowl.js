// Bluff Bowl tutorial: three slides, six seconds each.
// Every element's static attributes show the finished scene, so the art still
// explains the game when the <animate> elements are removed or unsupported.
const EASE = ".25 .8 .3 1";

// Animate an attribute over the six-second loop. frames: [seconds, value], ...
function timing(frames, step) {
  const times = frames.map(([t]) => +(t / 6).toFixed(4)).join(";");
  const values = frames.map(([, v]) => v).join(";");
  const mode = step
    ? 'calcMode="discrete"'
    : `calcMode="spline" keySplines="${Array(frames.length - 1).fill(EASE).join(";")}"`;
  return `values="${values}" keyTimes="${times}" ${mode} dur="6s" repeatCount="indefinite"`;
}
const anim = (name, ...frames) => `<animate attributeName="${name}" ${timing(frames)}/>`;
const step = (name, ...frames) => `<animate attributeName="${name}" ${timing(frames, true)}/>`;
const move = (type, ...frames) =>
  `<animateTransform attributeName="transform" type="${type}" ${timing(frames)}/>`;
const pop = (t) => move("scale", [0, 0], [t, 0], [t + 0.25, 1.2], [t + 0.5, 1], [6, 1]);
const fadeIn = (t) => anim("opacity", [0, 0], [t, 0], [t + 0.3, 1], [6, 1]);

const svg = (id, label, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 240" role="img" aria-label="${label}" font-family="system-ui,-apple-system,'Segoe UI',sans-serif" font-weight="800">
<defs>
<linearGradient id="${id}-bg" x2="1" y2="1"><stop stop-color="#0b1733"/><stop offset="1" stop-color="#0a2b42"/></linearGradient>
<linearGradient id="${id}-gold" x2="0" y2="1"><stop stop-color="#ffe878"/><stop offset="1" stop-color="#ffa92e"/></linearGradient>
<linearGradient id="${id}-teal" x2="1" y2="1"><stop stop-color="#2ff0c0"/><stop offset="1" stop-color="#0aa5b5"/></linearGradient>
</defs>
<rect width="480" height="240" fill="url(#${id}-bg)"/>
<circle cx="240" cy="130" r="150" fill="#14526a" opacity=".28"/>
${body}
</svg>`;

const face = (color, mood) =>
  `<circle r="21" fill="${color}" stroke="#0b1733" stroke-width="3"/><circle cx="-7" cy="-4" r="3" fill="#0b1733"/><circle cx="7" cy="-4" r="3" fill="#0b1733"/>` +
  (mood === "happy"
    ? '<path d="M-9 5Q0 16 9 5Z" fill="#0b1733"/>'
    : '<ellipse cy="9" rx="4.5" ry="5.5" fill="#0b1733"/>');

// 1. Type a fake answer, lock it in, and it drops into the bowl.
const letters = [..."CHERRY"]
  .map((letter, i) => {
    const t = 0.7 + i * 0.27;
    return `<text x="${182 + i * 19}" y="123" text-anchor="middle" font-size="22" fill="#0b1733">${letter}${step("opacity", [0, 0], [t, 1], [6, 1])}</text>`;
  })
  .join("");
const write = svg(
  "bbowl1",
  "A player types the fake answer Cherry on a phone, and it drops into a golden bowl",
  `<rect x="18" y="12" width="444" height="46" rx="14" fill="url(#bbowl1-teal)"/>
<text x="240" y="43" text-anchor="middle" font-size="23" fill="#0b1733">Which fruit was a “love apple”?</text>
<g transform="translate(78 146)">
<path d="M-12-50H12M0-50V-40M33-34L40-41" stroke="#8fb6cc" stroke-width="7" stroke-linecap="round"/>
<circle r="42" fill="#fff" stroke="#8fb6cc" stroke-width="5"/>
<circle r="31" fill="none" stroke="#dbe7ee" stroke-width="9"/>
<circle r="31" fill="none" stroke="#ff6b6b" stroke-width="9" stroke-dasharray="195" stroke-dashoffset="-65" transform="rotate(-90)">${anim("stroke-dashoffset", [0, 0], [3.2, -130], [6, -130])}</circle>
<g transform="rotate(120)"><path d="M0 5V-22" stroke="#0b1733" stroke-width="5" stroke-linecap="round"/>${move("rotate", [0, 0], [3.2, 240], [6, 240])}</g>
<circle r="5" fill="#0b1733"/>
</g>
<g>
<rect x="154" y="70" width="152" height="180" rx="20" fill="#050b1c" stroke="#5c7fa3" stroke-width="4"/>
<rect x="164" y="82" width="132" height="168" rx="10" fill="#17496a"/>
<rect x="169" y="97" width="122" height="38" rx="8" fill="#fff" stroke="#ffdf58" stroke-width="3"/>
${letters}
<rect x="172" y="104" width="3" height="24" fill="#ff5f8a" opacity="0">${step("opacity", [0, 1], [2.6, 0], [6, 0])}${step("x", [0, 172], ...[..."CHERRY"].map((_, i) => [0.7 + i * 0.27, 192 + i * 19]), [6, 287])}</rect>
<g transform="translate(230 170)"><g>
<rect x="-61" y="-21" width="122" height="42" rx="12" fill="url(#bbowl1-gold)"/><text y="7" text-anchor="middle" font-size="20" fill="#0b1733">LOCK IN</text>
${move("scale", [0, 1], [2.75, 1], [2.95, 0.87], [3.2, 1], [6, 1])}</g></g>
<circle cx="230" cy="170" r="20" fill="none" stroke="#fff" stroke-width="4" opacity="0">${anim("r", [0, 12], [2.9, 12], [3.5, 62], [6, 62])}${anim("opacity", [0, 0], [2.85, 0], [2.95, 0.9], [3.5, 0], [6, 0])}</circle>
</g>
<g transform="translate(392 0)">
<g transform="translate(0 124)"><g>
<g transform="rotate(-7)"><rect x="-50" y="-22" width="100" height="44" rx="9" fill="#fff" stroke="#ff5f8a" stroke-width="4"/><text y="7" text-anchor="middle" font-size="20" fill="#d3235c">CHERRY</text></g>
${move("translate", [0, "-162 0"], [3.1, "-162 0"], [3.8, "0 -36"], [4.3, "0 5"], [4.6, "0 0"], [6, "0 0"])}${anim("opacity", [0, 0], [3.1, 0], [3.3, 1], [6, 1])}</g></g>
<g transform="translate(0 222)"><g>
<path d="M-54-72Q-84-70-72-46Q-64-32-46-32M54-72Q84-70 72-46Q64-32 46-32" fill="none" stroke="#ffb933" stroke-width="9"/>
<path d="M-62-84H62Q60-22 12-16V-6H34V6H-34V-6H-12V-16Q-60-22-62-84Z" fill="url(#bbowl1-gold)"/>
<rect x="-68" y="-90" width="136" height="14" rx="7" fill="#fff0a0"/>
<path d="M-36-62Q-18-68 0-56Q18-68 36-62Q36-42 18-42Q6-42 0-50Q-6-42-18-42Q-36-42-36-62Z" fill="#2a1d54"/><circle cx="-17" cy="-54" r="4" fill="#6ff0dc"/><circle cx="17" cy="-54" r="4" fill="#6ff0dc"/>
${move("scale", [0, "1 1"], [4.2, "1 1"], [4.4, "1.07 .9"], [4.75, "1 1"], [6, "1 1"])}</g></g>
<g stroke="#ffe878" stroke-width="5" stroke-linecap="round"><path d="M-62 96L-70 84M0 84V70M62 96L70 84"/>${anim("opacity", [0, 0], [4.2, 0], [4.5, 1], [6, 1])}</g>
</g>`,
);

// 2. Your own bluff refuses the tap, so vote for another answer.
const row = (y, letter, word, extra = "", motion = "") =>
  `<g>${motion}<rect x="24" y="${y}" width="432" height="50" rx="13" fill="#f7fbff"/>${extra}<circle cx="54" cy="${y + 25}" r="17" fill="#123e47"/><text x="54" y="${y + 32}" text-anchor="middle" font-size="20" fill="#fff">${letter}</text><text x="86" y="${y + 33}" font-size="24" fill="#0b1733">${word}</text></g>`;
const shake = move(
  "translate",
  [0, "0 0"],
  [1.5, "0 0"],
  [1.6, "-9 0"],
  [1.72, "9 0"],
  [1.84, "-6 0"],
  [1.96, "0 0"],
  [6, "0 0"],
);
const vote = svg(
  "bbowl2",
  "A player cannot tap their own bluff, Cherry, so they vote for Tomato",
  `<text x="24" y="42" font-size="25" fill="#fff">Which one is true?</text>
<rect x="296" y="26" width="160" height="14" rx="7" fill="#264a69"/>
<rect x="296" y="26" width="80" height="14" rx="7" fill="#ffdf58">${anim("width", [0, 160], [4, 60], [6, 60])}</rect>
${row(60, "A", "PLUM")}
${row(
  118,
  "B",
  "CHERRY",
  `<rect x="24" y="118" width="432" height="50" rx="13" fill="#c5d0da" stroke="#ff5f8a" stroke-width="4" stroke-dasharray="10 7"/><rect x="294" y="127" width="150" height="32" rx="16" fill="#d3235c"/><text x="369" y="149" text-anchor="middle" font-size="18" fill="#fff">YOUR BLUFF</text>`,
  shake,
)}
${row(
  176,
  "C",
  "TOMATO",
  `<g><rect x="24" y="176" width="432" height="50" rx="13" fill="url(#bbowl2-gold)" stroke="#fff" stroke-width="4"/>${fadeIn(3.55)}</g><g transform="translate(369 201)"><g><rect x="-75" y="-16" width="150" height="32" rx="16" fill="#123e47"/><text y="6" text-anchor="middle" font-size="18" fill="#fff">YOUR VOTE</text>${pop(3.7)}</g></g>`,
)}
<g transform="translate(250 143)" fill="none" stroke="#d3235c" stroke-width="8" stroke-linecap="round" opacity="0"><path d="M-12-12L12 12M12-12L-12 12"/>${anim("opacity", [0, 0], [1.45, 0], [1.6, 1], [2.3, 1], [2.6, 0], [6, 0])}</g>
<circle cx="250" cy="198" r="20" fill="none" stroke="#fff" stroke-width="5" opacity="0">${anim("r", [0, 8], [3.5, 8], [4.2, 52], [6, 52])}${anim("opacity", [0, 0], [3.45, 0], [3.55, 1], [4.2, 0], [6, 0])}</circle>
<g transform="translate(250 200)"><g>
<g transform="rotate(-14)"><path d="M-7 4Q-7-4 0-4Q7-4 7 4V21L22 25Q30 28 28 37L24 56H-3L-18 35Q-20 27-12 28L-7 32Z" fill="#ffd2a6" stroke="#0b1733" stroke-width="4" stroke-linejoin="round"/></g>
${move("translate", [0, "90 40"], [0.4, "90 40"], [1.3, "0 -48"], [1.5, "0 -58"], [1.75, "0 -46"], [2.5, "0 -46"], [3.3, "0 10"], [3.5, "0 0"], [3.8, "0 6"], [6, "0 6"])}</g></g>`,
);

// 3. Reveal: +2 for the truth, +1 for each person fooled.
const scorer = (x, color, mood, name, points, t) =>
  `<g transform="translate(${x} 137)"><g>${face(color, mood)}<text y="42" text-anchor="middle" font-size="17" fill="#0b1733">${name}</text>${move("translate", [0, "0 150"], [t, "0 150"], [t + 0.5, "0 -8"], [t + 0.75, "0 0"], [6, "0 0"])}</g></g>
<g transform="translate(${x + 32} 116)"><g><rect x="-21" y="-16" width="42" height="32" rx="10" fill="#0b1733"/><text y="8" text-anchor="middle" font-size="22" fill="#ffdf58">${points}</text>${pop(t + 0.7)}</g></g>`;
const score = svg(
  "bbowl3",
  "Finding the truth earns you 2 points. Your bluff fools Mia and Leo for 1 point each. You earn 4 in total.",
  `<g transform="translate(125 0)"><g>
<rect x="-107" y="14" width="214" height="172" rx="18" fill="url(#bbowl3-teal)" stroke="#fff" stroke-width="4"/>
<rect x="-62" y="24" width="124" height="28" rx="14" fill="#0b1733"/><path d="M-46 38L-40 44L-29 32" fill="none" stroke="#2ff0c0" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><text x="14" y="45" text-anchor="middle" font-size="18" fill="#fff">TRUTH</text>
<text y="86" text-anchor="middle" font-size="31" fill="#0b1733">TOMATO</text>
${move("scale", [0, "0 1"], [0.15, "0 1"], [0.55, "1.06 1"], [0.8, "1 1"], [6, "1 1"])}</g></g>
<g transform="translate(355 0)"><g>
<rect x="-107" y="14" width="214" height="172" rx="18" fill="#ff8fae" stroke="#fff" stroke-width="4"/>
<rect x="-72" y="24" width="144" height="28" rx="14" fill="#0b1733"/><text y="45" text-anchor="middle" font-size="18" fill="#fff">YOUR BLUFF</text>
<text y="86" text-anchor="middle" font-size="31" fill="#0b1733">CHERRY</text>
${move("scale", [0, "0 1"], [1.7, "0 1"], [2.1, "1.06 1"], [2.35, "1 1"], [6, "1 1"])}</g></g>
${scorer(117, "#ffdf58", "happy", "YOU", "+2", 0.8)}
${scorer(300, "#b79bff", "fooled", "MIA", "+1", 2.3)}
${scorer(396, "#ff9d42", "fooled", "LEO", "+1", 2.8)}
<g transform="translate(240 212)"><g>
<rect x="-120" y="-19" width="240" height="38" rx="19" fill="url(#bbowl3-gold)"/><text y="8" text-anchor="middle" font-size="23" fill="#0b1733">YOU SCORE +4</text>
${pop(4)}</g></g>
<g fill="#ffdf58"><path d="M84 200l4 9 9 4-9 4-4 9-4-9-9-4 9-4z"/><path d="M396 200l4 9 9 4-9 4-4 9-4-9-9-4 9-4z"/><circle cx="52" cy="213" r="5" fill="#ff5f8a"/><circle cx="428" cy="213" r="5" fill="#2ff0c0"/>${fadeIn(4.3)}</g>`,
);

export default [
  {
    title: "Write a believable fake",
    text: "A love apple? Try “cherry.” Make up a fake answer your friends might buy.",
    art: write,
  },
  {
    title: "Vote for the truth",
    text: "Pick the real answer from the bluffs. You can’t vote for your own.",
    art: vote,
  },
  {
    title: "Fool friends, earn points",
    text: "Get 2 for finding or writing the truth, plus 1 for each player you fool.",
    art: score,
  },
];
