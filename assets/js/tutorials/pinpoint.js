// Each scene loops every 6 seconds. Base attributes hold the finished picture,
// so the art still reads if the SMIL elements are removed for reduced motion.
const LOOP = 'dur="6s" repeatCount="indefinite"';
const EASE = ".3 0 .2 1";

// frames: [seconds, value] pairs that start at 0 and end at 6.
const timing = (frames) =>
  `values="${frames.map((f) => f[1]).join(";")}" keyTimes="${frames
    .map((f) => +(f[0] / 6).toFixed(4))
    .join(";")}" calcMode="spline" keySplines="${Array(frames.length - 1)
    .fill(EASE)
    .join(";")}" ${LOOP}`;
const animate = (attribute, ...frames) =>
  `<animate attributeName="${attribute}" ${timing(frames)}/>`;
const transform = (type, ...frames) =>
  `<animateTransform attributeName="transform" type="${type}" ${timing(frames)}/>`;

// Fade in at `start`, then out as the loop ends.
const show = (start, end = 5.7) =>
  animate("opacity", [0, 0], [start, 0], [start + 0.2, 1], [end, 1], [end + 0.25, 0], [6, 0]);
const pop = (x, y, start, content) =>
  `<g transform="translate(${x} ${y})"><g>${show(start)}${transform(
    "scale", [0, 0.4], [start, 0.4], [start + 0.25, 1.15], [start + 0.45, 1], [6, 1],
  )}${content}</g></g>`;

const label = (x, y, size, fill, content, anchor = "middle") =>
  `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" text-anchor="${anchor}">${content}</text>`;
const face = (color, mouth = '<path d="M-7 6q7 8 14 0" fill="none" stroke="#14243d" stroke-width="3"/>') =>
  `<path d="M-27 42q0-24 27-24t27 24z" fill="${color}" opacity=".55"/><circle r="20" fill="${color}"/><circle cx="-7" cy="-3" r="3" fill="#14243d"/><circle cx="7" cy="-3" r="3" fill="#14243d"/>${mouth}`;
const pepper = `<path d="M-15-9C-17 9-2 21 21 15 8 11 9-1 6-10-1-17-11-17-15-9z" fill="#ff5a4f"/><path d="M-10-7q-1 10 7 15" fill="none" stroke="#ffb3a3" stroke-width="3"/><path d="M-16-8q9-9 23-2M-5-14q0-8 8-10" fill="none" stroke="#5ed88a" stroke-width="5"/>`;

const scene = (id, name, content) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 240" width="100%" role="img" aria-labelledby="${id}-title" font-family="system-ui, sans-serif" font-weight="800" stroke-linecap="round" stroke-linejoin="round"><title id="${id}-title">${name}</title><defs><radialGradient id="${id}-bg" cx=".5" cy=".4" r=".8"><stop stop-color="#1d3a5c"/><stop offset="1" stop-color="#0b1730"/></radialGradient><linearGradient id="${id}-scale"><stop stop-color="#5ed8c0"/><stop offset="1" stop-color="#218eab"/></linearGradient></defs><rect width="480" height="240" fill="url(#${id}-bg)"/>${content}</svg>`;

const target = `<circle r="15" fill="#f45d52" stroke="#fff9dc" stroke-width="3"/><circle r="9" fill="#ffdc73"/><circle r="4" fill="#f45d52"/>`;

