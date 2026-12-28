// Punchline tutorial: three looping 6s scenes. Every base attribute describes
// the finished scene, so removing the SMIL elements leaves a complete picture.
const ink = "#18162a";
const amber = "#ffc46b";
const aqua = "#8fe3ee";
const red = "#d7264e";
const gold = "#ffed8b";

const n = (value) => +value.toFixed(3);

// Animate an attribute on the shared 6s loop, with key times in seconds.
const loop = (attribute, values, seconds) =>
  `<animate attributeName="${attribute}" values="${values.join(";")}" keyTimes="${seconds.map((s) => n(s / 6)).join(";")}" dur="6s" repeatCount="indefinite"/>`;

const move = (type, values, seconds) =>
  `<animateTransform attributeName="transform" type="${type}" values="${values.join(";")}" keyTimes="${seconds.map((s) => n(s / 6)).join(";")}" dur="6s" repeatCount="indefinite"/>`;

// Bounce something in around its own center, then fade it before the loop.
const pop = (x, y, at, body, tilt = 0) =>
  `<g transform="translate(${x} ${y}) rotate(${tilt})"><g>${body}${loop("opacity", [0, 0, 1, 1, 0], [0, at, at + 0.15, 5.75, 6])}${move("scale", [0.4, 0.4, 1.15, 1, 1], [0, at, at + 0.2, at + 0.35, 6])}</g></g>`;

const label = (x, y, size, fill, text, extra = "") =>
  `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" text-anchor="middle" ${extra}>${text}</text>`;

const face = (color, smile = "M-6 4Q0 12 6 4") =>
  `<circle r="17" fill="${color}"/><circle cx="-6" cy="-3" r="2.5" fill="${ink}"/><circle cx="6" cy="-3" r="2.5" fill="${ink}"/><path d="${smile}" fill="none" stroke="${ink}" stroke-width="3" stroke-linecap="round"/>`;

const mystery = (color) =>
  `<circle r="17" fill="${color}"/>${label(0, 8, 23, ink, "?")}`;

const tick = `<circle r="10" fill="#47dc92" stroke="#0b1230" stroke-width="3"/><path d="M-4.5 0l3 3.5L5-3.5" fill="none" stroke="${ink}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`;

