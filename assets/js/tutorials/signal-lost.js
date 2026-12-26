// Three looping 6s slides. Base attributes hold the finished scene, so removing
// the <animate*> elements leaves a complete still for reduced motion.
const CYAN = "#45d9ff";
const GOLD = "#ffd34e";
const MINT = "#6ee7a0";
const CORAL = "#ff7a59";
const CREW = [CYAN, GOLD, MINT];

const timing = (values, times) =>
  `values="${values}" keyTimes="${times}" dur="6s" repeatCount="indefinite" calcMode="spline" keySplines="${times
    .split(";")
    .slice(1)
    .map(() => ".3 0 .2 1")
    .join(";")}"`;
const animate = (name, values, times) =>
  `<animate attributeName="${name}" ${timing(values, times)}/>`;
const transform = (type, values, times) =>
  `<animateTransform attributeName="transform" type="${type}" ${timing(values, times)}/>`;
const at = (seconds) => +(seconds / 6).toFixed(4);

// Fade in, or spring in around the local origin, at a given second.
const show = (s) =>
  animate("opacity", "0;0;1;1", `0;${at(s)};${at(s + 0.2)};1`);
const hide = (s) =>
  animate("opacity", "1;1;0;0", `0;${at(s)};${at(s + 0.25)};1`);
const pop = (s) =>
  transform("scale", "0;0;1.2;1;1", `0;${at(s)};${at(s + 0.25)};${at(s + 0.45)};1`);
const group = (x, y, content) =>
  `<g transform="translate(${x} ${y})">${content}</g>`;
const popIn = (x, y, s, content) => group(x, y, `<g>${pop(s)}${content}</g>`);
const label = (x, y, size, fill, text) =>
  `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}">${text}</text>`;

const mask = `<path d="M-19-9Q0-3 19-9Q20 6 9 6Q3 6 0 0Q-3 6-9 6Q-20 6-19-9Z" fill="#160d1c"/><path d="M-13-2l8 3M13-2l-8 3" stroke="#fff" stroke-width="3"/>`;
const operator = (color, extra = "") =>
  `<path d="M0-19v-8" stroke="${color}" stroke-width="3"/><circle cy="-29" r="4" fill="${color}"/><rect x="-19" y="-19" width="38" height="36" rx="14" fill="${color}"/><rect x="-24" y="-8" width="8" height="16" rx="4" fill="#fff"/><rect x="16" y="-8" width="8" height="16" rx="4" fill="#fff"/><circle cx="-7" cy="-2" r="3" fill="#10182f"/><circle cx="7" cy="-2" r="3" fill="#10182f"/><path d="M-5 7Q0 11 5 7" fill="none" stroke="#10182f" stroke-width="2.5"/>${extra}`;

const scene = (id, title, content) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 240" role="img" aria-labelledby="${id}-title" font-family="system-ui, -apple-system, 'Segoe UI', Arial, sans-serif" font-weight="800" text-anchor="middle" stroke-linecap="round"><title id="${id}-title">${title}</title><defs><radialGradient id="${id}-bg" cx="50%" cy="35%" r="80%"><stop stop-color="#1a2c5c"/><stop offset="1" stop-color="#091126"/></radialGradient></defs><rect width="480" height="240" fill="url(#${id}-bg)"/><g fill="none" stroke="#5f86d8" stroke-opacity=".14" stroke-width="2"><circle cx="240" cy="120" r="60"/><circle cx="240" cy="120" r="130"/><circle cx="240" cy="120" r="200"/><circle cx="240" cy="120" r="60">${animate("r", "20;270", "0;1")}${animate("stroke-opacity", ".4;0", "0;1")}</circle></g>${content}</svg>`;

const phone = (width, height, color, content) =>
  `<rect x="${-width / 2}" width="${width}" height="${height}" rx="13" fill="#050a18" stroke="${color}" stroke-width="4"/>${content}`;
const lock = (color, s) =>
  `<g opacity="0">${hide(s)}<rect x="-11" y="55" width="22" height="18" rx="4" fill="${color}"/><path d="M-6 55v-6a6 6 0 0 1 12 0v6" fill="none" stroke="${color}" stroke-width="4"/></g>`;