const clue = scene(
  "pinpoint-clue",
  "The guide’s phone shows 80 on a scale from mild to spicy, and the guide says jalapeño.",
  `<rect x="26" y="14" width="178" height="212" rx="24" fill="#071021" stroke="#6f8bb0" stroke-width="4"/>
  <rect x="36" y="24" width="158" height="192" rx="15" fill="#18375a"/>
  ${label(115, 52, 17, "#ffbd63", "SECRET TARGET")}
  ${pop(115, 91, 1.35, label(0, 21, 60, "#fff9dc", "80"))}
  <rect x="53" y="145" width="124" height="14" rx="7" fill="url(#pinpoint-clue-scale)"/>
  <g transform="translate(152 152)">${transform(
    "translate", [0, "53 152"], [0.2, "53 152"], [0.8, "177 152"], [1.3, "152 152"], [5.7, "152 152"], [6, "53 152"],
  )}${target}</g>
  ${label(50, 194, 19, "#fff9dc", "Mild", "start")}${label(180, 194, 19, "#fff9dc", "Spicy", "end")}
  ${pop(
    342, 73, 2.1,
    `<path d="M-98-48H98q18 0 18 18v52q0 18-18 18H-50l-24 26 2-26H-98q-18 0-18-18v-52q0-18 18-18z" fill="#fff9dc"/>
    <g transform="translate(-79 -2) scale(1.25)"><g>${transform(
      "rotate", [0, 0], [2.7, 0], [2.9, -14], [3.1, 14], [3.3, -9], [3.5, 0], [6, 0],
    )}${pepper}</g></g>${label(32, 5, 27, "#14243d", "Jalapeño!")}`,
  )}
  <g transform="translate(252 178)">${face(
    "#ffbd63",
    `<ellipse cy="8" rx="6" ry="6" fill="#14243d">${animate(
      "ry", [0, 2], [2.1, 2], [2.3, 7], [2.5, 2], [2.7, 7], [2.9, 2], [3.1, 6], [3.4, 2], [6, 2],
    )}</ellipse>`,
  )}</g>
  <g fill="none" stroke="#ffbd63" stroke-width="4">${[0, 1, 2]
    .map(
      (i) =>
        `<path d="M${285 + i * 11} ${170 - i * 5}q${7 + i * 2} ${11 + i * 5} 0 ${22 + i * 10}">${animate(
          "opacity", [0, 0], [2.2 + i * 0.15, 0], [2.4 + i * 0.15, 1], [3 + i * 0.15, 0.25], [3.4 + i * 0.15, 1], [5.6, 1], [5.9, 0], [6, 0],
        )}</path>`,
    )
    .join("")}</g>
  ${["#c69bff", "#ff8fbd"]
    .map(
      (color, i) =>
        `<g transform="translate(${362 + i * 66} 178)"><g>${transform(
          "translate", [0, "0 0"], [2.7 + i * 0.2, "0 0"], [2.95 + i * 0.2, "0 -9"], [3.2 + i * 0.2, "0 0"], [6, "0 0"],
        )}${face(color)}</g></g>`,
    )
    .join("")}`,
);

// The guess tries 50 and 92 before settling on 78.
const at = (value) => 60 + value * 3.6;
const readout = (value, ...frames) =>
  `<text y="-25" font-size="30" fill="#fff9dc" text-anchor="middle"${value === 78 ? "" : ' opacity="0"'}>${value}${animate("opacity", ...frames)}</text>`;
const guess = scene(
  "pinpoint-guess",
  "A player slides their guess to 78 for jalapeño, then taps Lock in.",
  `<rect x="24" y="12" width="432" height="216" rx="26" fill="#071021" stroke="#6f8bb0" stroke-width="4"/>
  <rect x="34" y="22" width="412" height="196" rx="17" fill="#18375a"/>
  <rect x="139" y="30" width="202" height="38" rx="19" fill="#fff9dc"/>
  <g transform="translate(166 50) scale(.8)">${pepper}</g>${label(255, 57, 22, "#14243d", "Jalapeño!")}
  <rect x="60" y="119" width="360" height="16" rx="8" fill="#0b1730"/>
  <rect x="60" y="119" width="${at(78) - 60}" height="16" rx="8" fill="url(#pinpoint-guess-scale)">${animate(
    "width", [0, 180], [0.6, 180], [1.5, at(92) - 60], [1.8, at(92) - 60], [2.6, at(78) - 60], [5.6, at(78) - 60], [6, 180],
  )}</rect>
  ${label(60, 164, 19, "#fff9dc", "Mild", "start")}${label(420, 164, 19, "#fff9dc", "Spicy", "end")}
  <g transform="translate(${at(78)} 127)">${transform(
    "translate", [0, `${at(50)} 127`], [0.6, `${at(50)} 127`], [1.5, `${at(92)} 127`], [1.8, `${at(92)} 127`], [2.6, `${at(78)} 127`], [5.6, `${at(78)} 127`], [6, `${at(50)} 127`],
  )}<circle r="17" fill="#ffbd63" stroke="#fff9dc" stroke-width="5"/>
  ${readout(50, [0, 1], [0.6, 1], [0.75, 0], [5.8, 0], [6, 1])}
  ${readout(92, [0, 0], [1.3, 0], [1.45, 1], [1.8, 1], [1.95, 0], [6, 0])}
  ${readout(78, [0, 0], [2.4, 0], [2.55, 1], [5.6, 1], [5.75, 0], [6, 0])}</g>
  <g transform="translate(240 190)"><g>${transform(
    "scale", [0, 1], [3.3, 1], [3.5, 0.9], [3.75, 1.06], [3.95, 1], [6, 1],
  )}<rect x="-86" y="-20" width="172" height="40" rx="20" fill="#5ed8c0">${animate(
    "fill", [0, "#ffbd63"], [3.4, "#ffbd63"], [3.55, "#5ed8c0"], [5.7, "#5ed8c0"], [6, "#ffbd63"],
  )}</rect>
  <g opacity="0">${animate("opacity", [0, 1], [3.4, 1], [3.5, 0], [5.75, 0], [6, 1])}${label(0, 8, 22, "#14243d", "Lock in")}</g>
  <g>${show(3.5, 5.5)}<path d="M-64 0l8 8 14-16" fill="none" stroke="#14243d" stroke-width="5"/>${label(14, 8, 22, "#14243d", "Locked")}</g></g></g>
  <g opacity="0" transform="translate(${at(78)} 127)">${animate(
    "opacity", [0, 0], [0.15, 1], [3.75, 1], [4, 0], [6, 0],
  )}${transform(
    "translate", [0, `${at(50)} 132`], [0.6, `${at(50)} 132`], [1.5, `${at(92)} 132`], [1.8, `${at(92)} 132`], [2.6, `${at(78)} 132`], [2.8, `${at(78)} 132`], [3.3, "290 192"], [6, "290 192"],
  )}<path d="M-5 0a6 6 0 0 1 12 0v13l14 4q7 2 6 10l-3 16H2L-11 26q-3-7 6-6z" fill="#fff" stroke="#14243d" stroke-width="3"/></g>`,
);

