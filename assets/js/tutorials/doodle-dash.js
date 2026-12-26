// Each slide loops over six seconds. Base attributes hold the finished scene, so
// removing the SMIL elements leaves a complete static picture.
const DUR = 6;
const FONT = `font-family="system-ui,-apple-system,'Segoe UI',Roboto,sans-serif" font-weight="800"`;
const round = (n) => +n.toFixed(3);
const timing = (times) =>
  `keyTimes="${times.map((t) => round(t / DUR)).join(";")}" dur="${DUR}s" repeatCount="indefinite"`;
const animate = (name, values, times) =>
  `<animate attributeName="${name}" values="${values.join(";")}" ${timing(times)}/>`;
const transform = (type, values, times) =>
  `<animateTransform attributeName="transform" type="${type}" values="${values.join(";")}" ${timing(times)}/>`;
const appear = (at) => animate("opacity", [0, 0, 1, 1], [0, at, at + 0.2, DUR]);
const between = (from, to) =>
  animate("opacity", [0, 0, 1, 1, 0, 0], [0, from, from + 0.15, to, to + 0.15, DUR]);
const pop = (at) =>
  appear(at) +
  transform("scale", [0.4, 0.4, 1.15, 1, 1], [0, at, at + 0.25, at + 0.4, DUR]);
const text = (x, y, size, fill, value, more = 'text-anchor="middle"') =>
  `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" ${more}>${value}</text>`;

const scene = (id, label, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 240" role="img" aria-labelledby="${id}-title" ${FONT}>
<title id="${id}-title">${label}</title>
<defs><pattern id="${id}-dots" width="14" height="14" patternUnits="userSpaceOnUse"><circle cx="3" cy="3" r="1.5" fill="#fff" opacity=".07"/></pattern>
<radialGradient id="${id}-glow"><stop stop-color="#7542dc" stop-opacity=".6"/><stop offset="1" stop-color="#7542dc" stop-opacity="0"/></radialGradient></defs>
<rect width="480" height="240" fill="#0d1230"/><ellipse cx="300" cy="120" rx="250" ry="150" fill="url(#${id}-glow)"/><rect width="480" height="240" fill="url(#${id}-dots)"/>
${body}</svg>`;

// A pineapple in a 100 by 100 box, using colors from the game's palette.
const strokes = [
  {
    color: "#ff9922",
    points: Array.from({ length: 25 }, (_, i) => {
      const angle = (i / 24) * Math.PI * 2 - Math.PI / 2;
      return [50 + 24 * Math.cos(angle), 65 + 30 * Math.sin(angle)];
    }),
    from: 2.4,
    to: 3.3,
  },
  { color: "#ff9922", points: [[41, 38], [71, 77]], from: 3.4, to: 3.6 },
  { color: "#ff9922", points: [[29, 57], [59, 91]], from: 3.7, to: 3.9 },
  { color: "#ff9922", points: [[59, 38], [29, 75]], from: 4, to: 4.2 },
  { color: "#ff9922", points: [[71, 54], [41, 91]], from: 4.3, to: 4.5 },
  {
    color: "#1eb87e",
    points: [[39, 36], [24, 15], [42, 24], [50, 3], [58, 24], [76, 15], [61, 36]],
    from: 4.6,
    to: 5.3,
  },
];
const pineapple = (x, y, scale, moving) =>
  `<g transform="translate(${x} ${y}) scale(${scale})" fill="none" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">${strokes
    .map(
      ({ color, points, from, to }) =>
        `<path d="M${points.map((p) => p.map(round).join(" ")).join("L")}" stroke="${color}" pathLength="1" stroke-dasharray="1 2">${
          moving
            ? animate("stroke-dashoffset", [1.05, 1.05, 0, 0], [0, from, to, DUR])
            : ""
        }</path>`,
    )
    .join("")}</g>`;

// Sample the strokes by distance, so the fingertip stays on the wet ink.
const trace = (x, y, scale) => {
  const places = [];
  const times = [];
  for (const { points, from, to } of strokes) {
    const gone = [0];
    for (let i = 1; i < points.length; i++)
      gone.push(
        gone[i - 1] +
          Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]),
      );
    points.forEach((p, i) => {
      places.push(`${round(x + p[0] * scale)} ${round(y + p[1] * scale)}`);
      times.push(from + ((to - from) * gone[i]) / gone.at(-1));
    });
  }
  return { places, times };
};
// The fingertip is at 0,0.
const hand = `<path d="M-6 3a6 6 0 0 1 12 0v17l15 4q7 2 6 9l-3 17h-26l-14-18q-3-6 3-8l7 4z" fill="#ffd9b8" stroke="#141029" stroke-width="3" stroke-linejoin="round"/>`;
const face = (x, y, color, mouth = "M-6 5q6 7 12 0") =>
  `<g transform="translate(${x} ${y})"><circle r="19" fill="${color}" stroke="#141029" stroke-width="3"/><circle cx="-6" cy="-3" r="2.6" fill="#141029"/><circle cx="6" cy="-3" r="2.6" fill="#141029"/><path d="${mouth}" fill="none" stroke="#141029" stroke-width="3" stroke-linecap="round"/></g>`;
const tv = (x, y, w, h) =>
  `<path d="M${x + w / 2 - 30} ${y + h + 16}h60M${x + w / 2} ${y + h}v16" stroke="#8b91c7" stroke-width="7" stroke-linecap="round"/><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12" fill="#1b1740" stroke="#32d6f7" stroke-width="4"/>`;

