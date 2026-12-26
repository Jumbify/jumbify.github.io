// Three looping six-second scenes. Base attributes form a readable still for
// reduced motion. Every id is prefixed per slide so scenes can share a page.
const FONT = 'font-family="system-ui,-apple-system,sans-serif"';

// Animations share one 6s loop. Times are in seconds.
const keys = (frames) =>
  `values="${frames.map((f) => f[1]).join(";")}" keyTimes="${frames
    .map((f) => +(f[0] / 6).toFixed(4))
    .join(";")}" dur="6s" repeatCount="indefinite"`;
const anim = (attr, ...frames) =>
  `<animate attributeName="${attr}" ${keys(frames)}/>`;
const move = (type, ...frames) =>
  `<animateTransform attributeName="transform" type="${type}" ${keys(frames)}/>`;
// Fade in at a and, optionally, out at b.
const show = (a, b) =>
  b
    ? anim("opacity", [0, 0], [a, 0], [a + 0.15, 1], [b, 1], [b + 0.15, 0], [6, 0])
    : anim("opacity", [0, 0], [a, 0], [a + 0.15, 1], [5.8, 1], [6, 0]);
const hide = (a) =>
  anim("opacity", [0, 1], [a, 1], [a + 0.15, 0], [5.8, 0], [6, 1]);

const text = (x, y, size, fill, value, extra = "") =>
  `<text x="${x}" y="${y}" font-size="${size}" font-weight="800" text-anchor="middle" fill="${fill}" ${extra}>${value}</text>`;

const heart = (x, y, fill, extra = "", inner = "") =>
  `<path transform="translate(${x} ${y})" d="M0 8C-13-1-9-9-4.5-9Q-1-9 0-5.5Q1-9 4.5-9C9-9 13-1 0 8Z" fill="${fill}" ${extra}>${inner}</path>`;
const hearts = (x, y, lives, fill = "#ff6f86") =>
  [0, 1, 2]
    .map((i) =>
      heart(x + (i - 1) * 23, y, i < lives ? fill : "#8f87a8", i < lives ? "" : 'opacity=".35"'),
    )
    .join("");

const bomb = (id, beat = ".85s") => `<g>
  <animateTransform attributeName="transform" type="scale" values="1.1;1" dur="${beat}" repeatCount="indefinite"/>
  <circle r="42" fill="#ff4939" opacity=".2"/>
  <path d="M16-24Q24-46 40-38" fill="none" stroke="#e8c48a" stroke-width="5" stroke-linecap="round"/>
  <circle r="29" fill="url(#${id}-ball)" stroke="#8d80bd" stroke-width="2"/>
  <rect x="7" y="-33" width="17" height="11" rx="3" transform="rotate(32 15 -27)" fill="#8d80bd"/>
  <path d="M-18-5Q-15-17-5-19" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".7"/>
  <g transform="translate(41 -38)"><g>
    <animateTransform attributeName="transform" type="rotate" values="0;45" dur=".3s" repeatCount="indefinite"/>
    <path d="M0-15 3.5-5 11-11 5-3.5 15 0 5 3.5 11 11 3.5 5 0 15-3.5 5-11 11-5 3.5-15 0-5-3.5-11-11-3.5-5Z" fill="#ff8a2b"/>
    <circle r="5" fill="#fff3b0"><animate attributeName="r" values="4;7;4" dur=".3s" repeatCount="indefinite"/></circle>
  </g></g>
</g>`;

const face = (x, y, fill, mood = "M-8 7Q0 14 8 7") =>
  `<g transform="translate(${x} ${y})"><circle r="25" fill="${fill}"/><g fill="#1b1330"><circle cx="-8" cy="-4" r="3.5"/><circle cx="8" cy="-4" r="3.5"/></g><path d="${mood}" fill="none" stroke="#1b1330" stroke-width="3" stroke-linecap="round"/></g>`;

const hand = `<path d="M-7 5a7 7 0 0 1 14 0V23L20 26Q29 29 27 38L23 54H-3L-18 35Q-21 28-14 27L-7 32Z" fill="#fff" stroke="#11182f" stroke-width="3" stroke-linejoin="round"/>`;