// The navy stage, its spotlight and the club's red curtains.
const stage = (id, name, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 240" role="img" aria-label="${name}" font-family="system-ui,sans-serif" font-weight="800">
<defs>
<radialGradient id="${id}-glow" cx=".5" cy="0" r=".9"><stop stop-color="#3b3f86"/><stop offset="1" stop-color="#0b1230"/></radialGradient>
<linearGradient id="${id}-drape" x2="14" gradientUnits="userSpaceOnUse" spreadMethod="reflect"><stop stop-color="#5c0d28"/><stop offset="1" stop-color="#c02a4d"/></linearGradient>
</defs>
<rect width="480" height="240" fill="#0b1230"/><rect width="480" height="240" fill="url(#${id}-glow)"/>
<path d="M0 0H26Q24 130 10 240H0Z" fill="url(#${id}-drape)"/><path d="M480 0H454Q456 130 470 240H480Z" fill="url(#${id}-drape)"/>
${body}
</svg>`;

// One writing card: a prompt, an answer that types itself and its two writers.
const writing = (id, x, color, prompt, answer, width, from, to, rival) => {
  const left = (184 - width) / 2;
  return `<g transform="translate(${x} 48)">
<rect width="196" height="170" rx="16" fill="${color}"/>
${label(98, 29, 18, ink, prompt[0])}${label(98, 51, 18, ink, prompt[1])}
<rect x="10" y="64" width="176" height="44" rx="10" fill="#fff"/>
<clipPath id="${id}"><rect x="10" y="64" width="176" height="44">${loop("width", [left - 6, left - 6, left + width, left + width], [0, from, to, 6])}</rect></clipPath>
<text x="${left + 6}" y="93" font-size="20" fill="${red}" textLength="${width}" lengthAdjust="spacingAndGlyphs" clip-path="url(#${id})">${answer}</text>
<rect x="${left + width + 10}" y="74" width="3" height="24" rx="1.5" fill="${ink}" opacity="0">${loop("x", [left + 4, left + 4, left + width + 10, left + width + 10], [0, from, to, 6])}${loop("opacity", [0, 0, 1, 1, 0, 0], [0, from - 0.05, from, to + 0.2, to + 0.25, 6])}</rect>
<g transform="translate(36 139)">${face("#fff")}</g>${label(78, 146, 18, ink, "You")}
${label(108, 147, 22, ink, "+")}
<g transform="translate(142 139)">${mystery(rival)}</g>
${pop(180, 66, to + 0.25, tick)}
</g>`;
};

const write = stage(
  "punchline-write",
  "Two prompts, each shared by you and a mystery rival, with your answers being typed",
  `<rect x="42" y="18" width="396" height="14" rx="7" fill="#2a3163"/>
<rect x="42" y="18" width="150" height="14" rx="7" fill="${gold}">${loop("width", [396, 150], [0, 6])}</rect>
${writing("punchline-type-a", 38, amber, ["What your dog", "would name you"], "Snack Butler", 128, 0.6, 2.2, "#ff8f7a")}
${writing("punchline-type-b", 246, aqua, ["A rejected flavor", "of toothpaste"], "Garlic Mint", 114, 2.9, 4.4, "#c9a2ff")}`,
);

const answerCard = (x, color, letter, lines) =>
  `<g transform="translate(${x} 48)"><rect width="190" height="88" rx="16" fill="${color}"/><circle cx="24" cy="24" r="15" fill="${ink}"/>${label(24, 31, 19, "#fff", letter)}${label(103, 45, 21, ink, lines[0])}${label(103, 70, 21, ink, lines[1])}</g>`;

const voter = (x, color, at) =>
  `<g transform="translate(${x} 178)">${face(color)}</g>${pop(x + 14, 165, at, tick)}`;

const vote = stage(
  "punchline-vote",
  "Two anonymous answers face off while three players vote and the two writers sit out",
  `${label(240, 32, 20, "#fff", "What your dog would name you")}
${answerCard(40, amber, "A", ["Snack", "Butler"])}${answerCard(250, aqua, "B", ["Hey, Drop", "That"])}
<rect x="36" y="44" width="198" height="96" rx="20" fill="none" stroke="${gold}" stroke-width="5">${loop("opacity", [0, 0, 1, 1, 0], [0, 2.3, 2.4, 5.75, 6])}</rect>
<g transform="translate(240 92) rotate(-8)"><g><circle r="23" fill="${red}" stroke="#fff" stroke-width="4"/>${label(0, 8, 21, "#fff", "VS")}${move("scale", [1, 1.18, 1, 1.18, 1, 1], [0, 0.25, 0.5, 0.75, 1, 6])}</g></g>
<circle cx="196" cy="104" r="14" fill="none" stroke="#fff" stroke-width="4" opacity="0">${loop("r", [8, 8, 32, 32], [0, 2.3, 2.8, 6])}${loop("opacity", [0, 0, 1, 0, 0], [0, 2.28, 2.3, 2.8, 6])}</circle>
${voter(72, "#fff", 2.5)}${voter(124, "#c9a2ff", 3.2)}${voter(176, "#ff9ecb", 3.9)}
${label(124, 222, 18, "#fff", "Voters")}
<path d="M240 160V222" stroke="#59629f" stroke-width="3" stroke-dasharray="2 8" stroke-linecap="round"/>
<g transform="translate(322 178)">${mystery("#8d95c9")}</g><g transform="translate(374 178)">${mystery("#8d95c9")}</g>
${label(348, 222, 18, "#c3c9f2", "Writers sit out")}
<g transform="translate(196 104)"><path d="M-5 0Q-5-7 0-7T5 0V17L18 20Q24 22 23 29L20 45H-3L-15 27Q-17 20-10 21L-5 25Z" fill="#fff" stroke="${ink}" stroke-width="3" stroke-linejoin="round"/>${move("translate", ["400 98", "400 98", "322 104", "322 104", "196 104", "196 110", "196 104", "196 104"], [0, 0.6, 1.1, 1.5, 2.1, 2.3, 2.5, 6])}</g>`,
);

const result = (x, color, letter, lines, name, votes, who) => {
  const at = 2.5;
  const width = n((166 * votes) / 3);
  return `<g transform="translate(${x} 52)"><rect width="190" height="166" rx="16" fill="${color}"/><circle cx="24" cy="24" r="15" fill="${ink}"/>${label(24, 31, 19, "#fff", letter)}${label(103, 38, 21, ink, lines[0])}${label(103, 62, 21, ink, lines[1])}
<rect x="12" y="78" width="166" height="16" rx="8" fill="${ink}" fill-opacity=".2"/>
<rect x="12" y="78" width="${width}" height="16" rx="8" fill="${ink}">${loop("width", [0, 0, width, width], [0, 0.5, 1.6, 6])}</rect>
${pop(95, 108, 1.6, label(0, 6, 17, ink, `${votes} ${votes === 1 ? "vote" : "votes"}`))}
${pop(30, 140, at, who)}${pop(80, 146, at, label(0, 0, 20, ink, name))}
${pop(150, 138, at + 0.6, `<rect x="-29" y="-19" width="58" height="38" rx="12" fill="${red}"/>${label(0, 9, 26, "#fff", `+${votes}`)}`)}</g>`;
};

const confetti = [
  [62, 14, amber], [92, 32, "#ff9ecb"], [214, 14, aqua], [246, 36, gold],
  [292, 18, "#c9a2ff"], [338, 34, "#47dc92"], [386, 14, amber], [424, 34, "#ff9ecb"],
].map(([x, y, color], i) =>
  `<g transform="translate(${x} ${y})"><rect x="-5" y="-3" width="10" height="6" rx="2" fill="${color}" transform="rotate(${i * 40})"/>${move("translate", [`${x} -12`, `${x} -12`, `${x} ${y}`, `${x} ${y + 4}`], [0, 3.6 + (i % 4) * 0.12, 4.5 + (i % 4) * 0.12, 6])}</g>`,
).join("");

const score = stage(
  "punchline-score",
  "Votes fill in, both writers are revealed, and Mia wins with two points to Leo's one",
  `${confetti}
${result(40, amber, "A", ["Snack", "Butler"], "Mia", 2, face("#ff8f7a", "M-7 3Q0 14 7 3Z"))}
${result(250, aqua, "B", ["Hey, Drop", "That"], "Leo", 1, face("#c9a2ff"))}
<rect x="36" y="48" width="198" height="174" rx="20" fill="none" stroke="${gold}" stroke-width="5">${loop("opacity", [0, 0, 1, 1, 0], [0, 3.5, 3.7, 5.75, 6])}</rect>
${pop(162, 46, 3.5, `<rect x="-50" y="-17" width="100" height="34" rx="9" fill="${ink}" stroke="${gold}" stroke-width="3"/>${label(0, 7, 20, gold, "Winner!")}`, -5)}`,
);

export default [
  {
    title: "Write two punchlines",
    text: "Answer both prompts on your phone. Each time, someone else gets the same prompt.",
    art: write,
  },
  {
    title: "What would your dog say?",
    text: "Pick the funnier answer. If you wrote one of these, you sit out this vote.",
    art: vote,
  },
  {
    title: "“Snack Butler” it is",
    text: "One point per vote. After two rounds, share a final prompt for double points.",
    art: score,
  },
];