const card = (y, color, level, points, word) =>
  `<rect x="34" y="${y}" width="156" height="52" rx="9" fill="${color}"/>${text(43, y + 21, 16, "#141029", level, "")}${text(181, y + 21, 16, "#141029", `+${points}`, 'text-anchor="end"')}${text(112, y + 42, 18, "#141029", word)}`;
const finger = trace(66, 65, 0.92);

const draw = scene(
  "doodle-dash-draw",
  "An artist picks Pineapple and draws it on a phone while the drawing appears live on the TV.",
  `<rect x="24" y="10" width="176" height="220" rx="20" fill="#1b1740" stroke="#ff4675" stroke-width="4"/>
<g opacity="0">${animate("opacity", [1, 1, 0, 0], [0, 1.9, 2.1, DUR])}
${text(112, 37, 18, "#fff", "Pick a word")}
${card(47, "#82e4c2", "Easy", 100, "SUN")}${card(105, "#ffdc49", "Medium", 200, "PINEAPPLE")}${card(163, "#ff99ac", "Hard", 300, "TREASURE MAP")}
<rect x="34" y="105" width="156" height="52" rx="9" fill="none" stroke="#fff" stroke-width="5" opacity="0">${animate("opacity", [0, 0, 1, 1], [0, 1.3, 1.4, DUR])}</rect></g>
<g>${appear(1.95)}${text(112, 42, 18, "#ffdc49", "PINEAPPLE")}
<rect x="34" y="54" width="156" height="117" rx="6" fill="#fffefa"/>${pineapple(66, 65, 0.92, true)}
${["#211a42", "#ed315c", "#ff9922", "#1eb87e", "#2975ed", "#9a4ad9"]
  .map(
    (color, i) =>
      `<circle cx="${47 + i * 26}" cy="200" r="9" fill="${color}" stroke="#fff" stroke-width="2"/>`,
  )
  .join("")}
<circle cx="125" cy="200" r="13" fill="none" stroke="#ffdc49" stroke-width="3">${animate("cx", [99, 99, 125, 125], [0, 4.5, 4.6, DUR])}</circle></g>
${tv(238, 34, 220, 164)}
<g opacity="0">${animate("opacity", [1, 1, 0, 0], [0, 1.9, 2.1, DUR])}${text(348, 64, 18, "#fff", "Mia is choosing")}<g transform="translate(348 130)"><g>${transform("rotate", [-8, 8, -8, 8, -8], [0, 0.6, 1.2, 1.8, DUR])}${text(0, 34, 92, "#ffdc49", "?")}</g></g></g>
<g>${appear(1.95)}${text(348, 60, 18, "#fff", "Mia is drawing")}<rect x="258" y="69" width="180" height="120" rx="5" fill="#fffefa"/>${pineapple(293, 73, 1.1, true)}</g>
<g fill="#ffdc49">${[208, 219, 230]
    .map(
      (x, i) =>
        `<circle cx="${x}" cy="116" r="4"><animate attributeName="opacity" values=".25;1;.25" keyTimes="0;.5;1" dur="1s" begin="${i * 0.2}s" repeatCount="indefinite"/></circle>`,
    )
    .join("")}</g>
<g transform="translate(152 150)">${transform(
    "translate",
    ["166 214", "150 140", "150 135", "150 140", "150 140", ...finger.places, "144 150", "144 150"],
    [0, 1.1, 1.35, 1.5, 2, ...finger.times, 5.6, DUR],
  )}${hand}</g>`,
);

