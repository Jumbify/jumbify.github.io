// Mind Meld tutorial. Static attributes draw the finished scene, so each slide
// still makes sense when its SMIL animation is removed for reduced motion.
const MINT = "#50efcb";
const PINK = "#fb98e7";
const GOLD = "#ffe676";
const BLUE = "#7cc4ff";
const COLORS = [MINT, PINK, GOLD, BLUE];

// values and times are ";" lists covering the shared 6 second loop.
const timing = (values, times) => {
  const steps = times.split(";").length - 1;
  const splines = Array(steps).fill(".3 0 .2 1").join(";");
  return `values="${values}" keyTimes="${times}" dur="6s" repeatCount="indefinite" calcMode="spline" keySplines="${splines}"`;
};
const animate = (attribute, values, times) =>
  `<animate attributeName="${attribute}" ${timing(values, times)}/>`;
const move = (type, values, times) =>
  `<animateTransform attributeName="transform" type="${type}" ${timing(values, times)}/>`;

// Pops in at a fraction of the loop, then clears just before it restarts.
const pop = (x, y, at, content) => {
  const [mid, end] = [at + 0.05, at + 0.09].map((n) => n.toFixed(3));
  return `<g transform="translate(${x} ${y})"><g>${move("scale", "0;0;1.18;1;1", `0;${at};${mid};${end};1`)}${animate("opacity", "0;0;1;1;0", `0;${at};${mid};.96;1`)}${content}</g></g>`;
};

const face = (color, r) =>
  `<g stroke="#151a3d" stroke-width="3" stroke-linecap="round"><circle r="${r}" fill="${color}"/><path d="M${-r * 0.62} ${-r * 0.32}Q${-r * 0.45} ${-r * 0.7} ${-r * 0.08} ${-r * 0.74}" fill="none" stroke="#fff" opacity=".8"/><path d="M${-r * 0.3} ${-r * 0.12}v${r * 0.14}M${r * 0.3} ${-r * 0.12}v${r * 0.14}M${-r * 0.32} ${r * 0.3}Q0 ${r * 0.66} ${r * 0.32} ${r * 0.3}" fill="none"/></g>`;

const pill = (width, height, fill, size, label) =>
  `<rect x="${-width / 2}" y="${-height / 2}" width="${width}" height="${height}" rx="${height / 2}" fill="${fill}"/><text y="${size * 0.35}" font-size="${size}" fill="#151a3d">${label}</text>`;

const scene = (id, label, content) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 240" role="img" aria-label="${label}"><defs><radialGradient id="${id}-bg" cy=".45" r=".75"><stop stop-color="#2b2468"/><stop offset="1" stop-color="#0b1030"/></radialGradient></defs><rect width="480" height="240" fill="url(#${id}-bg)"/><g fill="none" stroke="#a78bff" stroke-width="2" opacity=".2"><ellipse cx="240" cy="120" rx="250" ry="78" transform="rotate(-18 240 120)"/><ellipse cx="240" cy="120" rx="250" ry="78" transform="rotate(18 240 120)"/></g><g font-family="system-ui, sans-serif" font-weight="800" text-anchor="middle">${content}</g></svg>`;

const phone = (answer, i) => {
  const start = 0.14 + i * 0.05;
  const typed = start + 0.2;
  const sent = [0.5, 0.62, 0.56, 0.7][i];
  const times = `0;${start.toFixed(2)};${typed.toFixed(2)};1`;
  const appear = animate("opacity", "0;0;1;1;0", `0;${sent};${sent + 0.03};.96;1`);
  return `<g transform="translate(${17 + i * 114} 104)"><rect width="104" height="124" rx="16" fill="#1b2050" stroke="#6a64b8" stroke-width="3"/><rect width="104" height="124" rx="16" fill="none" stroke="${MINT}" stroke-width="4">${appear}</rect><g transform="translate(52 32)">${face(COLORS[i], 21)}</g><rect x="8" y="60" width="88" height="30" rx="8" fill="#fff"/><text x="52" y="82" font-size="20" fill="#151a3d">${answer}</text><rect x="94" y="62" width="0" height="26" fill="#fff">${animate("x", "12;12;94;94", times)}${animate("width", "82;82;0;0", times)}</rect><rect x="8" y="96" width="88" height="20" rx="10" fill="#454588"/><g><rect x="8" y="96" width="88" height="20" rx="10" fill="${MINT}"/><path d="m44 106 6 6 11-12" fill="none" stroke="#151a3d" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>${appear}</g></g>`;
};