const candidates = ["WHALE", "CRAB", "CORAL"];

const roles = scene(
  "signal-lost-roles",
  "Three crew phones show Crab. The interceptor's phone shows Whale, Crab and Coral.",
  label(134, 28, 20, CYAN, "CREW") +
    label(384, 28, 20, CORAL, "INTERCEPTOR") +
    `<path d="M272 18l8 34-14 34 14 34-14 34 14 34-8 34" fill="none" stroke="#7f9be0" stroke-opacity=".5" stroke-width="3" stroke-dasharray="2 9"/>` +
    CREW.map((color, i) => {
      const x = 52 + i * 82;
      const s = 0.6 + i * 0.3;
      return (
        group(x, 76, operator(color)) +
        group(
          x,
          106,
          phone(
            74,
            118,
            color,
            `<g>${show(s)}<rect x="-32" y="40" width="64" height="38" rx="8" fill="${color}"/>${label(0, 66, 20, "#10182f", "CRAB")}</g>${lock(color, s)}`,
          ),
        )
      );
    }).join("") +
    group(384, 76, operator(CORAL, mask)) +
    group(
      384,
      106,
      phone(
        152,
        118,
        CORAL,
        candidates
          .map(
            (word, i) =>
              `<g>${show(2 + i * 0.35)}<rect x="-67" y="${9 + i * 34}" width="134" height="30" rx="8" fill="#3b2136"/>${label(0, 32 + i * 34, 22, "#fff", word)}</g>`,
          )
          .join("") +
          lock(CORAL, 1.75) +
          `<rect x="-67" y="9" width="134" height="30" rx="8" fill="none" stroke="${GOLD}" stroke-width="4" opacity="0">${show(3.2)}${animate("y", "9;9;43;43;77;77;43;43", `0;${at(3.6)};${at(3.8)};${at(4.3)};${at(4.5)};${at(5)};${at(5.2)};1`)}</rect>`,
      ),
    ) +
    [332, 436]
      .map((x, i) => popIn(x, 80, 3.2 + i * 0.2, label(0, 10, 32, GOLD, "?")))
      .join(""),
);

const clues = ["CLAW", "SWIM", "PINCH", "SHELL"];
const senders = [CYAN, CORAL, GOLD, MINT];
const transmit = scene(
  "signal-lost-clues",
  "Four players send sealed clues to the TV. Claw, Swim, Pinch and Shell appear together.",
  `<rect x="22" y="12" width="436" height="126" rx="16" fill="#050a18" stroke="#6b8cdd" stroke-width="4"/><path d="M200 140h80l8 10h-96Z" fill="#6b8cdd"/>` +
    label(240, 42, 20, "#c5d5ff", "OCEAN LIFE") +
    clues
      .map((word, i) => {
        const x = 84 + i * 104;
        const color = senders[i];
        const s = 0.6 + i * 0.45;
        return (
          `<rect x="${x - 47}" y="60" width="94" height="58" rx="10" fill="#14234a" stroke="${color}" stroke-opacity=".6" stroke-width="2" stroke-dasharray="5 6"/>` +
          group(
            x,
            208,
            `<g fill="none" stroke="${color}" stroke-width="3"><path d="M-9-37a13 13 0 0 1 18 0" opacity=".8">${animate("opacity", "0;0;1;0;0", `0;${at(s - 0.3)};${at(s)};${at(s + 0.4)};1`)}</path><path d="M-15-44a22 22 0 0 1 30 0" opacity=".5">${animate("opacity", "0;0;1;0;0", `0;${at(s - 0.1)};${at(s + 0.2)};${at(s + 0.6)};1`)}</path></g>` +
              operator(color),
          ) +
          group(
            x,
            89,
            `<g opacity="0">${animate("opacity", "0;0;1;1;0;0", `0;${at(s)};${at(s + 0.15)};${at(3.3)};${at(3.4)};1`)}<g>${transform("translate", "0 80;0 80;0 0;0 0", `0;${at(s)};${at(s + 0.8)};1`)}<rect x="-24" y="-16" width="48" height="32" rx="5" fill="${color}"/><path d="M-22-13L0 4 22-13" fill="none" stroke="#10182f" stroke-width="3"/></g></g>`,
          ) +
          popIn(
            x,
            89,
            3.35,
            `<rect x="-49" y="-31" width="98" height="62" rx="11" fill="${color}"/>${label(0, 8, 23, "#10182f", word)}`,
          )
        );
      })
      .join(""),
);