const guess = scene(
  "doodle-dash-guess",
  "A typed guess of Carrot is wrong. Zoe shouts Pineapple, and the artist taps Someone got it.",
  `${tv(20, 26, 216, 170)}
${text(38, 53, 18, "#fff", "Mia is drawing", "")}
<rect x="36" y="64" width="184" height="122" rx="5" fill="#fffefa"/>${pineapple(74, 69, 1.1)}
<circle cx="211" cy="47" r="10" fill="none" stroke="#5a5490" stroke-width="5"/><circle cx="211" cy="47" r="10" fill="none" stroke="#ffdc49" stroke-width="5" pathLength="1" stroke-dasharray="1 2" stroke-dashoffset=".35" transform="rotate(-90 211 47)">${animate("stroke-dashoffset", [0.1, 0.35, 0.35], [0, 4.4, DUR])}</circle>
${face(274, 43, "#32d6f7", "M-5 7h10")}
<rect x="304" y="20" width="156" height="46" rx="10" fill="#fffefa" stroke="#32d6f7" stroke-width="4"/>
${[..."Carrot"]
  .map((letter, i) =>
    text(318 + [0, 14, 25, 33, 41, 53][i], 50, 20, "#211a42", letter, "").replace(
      "</text>",
      animate("opacity", [0, 0, 1, 1], [0, 0.25 + i * 0.12, 0.27 + i * 0.12, DUR]) + "</text>",
    ),
  )
  .join("")}
<g transform="translate(436 43)"><g>${pop(1.2)}<circle r="14" fill="#ed315c"/><path d="M-5-5 5 5M5-5-5 5" stroke="#fff" stroke-width="4" stroke-linecap="round"/></g></g>
<g transform="translate(274 119)"><g>${transform("scale", [1, 1, 1.2, 1, 1.12, 1, 1], [0, 2, 2.2, 2.4, 2.6, 2.8, DUR])}${face(0, 0, "#ffdc49", "M-5 5q5 11 10 0z")}</g></g>
<g transform="translate(304 119)"><g>${pop(2)}<path d="M0 0 14-9v-9q0-9 9-9H147q9 0 9 9v36q0 9-9 9H23q-9 0-9-9v-9z" fill="#ffdc49"/>${text(85, 7, 20, "#141029", "PINEAPPLE!")}</g></g>
<g transform="translate(360 193)"><g>${appear(3)}${transform("scale", [1, 1, 0.92, 1, 1], [0, 4, 4.15, 4.35, DUR])}<rect x="-100" y="-24" width="200" height="48" rx="12" fill="#ff4675" stroke="#fff" stroke-width="3">${animate("fill", ["#ff4675", "#ff4675", "#1eb87e", "#1eb87e"], [0, 4.1, 4.3, DUR])}</rect>${text(-8, 7, 20, "#fff", "Someone got it")}</g></g>
<g transform="translate(434 199)">${transform("translate", ["450 250", "450 250", "434 199", "434 194", "434 199", "434 199"], [0, 3.2, 3.8, 4.1, 4.35, DUR])}${appear(3.1)}${hand}</g>
<g transform="translate(128 125)"><g>${pop(4.5)}<rect x="-84" y="-28" width="168" height="56" rx="14" fill="#1eb87e" stroke="#fff" stroke-width="4"/>${text(0, 8, 23, "#fff", "Zoe got it!")}</g></g>
${[["#ff4675", 48, 82], ["#32d6f7", 206, 80], ["#9a4ad9", 54, 170], ["#ff9922", 204, 168]]
  .map(
    ([color, x, y]) =>
      `<rect x="-5" y="-5" width="10" height="10" rx="2" fill="${color}" transform="translate(${x} ${y})">${appear(4.6)}${transform("translate", ["128 125", "128 125", `${x} ${y}`, `${x} ${y}`], [0, 4.6, 5.1, DUR])}</rect>`,
  )
  .join("")}`,
);

const column = (x, height, color, points, at) =>
  `<rect x="${x}" y="${198 - height}" width="48" height="${height}" rx="6" fill="${color}">${animate("height", [0, 0, height, height], [0, at, at + 0.6, DUR])}${animate("y", [198, 198, 198 - height, 198 - height], [0, at, at + 0.6, DUR])}</rect><g>${appear(at + 0.5)}${text(x + 24, 190 - height, 20, "#fff", `+${points}`)}</g>`;
const score = scene(
  "doodle-dash-score",
  "Easy pays the guesser 100 and the artist 75. Medium pays 200 and 150. Hard pays 300 and 225.",
  `${face(116, 29, "#ffdc49")}${text(143, 36, 20, "#ffdc49", "Guesser", "")}
${face(270, 29, "#ff4675")}${text(297, 36, 20, "#ff7a9c", "Artist", "")}
<path d="M24 200H456" stroke="#8b91c7" stroke-width="4" stroke-linecap="round"/>
${[
  ["Easy", "#82e4c2", 32, 100, 0.2],
  ["Medium", "#ffdc49", 184, 200, 1.5],
  ["Hard", "#ff99ac", 336, 300, 2.8],
]
  .map(
    ([level, color, x, points, at]) =>
      column(x, points * 0.36, "#ffdc49", points, at) +
      column(x + 60, points * 0.27, "#ff4675", points * 0.75, at + 0.35) +
      text(x + 54, 226, 20, color, level),
  )
  .join("")}
<g fill="#fff">${[[312, 88], [446, 58], [462, 126]]
    .map(
      ([x, y], i) =>
        `<g transform="translate(${x} ${y})"><path d="M0-10 3-3 10 0 3 3 0 10-3 3-10 0-3-3z">${between(3.9 + i * 0.25, 5.2 + i * 0.2)}${transform("rotate", [0, 90], [0, DUR])}</path></g>`,
    )
    .join("")}</g>`,
);

export default [
  {
    title: "Pick a word and draw it",
    text: "Pineapple! Draw it on your phone. Everyone sees it on TV. No letters or numbers!",
    art: draw,
  },
  {
    title: "Type it or shout it",
    text: "First correct guess wins. If it’s spoken, the artist taps “Someone got it.”",
    art: guess,
  },
  {
    title: "Harder words pay more",
    text: "The first correct guesser and the artist both score. Highest total wins!",
    art: score,
  },
];