// Guesses of 63, 71 and 78 against a target of 80.
const spot = (value) => 72 + value * 3;
const zone = (reach, fill) =>
  `<rect x="${spot(80 - reach)}" y="45" width="${reach * 6}" height="146" fill="${fill}"/>`;
const reveal = scene(
  "pinpoint-reveal",
  "The target opens at 80. Guesses of 63, 71 and 78 earn 1, 2 and 3 points, and the guide earns 2.",
  `<defs><clipPath id="pinpoint-reveal-clip"><rect x="${spot(60)}" y="45" width="120" height="146" rx="10">${animate(
    "x", [0, spot(80)], [1.9, spot(80)], [2.7, spot(60)], [5.6, spot(60)], [5.95, spot(80)], [6, spot(80)],
  )}${animate("width", [0, 0], [1.9, 0], [2.7, 120], [5.6, 120], [5.95, 0], [6, 0])}</rect></clipPath></defs>
  <g clip-path="url(#pinpoint-reveal-clip)">${zone(20, "#218eab")}${zone(10, "#ff9e46")}${zone(5, "#f45d52")}</g>
  ${pop(
    spot(80), 26, 2.3,
    `<path d="M-60-17H60q7 0 7 7V7q0 7-7 7H8L0 21-8 14H-60q-7 0-7-7V-10q0-7 7-7z" fill="#fff9dc"/>${label(0, 5, 19, "#14243d", "Target 80")}`,
  )}
  ${[
    [63, "#c69bff", 1],
    [71, "#ff8fbd", 2],
    [78, "#8fd3ff", 3],
  ]
    .map(([value, color, points], i) => {
      const y = 70 + i * 48;
      const start = 0.2 + i * 0.3;
      return `<g transform="translate(36 ${y}) scale(.9)"><circle r="20" fill="${color}"/><circle cx="-7" cy="-3" r="3" fill="#14243d"/><circle cx="7" cy="-3" r="3" fill="#14243d"/><path d="M-7 6q7 8 14 0" fill="none" stroke="#14243d" stroke-width="3"/></g>
      <path d="M72 ${y}H372" stroke="#fff9dc" stroke-width="4" opacity=".35"/>
      <g transform="translate(${spot(value)} ${y})">${transform(
        "translate", [0, `72 ${y}`], [start, `72 ${y}`], [start + 0.8, `${spot(value)} ${y}`], [5.6, `${spot(value)} ${y}`], [6, `72 ${y}`],
      )}<circle r="13" fill="${color}" stroke="#0b1730" stroke-width="4"/></g>
      ${pop(
        425, y, 3 + i * 0.35,
        `<rect x="-32" y="-19" width="64" height="38" rx="19" fill="${["#5ed8c0", "#ffbd63", "#ff7467"][i]}"/>${label(0, 9, 26, "#14243d", "+" + points)}`,
      )}`;
    })
    .join("")}
  ${label(72, 219, 19, "#fff9dc", "Mild", "start")}${label(372, 219, 19, "#fff9dc", "Spicy", "end")}
  ${pop(
    222, 213, 4.2,
    `<rect x="-64" y="-18" width="128" height="36" rx="18" fill="#ffdc73"/>${label(0, 7, 20, "#14243d", "Guide +2")}`,
  )}`,
);

export default [
  {
    title: "Only the guide sees 80",
    text: "Give a clue out loud without saying the number. On this scale, try “jalapeño.”",
    art: clue,
  },
  {
    title: "How hot is a jalapeño?",
    text: "Everyone else slides to the spot they think the guide meant, then taps Lock in.",
    art: guess,
  },
  {
    title: "Two marks off",
    text: "78 is close enough for all 3 points. The guide gets the group’s average, rounded.",
    art: reveal,
  },
];
