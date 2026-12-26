// How to play slides for Most Likely. Every loop lasts 6 seconds, and the
// un-animated attributes form a complete still image for reduced motion.
const EASE = ".2 .8 .3 1";
const INK = "#171331";

const timing = (times, dur = 6) => {
  const steps = times.split(";").length - 1;
  return `keyTimes="${times}" dur="${dur}s" repeatCount="indefinite" calcMode="spline" keySplines="${Array(steps).fill(EASE).join(";")}"`;
};
const fade = (values, times) =>
  `<animate attributeName="opacity" values="${values}" ${timing(times)}/>`;
const move = (type, values, times, dur) =>
  `<animateTransform attributeName="transform" type="${type}" values="${values}" ${timing(times, dur)}/>`;
const text = (x, y, size, fill, value, extra = "") =>
  `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" ${extra}>${value}</text>`;

const frame = (id, label, glow, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 240" role="img" aria-label="${label}">
<defs>
<radialGradient id="${id}-glow"><stop stop-color="${glow}" stop-opacity=".5"/><stop offset="1" stop-color="${glow}" stop-opacity="0"/></radialGradient>
<linearGradient id="${id}-screen" x2="1" y2="1"><stop stop-color="#ff7fc0"/><stop offset="1" stop-color="#d92f86"/></linearGradient>
<pattern id="${id}-dots" width="24" height="24" patternUnits="userSpaceOnUse"><circle cx="4" cy="4" r="1.5" fill="#fff"/></pattern>
</defs>
<rect width="480" height="240" fill="#0b1030"/>
<rect width="480" height="240" fill="url(#${id}-dots)" opacity=".1"/>
<ellipse cx="240" cy="110" rx="270" ry="150" fill="url(#${id}-glow)"/>
<g font-family="system-ui,-apple-system,sans-serif" font-weight="900" text-anchor="middle" stroke-linecap="round" stroke-linejoin="round">${body}</g>
</svg>`;

const face =
  `<g fill="${INK}"><circle cx="-7" cy="1" r="2.6"/><circle cx="7" cy="1" r="2.6"/></g>` +
  `<path d="M-6 8q6 6 12 0" fill="none" stroke="${INK}" stroke-width="2.6"/>`;

// Heads are drawn around 0,0 with a radius of 20.
const cast = {
  Maya: {
    shirt: "#ff7b6b",
    head: `<path d="M-23 20V-4a23 23 0 0 1 46 0v24z" fill="#5b2a6e"/><circle r="19" fill="#f3b98d"/><path d="M-19-3Q-4-5 3-17 8-6 19-3 17-21 0-21T-19-3z" fill="#5b2a6e"/>`,
  },
  Leo: {
    shirt: "#45b8ff",
    head: `<circle r="19" fill="#a9673f"/><path d="M-20-4Q-23-14-14-17-10-26 0-22 11-27 15-17 23-14 20-4 10-11 0-10T-20-4z" fill="#2b1a26"/>`,
  },
  Zoe: {
    shirt: "#5fe39a",
    head: `<circle cy="-22" r="9" fill="#ff9a3d"/><circle r="19" fill="#ffd9b8"/><path d="M-20 0Q-20-21 0-21T20 0Q14-9 0-10T-20 0z" fill="#ff9a3d"/>`,
  },
  Sam: {
    shirt: "#b48bff",
    head: `<circle r="19" fill="#d9925f"/><path d="M-20-5a20 17 0 0 1 40 0z" fill="#ffe04c"/><path d="M-20-5h50" stroke="#ffe04c" stroke-width="6"/>`,
  },
};
const person = (name, label = name) =>
  `<path d="M-38 58V42q0-18 18-18h40q18 0 18 18v16z" fill="${cast[name].shirt}"/>${cast[name].head}${face}${text(0, 48, 18, INK, label)}`;

const check =
  `<circle r="13" fill="#77f3a7" stroke="${INK}" stroke-width="3"/><path d="m-6 0 4 5 8-9" fill="none" stroke="${INK}" stroke-width="4"/>`;

// A dancer in flip-flops with its hips at 0,0.
const swing = (x, y, from, to, dur, shape) =>
  `<g transform="translate(${x} ${y})"><g>${move("rotate", `${from};${to};${from}`, "0;.5;1", dur)}${shape}</g></g>`;
const flop = (x, y) =>
  `<path d="M${x - 9} ${y}h20" stroke="#ffe04c" stroke-width="6"/><path d="M${x - 2} ${y - 2}l5-6 4 6" fill="none" stroke="#ff4f6d" stroke-width="3"/>`;
const dancer = (head, shirt, skin) =>
  `<g>${move("translate", "0 0;0 -5;0 0", "0;.5;1", 0.5)}
${swing(-5, 0, 8, -14, 1, `<path d="M0 0-12 20-8 40" fill="none" stroke="#352a78" stroke-width="10"/>${flop(-8, 45)}`)}
${swing(5, 0, -14, 8, 1, `<path d="M0 0 14 18 12 40" fill="none" stroke="#352a78" stroke-width="10"/>${flop(12, 45)}`)}
${swing(-10, -30, 14, -16, 1, `<path d="M0 0-18 6-26-14" fill="none" stroke="${skin}" stroke-width="8"/>`)}
${swing(10, -30, -16, 14, 1, `<path d="M0 0 18-6 24-26" fill="none" stroke="${skin}" stroke-width="8"/>`)}
<rect x="-14" y="-37" width="28" height="42" rx="11" fill="${shirt}"/>
<g transform="translate(0 -54)"><g>${move("rotate", "-7;7;-7", "0;.5;1", 1)}${head}</g></g></g>`;

const tv = (id, x, y, w, h) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="18" fill="${INK}" stroke="#4a4390" stroke-width="4"/>
<rect x="${x + 9}" y="${y + 9}" width="${w - 18}" height="${h - 18}" rx="10" fill="url(#${id}-screen)"/>`;

// 1. The question lands on the TV while a spotlight searches the group.
const SPOTS = [84, 188, 292, 396];
const question = frame(
  "ml-ask",
  "A TV asks who is most likely to win a dance battle in flip-flops. A spotlight moves between four friends.",
  "#ff5fa8",
  `${tv("ml-ask", 34, 8, 412, 144)}
<ellipse cx="102" cy="133" rx="46" ry="7" fill="#8c1a58"/>
<g transform="translate(102 88) scale(.9)">${dancer(`<circle r="19" fill="#fff"/>${text(0, 10, 29, "#d92f86", "?")}`, "#fff", "#fff")}</g>
<g>${fade("0;1;1;0", "0;.07;.96;1")}${text(295, 48, 21, "#fff", "Who’s most likely to")}</g>
<g>${fade("0;0;1;1;0", "0;.1;.17;.96;1")}<g>${move("translate", "0 14;0 14;0 0;0 0", "0;.1;.19;1")}${text(295, 85, 29, "#ffe04c", "win a dance battle", `stroke="${INK}" stroke-width="5" paint-order="stroke"`)}</g></g>
<g>${fade("0;0;1;1;0", "0;.18;.25;.96;1")}<g>${move("translate", "0 14;0 14;0 0;0 0", "0;.18;.27;1")}${text(295, 120, 29, "#ffe04c", "in flip-flops?", `stroke="${INK}" stroke-width="5" paint-order="stroke"`)}</g></g>
<g transform="translate(188 0)">${move("translate", "84 0;84 0;188 0;188 0;292 0;292 0;396 0;396 0;188 0;188 0;84 0", "0;.3;.36;.47;.53;.64;.7;.8;.86;.96;1")}
<path d="M-14 152h28l38 88h-104z" fill="#ffe04c" opacity=".28"/><ellipse cy="236" rx="52" ry="9" fill="#ffe04c" opacity=".55"/></g>
${Object.keys(cast)
  .map((name, i) => {
    const beat = [
      ["0 0;0 0;0 -5;0 0;0 0", "0;.28;.32;.4;1"],
      ["0 0;0 0;0 -5;0 0;0 0;0 -5;0 0", "0;.34;.39;.47;.84;.89;1"],
      ["0 0;0 0;0 -5;0 0;0 0", "0;.51;.56;.64;1"],
      ["0 0;0 0;0 -5;0 0;0 0", "0;.68;.73;.8;1"],
    ][i];
    return `<g transform="translate(${SPOTS[i]} 188)"><g>${move("translate", ...beat)}${person(name)}</g></g>`;
  })
  .join("")}`,
);

// 2. A private ballot gets a tap, then seals itself in an envelope.
const row = (name, i, fill = "#fff3f9", extra = "") =>
  `<g transform="translate(240 ${70 + i * 43})"><rect x="-69" y="-17" width="138" height="37" rx="10" fill="#912051"/><rect x="-69" y="-20" width="138" height="36" rx="10" fill="${fill}">${extra}</rect>${text(0, 5, 20, "#502039", name)}</g>`;
const voter = (name, x, y, times, label) =>
  `<g transform="translate(${x} ${y})">${person(name, label)}<g transform="translate(31 -12)"><g>${move("scale", "0;0;1.25;1;1;0", times)}${check}</g></g></g>`;
const ballot = frame(
  "ml-vote",
  "A finger picks Leo on a phone. The vote is sealed in an envelope while friends finish voting.",
  "#8a5cff",
  `${voter("Maya", 72, 48, "0;.12;.17;.21;.97;1")}
${voter("Zoe", 408, 48, "0;.27;.32;.36;.97;1")}
${voter("Leo", 72, 166, "0;.62;.67;.71;.97;1")}
${voter("Sam", 408, 166, "0;.48;.53;.57;.97;1", "You")}
<rect x="152" y="5" width="176" height="230" rx="24" fill="${INK}" stroke="#7466d8" stroke-width="4"/>
<rect x="161" y="14" width="158" height="212" rx="16" fill="#ffc4e0"/>
<g>${fade("1;1;0;0;1", "0;.42;.46;.97;1")}
${text(240, 39, 18, "#912051", "Pick a person")}
${row("Maya", 0)}
${row("Leo", 1, "#ffe458", `<animate attributeName="fill" values="#fff3f9;#ffe458;#ffe458;#fff3f9" keyTimes="0;.28;.97;1" calcMode="discrete" dur="6s" repeatCount="indefinite"/>`)}
${row("Zoe", 2)}
${row("You", 3)}
<g transform="translate(298 122)">${move("translate", "330 262;330 262;298 122;298 128;298 122;298 122;330 262", "0;.08;.24;.28;.32;.42;1")}
<path d="M-7 34V5a7 7 0 0 1 14 0v17l17 4q10 3 8 13l-5 23H0L-17 42q-5-9 3-10z" fill="#fff" stroke="${INK}" stroke-width="4"/></g>
</g>
<g opacity="0">${fade("0;0;1;1;0", "0;.44;.48;.96;1")}
<g transform="translate(240 104)"><g>${move("scale", ".5;.5;1.08;1;1", "0;.44;.51;.57;1")}
<rect x="-62" y="-42" width="124" height="86" rx="11" fill="#fff3f9" stroke="#912051" stroke-width="4"/>
<path d="M-60-37 0 12 60-37" fill="none" stroke="#912051" stroke-width="4"/>
<g transform="translate(0 10)"><g>${move("scale", "0;0;1.3;1;1", "0;.54;.6;.65;1")}<circle r="20" fill="#ffe04c" stroke="#912051" stroke-width="4"/>${text(0, 9, 25, "#502039", "?")}</g></g></g></g>
${text(240, 186, 22, "#912051", "Vote locked")}
${text(240, 209, 16, "#912051", "Stays secret")}
</g>`,
);

// 3. The favorite takes the award. Ballots that picked them earn a point.
const CONFETTI = [
  [60, "#ffe04c", 0.3], [124, "#75e2f4", 0.36], [178, "#77f3a7", 0.32],
  [236, "#ff7b6b", 0.38], [298, "#ffe04c", 0.31], [352, "#fff", 0.35],
  [404, "#77f3a7", 0.33], [438, "#75e2f4", 0.39],
];
const card = (x, name, hit, at) =>
  `<g transform="translate(${x} 200)"><g>${move("translate", "0 70;0 70;0 0;0 0;0 70", `0;${at};${(at + 0.08).toFixed(2)};.96;1`)}
<g${hit ? "" : ' opacity=".8"'}><rect x="-62" y="-22" width="124" height="48" rx="12" fill="${hit ? "#ffe04c" : "#c9c4e6"}" stroke="${INK}" stroke-width="4"/>
${text(0, -4, 14, "#502039", "Voted for")}${text(0, 18, 22, "#502039", name)}</g>
${hit ? `<g transform="translate(56 -20)"><g>${move("scale", "0;0;1.35;1;1;0", `0;${(at + 0.12).toFixed(2)};${(at + 0.17).toFixed(2)};${(at + 0.21).toFixed(2)};.96;1`)}<circle r="19" fill="#77f3a7" stroke="${INK}" stroke-width="4"/>${text(-1, 7, 20, INK, "+1")}</g></g>` : ""}</g></g>`;
const award = frame(
  "ml-win",
  "Leo wins The Sandal Sensation award. Two ballots for Leo earn one point each. A ballot for Zoe does not.",
  "#ffb13d",
  `${tv("ml-win", 34, 8, 412, 152)}
<g transform="translate(108 84)"><g><animateTransform attributeName="transform" type="rotate" values="0;360" dur="6s" repeatCount="indefinite"/>
<path d="${Array.from({ length: 8 }, (_, i) => {
    const at = (angle) => `${(56 * Math.cos(angle)).toFixed(1)} ${(56 * Math.sin(angle)).toFixed(1)}`;
    const a = (i * Math.PI) / 4;
    return `M0 0L${at(a)}L${at(a + 0.38)}Z`;
  }).join("")}" fill="#ffe04c" opacity=".55"/></g></g>
<ellipse cx="108" cy="140" rx="46" ry="7" fill="#8c1a58"/>
<g transform="translate(108 94) scale(.9)">${dancer(cast.Leo.head + face, "#45b8ff", "#a9673f")}</g>
<g>${fade("0;0;1;1;0", "0;.06;.12;.96;1")}${text(298, 52, 27, "#fff", "Leo wins!")}</g>
<g transform="translate(298 101) rotate(-3)"><g>${move("scale", "0;0;1.15;1;1;0", "0;.16;.23;.28;.97;1")}
<rect x="-126" y="-37" width="252" height="76" rx="14" fill="#ffe04c" stroke="${INK}" stroke-width="5"/>
${text(0, -7, 23, "#502039", "The Sandal")}${text(0, 24, 29, "#912051", "Sensation")}</g></g>
${CONFETTI.map(
  ([x, fill, at], i) =>
    `<g transform="translate(${x} ${22 + (i % 3) * 5})" opacity="0">${fade("0;0;1;0;0", `0;${at};${(at + 0.03).toFixed(2)};${(at + 0.4).toFixed(2)};1`)}<g>${move("translate", "0 -8;0 -8;0 122;0 122", `0;${at};${(at + 0.4).toFixed(2)};1`)}<rect x="-4" y="-4" width="8" height="8" rx="1.5" fill="${fill}" transform="rotate(${i * 31})"/></g></g>`,
).join("")}
${card(100, "Leo", true, 0.42)}
${card(240, "Leo", true, 0.5)}
${card(380, "Zoe", false, 0.58)}`,
);

export default [
  {
    title: "Who fits the question?",
    text: "Who could win a dance battle in flip-flops? Picture your friends. Pick one.",
    art: question,
  },
  {
    title: "Vote in secret",
    text: "Tap one name on your phone before time runs out. You can even pick yourself.",
    art: ballot,
  },
  {
    title: "Match the favorite",
    text: "Leo wins! Back a top pick with at least two votes and you score a point.",
    art: award,
  },
];