const scene = (id, label, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 240" role="img" aria-label="${label}" ${FONT}>
<defs>
  <radialGradient id="${id}-sky" cx=".5" cy=".4" r=".8"><stop stop-color="#253160"/><stop offset="1" stop-color="#0b1026"/></radialGradient>
  <radialGradient id="${id}-ball" cx=".35" cy=".3" r=".8"><stop stop-color="#6a5a9c"/><stop offset="1" stop-color="#1d1433"/></radialGradient>
</defs>
<rect width="480" height="240" fill="url(#${id}-sky)"/>
${body}</svg>`;

/* 1. The word says Red, but its ink is blue. The finger resists the decoy. */
const inkButton = (x, y, ink, mark, name) =>
  `<rect x="${x}" y="${y}" width="118" height="46" rx="12" fill="#fff"/><path transform="translate(${x + 25} ${y + 23})" d="${mark}" fill="${ink}"/><text x="${x + 43}" y="${y + 30}" font-size="20" font-weight="800" fill="#201631">${name}</text>`;
const triangle = "M0-10 11 9H-11Z";

const solve = scene(
  "sf1",
  "The word Red is printed in blue ink, so the player taps Blue.",
  `<g transform="translate(94 122) scale(1.55)">${bomb("sf1")}</g>
${text(94, 218, 18, "#ffcf42", "It’s your turn!")}
<rect x="191" y="9" width="278" height="222" rx="26" fill="#0a0d1c" stroke="#7180b8" stroke-width="3"/>
<rect x="199" y="17" width="262" height="206" rx="19" fill="#43264b"/>
<g>${hide(3)}${text(330, 42, 18, "#fff", "Match the ink")}</g>
<g opacity="0">${show(3)}<rect x="270" y="22" width="120" height="28" rx="14" fill="#1b7a4b"/>${text(330, 42, 18, "#fff", "Got it!")}</g>
<rect x="232" y="54" width="196" height="54" rx="13" fill="#1b1330"/>
${text(314, 97, 46, "#55acff", "RED", 'letter-spacing="2"')}
<path transform="translate(393 82) scale(1.35)" d="${triangle}" fill="#55acff"/>
${inkButton(207, 116, "#ff5353", "M-10 0a10 10 0 1 0 20 0a10 10 0 1 0-20 0", "Red")}
${inkButton(335, 116, "#55acff", triangle, "Blue")}
${inkButton(207, 170, "#5be884", "M-9-9H9V9H-9Z", "Green")}
${inkButton(335, 170, "#ffda36", "M0-12 3.5-4 12-3 5.5 3 7.5 11 0 7-7.5 11-5.5 3-12-3-3.5-4Z", "Gold")}
<rect x="335" y="116" width="118" height="46" rx="12" fill="#5be884" fill-opacity=".18" stroke="#36d874" stroke-width="5">${show(2.7)}</rect>
<circle cx="433" cy="147" r="8" fill="none" stroke="#ffcf42" stroke-width="4" opacity="0">
  ${anim("r", [0, 8], [2.6, 8], [3.2, 34], [6, 34])}${anim("opacity", [0, 0], [2.59, 0], [2.6, 1], [3.2, 0], [6, 0])}
</circle>
<g transform="translate(433 148)">
  ${move("translate", [0, "318 186"], [0.8, "303 150"], [1.5, "303 150"], [2.2, "433 156"], [2.5, "433 156"], [2.6, "433 147"], [2.8, "433 156"], [5.4, "433 156"], [6, "318 186"])}
  ${hand}
</g>`,
);

/* 2. Tap a name and the same lit bomb flies to them. Ava just passed it. */
const passButton = (y, name, lives) =>
  `<rect x="29" y="${y}" width="160" height="66" rx="13" fill="#ffcf42"/>${text(109, y + 29, 22, "#201631", name)}${hearts(109, y + 48, lives, "#bc2142")}`;

const pass = scene(
  "sf2",
  "The player taps Leo and the lit bomb flies over. It cannot go straight back to Ava.",
  `<rect x="13" y="9" width="192" height="222" rx="26" fill="#0a0d1c" stroke="#7180b8" stroke-width="3"/>
<rect x="21" y="17" width="176" height="206" rx="19" fill="#43264b"/>
${text(109, 49, 22, "#fff", "Pass to…")}
${passButton(64, "Mia", 2)}${passButton(141, "Leo", 1)}
<rect x="29" y="141" width="160" height="66" rx="13" fill="none" stroke="#ff4f69" stroke-width="5">${show(1.5)}</rect>
<path d="M310 170Q352 88 423 142" fill="none" stroke="#ffcf42" stroke-width="4" stroke-linecap="round" stroke-dasharray="2 11" opacity=".75"/>
<g opacity=".45">${face(258, 44, "#8fa0c8")}</g>${text(258, 91, 18, "#b6c1e2", "Ava")}
<path d="M258 140V104" stroke="#ff6f86" stroke-width="4" stroke-dasharray="5 6"/>
<path d="M249 111 267 129M267 111 249 129" stroke="#ff6f86" stroke-width="6" stroke-linecap="round"/>
${face(345, 44, "#5be884")}${text(345, 91, 18, "#fff", "Mia")}
<circle cx="432" cy="44" r="31" fill="none" stroke="#ff4f69" stroke-width="5">${show(2.7)}</circle>
${face(432, 44, "#ff9d4d", "M-6 9Q0 3 6 9")}${text(432, 91, 18, "#fff", "Leo")}
${face(258, 178, "#55acff")}${text(258, 226, 18, "#fff", "You")}
<g transform="translate(423 146)">
  ${move("translate", [0, "314 184"], [1.8, "314 184"], [2, "336 142"], [2.2, "362 122"], [2.4, "394 122"], [2.7, "423 146"], [5.8, "423 146"], [6, "314 184"])}
  <g>${move("rotate", [0, 0], [1.8, 0], [2.7, 360], [6, 360])}<g transform="scale(.88)">${bomb("sf2", ".44s")}</g></g>
</g>
<g opacity="0">${show(2.9)}<rect x="304" y="193" width="168" height="33" rx="16.5" fill="#bc2142"/>${text(388, 216, 18, "#fff", "Still burning!")}</g>
<circle cx="168" cy="174" r="8" fill="none" stroke="#fff" stroke-width="4" opacity="0">
  ${anim("r", [0, 8], [1.4, 8], [2, 34], [6, 34])}${anim("opacity", [0, 0], [1.39, 0], [1.4, 1], [2, 0], [6, 0])}
</circle>
<g transform="translate(168 176)">
  ${move("translate", [0, "168 112"], [0.5, "168 112"], [1.1, "168 183"], [1.3, "168 183"], [1.4, "168 174"], [1.6, "168 183"], [5.4, "168 183"], [6, "168 112"])}
  ${hand}
</g>`,
);

/* 3. The blast costs Leo his last life, leaving Mia as the survivor. */
const seat = (x, name, fill = "#fff", opacity = 0.09) =>
  `<rect x="${x}" y="54" width="142" height="174" rx="18" fill="${fill}" fill-opacity="${opacity}"/>${text(x + 71, 176, 22, "#fff", name)}`;
const burst =
  "M0-66 14-37 40-54 36-23 68-20 42 2 62 28 31 26 28 58 5 36-16 62-23 32-54 42-39 13-68 0-41-14-52-43-22-34Z";

const survive = scene(
  "sf3",
  "The bomb explodes on Leo, who loses his last life. Mia is the last one standing and wins.",
  `<g opacity="0">${anim("opacity", [0, 1], [2, 1], [2.1, 0], [5.8, 0], [6, 1])}${text(240, 39, 26, "#ffcf42", "Tick… tick… tick…")}</g>
<g>${show(2.1, 3.7)}${text(240, 41, 34, "#ff6b52", "BOOM! −1 life")}</g>
<g opacity="0">${show(3.9)}${text(240, 40, 30, "#ffcf42", "Mia wins!")}</g>
<g opacity=".5">${seat(15, "Ava")}${face(86, 112, "#8fa0c8", "M-7 10H7")}</g>
${text(86, 209, 20, "#c3bbd8", "Out")}
<rect x="169" y="54" width="142" height="174" rx="18" fill="#bc2142" stroke="#ffcf42" stroke-width="4">${hide(3.8)}</rect>
${seat(169, "Leo")}
<g>${anim("opacity", [0, 1], [3.8, 1], [4, 0.45], [5.8, 0.45], [6, 1])}${face(240, 112, "#ff9d4d", "M-7 10Q0 2 7 10")}</g>
<g>${hide(3.7)}${hearts(240, 203, 0)}</g>
<g opacity="0">${move("translate", [0, "0 0"], [2.2, "0 0"], [3.4, "0 28"], [5.9, "0 28"], [6, "0 0"])}${anim("opacity", [0, 1], [2.2, 1], [3.4, 0], [5.8, 0], [6, 1])}${heart(217, 203, "#ff8ca0")}</g>
<g opacity="0">${show(3.8)}${text(240, 209, 20, "#c3bbd8", "Out")}</g>
<rect x="323" y="54" width="142" height="174" rx="18" fill="#ffcf42" fill-opacity=".25" stroke="#ffcf42" stroke-width="4" opacity="0">${show(3.9)}</rect>
${seat(323, "Mia")}
<g>${move("translate", [0, "0 0"], [3.9, "0 0"], [4.2, "0 -9"], [4.5, "0 0"], [4.8, "0 -9"], [5.1, "0 0"], [6, "0 0"])}
  ${face(394, 118, "#5be884")}
  <path d="M374 91 369 65 384 76 394 60 404 76 419 65 414 91Z" fill="#ffcf42" stroke="#fff3b0" stroke-width="2" stroke-linejoin="round" opacity="0">${show(3.9)}</path>
</g>
${hearts(394, 203, 2)}
<g opacity="0">${anim("opacity", [0, 1], [2, 1], [2.05, 0], [5.8, 0], [6, 1])}<g transform="translate(276 122) scale(.88)">${bomb("sf3", ".22s")}</g></g>
<g transform="translate(240 105) scale(.82)">${anim("opacity", [0, 0], [1.99, 0], [2, 1], [3.2, 1], [3.7, 0], [6, 0])}<g>
  ${move("scale", [0, 0.2], [2, 0.2], [2.2, 1.15], [2.4, 1], [3.2, 1.05], [3.7, 1.4], [6, 1.4])}
  <path d="${burst}" fill="#ff4939"/><path d="${burst}" transform="rotate(20) scale(.72)" fill="#ff9d2b"/><path d="${burst}" transform="scale(.42)" fill="#fff3b0"/>
</g></g>
<g fill="#ffcf42" opacity="0">${show(4, 5.4)}
  ${[
    [340, 74, "#ff6f86"],
    [448, 78, "#55acff"],
    [336, 128, "#ffcf42"],
    [452, 134, "#bd90ff"],
  ]
    .map(
      ([x, y, c], i) =>
        `<rect x="${x}" y="${y}" width="9" height="9" rx="2" fill="${c}"><animate attributeName="y" values="${y - 8};${y + 16};${y - 8}" dur="${1 + i * 0.2}s" repeatCount="indefinite"/></rect>`,
    )
    .join("")}
</g>`,
);

export default [
  {
    title: "Tap the ink color",
    text: "Solve the puzzle to pass the bomb. Here, RED is printed in blue, so tap Blue.",
    art: solve,
  },
  {
    title: "The fuse keeps burning",
    text: "Tap a name to pass the bomb. The timer doesn’t reset. Sorry, Leo.",
    art: pass,
  },
  {
    title: "Down to Mia and Leo",
    text: "You start with three lives. Each blast costs you one. Last player left wins.",
    art: survive,
  },
];