const prompt = scene(
  "mm1",
  "A shared prompt asks for a pizza topping. Four players type answers on their phones.",
  `<rect x="60" y="10" width="360" height="80" rx="16" fill="#f8f5ff" stroke="#a78bff" stroke-width="5"/><text x="240" y="54" font-size="29" fill="#241a5c">Name a pizza topping</text><rect x="84" y="68" width="312" height="10" rx="5" fill="#d9cffa"/><rect x="84" y="68" width="90" height="10" rx="5" fill="#8a4df0"><animate attributeName="width" values="312;60" dur="6s" repeatCount="indefinite"/></rect>${["Cheese", "Cheese", "Cheese", "Olives"].map(phone).join("")}`,
);

const matching = [-1, 0, 1]
  .map((side, i) => {
    const drift = move("translate", `${side * 42} 0;${side * 42} 0;0 0;0 0`, "0;.2;.42;1");
    return `<g transform="translate(${176 + side * 66} 124)"><g>${drift}${face(COLORS[i], 30)}</g></g>`;
  })
  .join("");
// Three separate copies of the answer slide together into the headline.
const copies = [-1, 0, 1]
  .map(
    (side) =>
      `<g transform="translate(176 72)" opacity="0">${animate("opacity", "1;1;0;0", "0;.22;.33;1")}<text font-size="24" fill="#fff">${move("translate", `${side * 108} 0;${side * 108} 0;0 0;0 0`, "0;.2;.42;1")}Cheese</text></g>`,
  )
  .join("");
const shown = animate("opacity", "0;0;1;1;0", "0;.34;.44;.96;1");

const match = scene(
  "mm2",
  "Three players who said cheese meld together and score two points each. Olives matches nobody and scores zero.",
  `<rect x="14" y="16" width="324" height="208" rx="22" fill="#17505f" stroke="${MINT}" stroke-width="4">${shown}</rect><rect x="352" y="16" width="114" height="208" rx="22" fill="#2c2860" stroke="#8a80cf" stroke-width="3" stroke-dasharray="9 8">${shown}</rect>${matching}${copies}${pop(176, 60, 0.4, `<text y="12" font-size="40" fill="#fff">Cheese</text>`)}<text x="409" y="72" font-size="24" fill="#fff">Olives</text><g transform="translate(409 124)">${face(BLUE, 30)}</g>${[0, 1, 2].map((i) => pop(110 + i * 66, 190, 0.52 + i * 0.05, pill(58, 38, GOLD, 27, "+2"))).join("")}${pop(409, 190, 0.72, pill(58, 38, "#b9b2e6", 27, "+0"))}`,
);

const crowd = COLORS.map((color, i) => {
  const from = [-86, -36, 36, 86][i];
  const drift = move("translate", `${from} 0;${from} 0;0 0;0 0`, "0;.18;.38;1");
  const answer = `<text y="62" font-size="24" fill="#fff" opacity="0">${animate("opacity", "1;1;0;0", "0;.28;.36;1")}Cheese</text>`;
  return `<g transform="translate(${150 + i * 60} 118)"><g>${drift}${face(color, 34)}${answer}</g></g>`;
}).join("");
const confetti = [
  [52, 58],
  [88, 128],
  [36, 104],
  [428, 58],
  [392, 128],
  [444, 104],
]
  .map(([x, y], i) => {
    const away = `${(240 - x) * 0.7} ${(118 - y) * 0.7}`;
    return `<g transform="translate(${x} ${y})"><g>${move("translate", `${away};${away};0 0;0 8`, "0;.38;.56;1")}${animate("opacity", "0;0;1;1;0", "0;.38;.42;.96;1")}<path d="M0-13Q2-2 13 0Q2 2 0 13Q-2 2-13 0Q-2-2 0-13Z" fill="${[GOLD, PINK, MINT][i % 3]}"/></g></g>`;
  })
  .join("");

const full = scene(
  "mm3",
  "All four players say cheese. Three points for matches plus one bonus point makes four each.",
  `<ellipse cx="240" cy="118" rx="150" ry="58" fill="#8a4df0" opacity=".45">${animate("rx", "0;0;150;138;150", "0;.36;.48;.74;1")}${animate("ry", "0;0;58;50;58", "0;.36;.48;.74;1")}</ellipse>${confetti}${crowd}${pop(240, 44, 0.4, pill(236, 50, MINT, 32, "FULL MELD!"))}${pop(100, 200, 0.52, pill(152, 44, "#d9cffa", 23, "+3 matches"))}${pop(252, 200, 0.62, pill(126, 44, PINK, 23, "+1 bonus"))}${pop(393, 200, 0.72, pill(130, 44, GOLD, 25, "= 4 each"))}`,
);

export default [
  {
    title: "Name a pizza topping",
    text: "Keep it to yourself. Type the answer you think the others will give.",
    art: prompt,
  },
  {
    title: "Three of you said cheese",
    text: "You get a point for each match. Whoever said olives gets the whole jar.",
    art: match,
  },
  {
    title: "What if everyone agrees?",
    text: "That’s a full meld. Everyone gets a bonus point on top of their matches.",
    art: full,
  },
];