const vote = scene(
  "signal-lost-vote",
  "Three crew votes catch the interceptor, while the interceptor picks Crab from three words.",
  group(130, 84, `<g transform="scale(1.3)">${operator(CORAL, `<g>${show(3.3)}${mask}</g>`)}</g>`) +
    `<rect x="86" y="113" width="88" height="29" rx="9" fill="${CORAL}"/>` +
    label(130, 135, 21, "#10182f", "SWIM") +
    CREW.map((color, i) => {
      const x = 36 + i * 94;
      const target = 100 + i * 30;
      const s = 0.7 + i * 0.5;
      return (
        group(x, 210, operator(color)) +
        group(
          target,
          159,
          `<g>${show(s)}<g>${transform("translate", `${x - target} 40;${x - target} 40;0 0;0 0`, `0;${at(s)};${at(s + 0.8)};1`)}<circle r="12" fill="${color}"/><path d="M-5 0l4 4 7-8" fill="none" stroke="#10182f" stroke-width="3.5"/></g></g>`,
        ) +
        popIn(x + 42, 210, 3.7 + i * 0.12, label(0, 8, 24, "#fff", "+2"))
      );
    }).join("") +
    popIn(
      130,
      21,
      3.3,
      `<g transform="rotate(-4)"><rect x="-66" y="-17" width="132" height="34" rx="8" fill="${GOLD}"/>${label(0, 8, 24, "#10182f", "CAUGHT!")}</g>`,
    ) +
    `<path d="M288 22v196" stroke="#7f9be0" stroke-opacity=".5" stroke-width="3" stroke-dasharray="2 9"/>` +
    label(384, 35, 22, CORAL, "DECODE") +
    group(
      384,
      50,
      phone(
        152,
        164,
        CORAL,
        candidates
          .map(
            (word, i) =>
              `<rect x="-65" y="${12 + i * 48}" width="130" height="42" rx="9" fill="#3b2136"/>${label(0, 41 + i * 48, 24, "#fff", word)}`,
          )
          .join("") +
          `<g>${show(4.4)}<rect x="-65" y="60" width="130" height="42" rx="9" fill="${MINT}"/>${label(-14, 89, 24, "#10182f", "CRAB")}<path d="M34 81l7 7 13-15" fill="none" stroke="#10182f" stroke-width="5"/></g>`,
      ),
    ) +
    group(
      450,
      138,
      `<g>${transform("translate", "-10 -48;-10 -48;-10 48;-10 48;0 0;0 0", `0;${at(1.3)};${at(1.9)};${at(3.4)};${at(4)};1`)}<g>${transform("scale", "1;1;.75;1;1", `0;${at(4.15)};${at(4.4)};${at(4.65)};1`)}<path d="M0 0v27l7-6 6 13 7-3-6-13h10Z" fill="#fff" stroke="#10182f" stroke-width="3" stroke-linejoin="round"/></g></g>`,
    ) +
    popIn(
      454,
      54,
      4.7,
      `<circle r="21" fill="${GOLD}"/>${label(-1, 8, 22, "#10182f", "+1")}`,
    ),
);

export default [
  {
    title: "Check your phone",
    text: "The crew sees “crab.” The interceptor sees three words and has to bluff.",
    art: roles,
  },
  {
    title: "Send a one-word clue",
    text: "“Claw” might convince the crew you know the word. It might also help the interceptor.",
    art: transmit,
  },
  {
    title: "“Swim” narrows it down.",
    text: "The crew votes on who’s bluffing. The interceptor tries to pick the crew’s word.",
    art: vote,
  },
];
