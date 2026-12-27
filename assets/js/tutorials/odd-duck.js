// Odd Duck tutorial slides. Each SVG loops every 6 seconds. The plain
// attributes form a complete still for when the animations are removed.
import { duck, toyArt } from "../../party/duck-art.js";
const pink = "#ff5f7e";
const ink = "#4a2c05";
const font = 'font-family="ui-rounded, system-ui, sans-serif" font-weight="900"';

// Frames are [seconds, value]. The first and last values hold to the loop ends.
function timing(frames) {
  const all = [...frames];
  if (all[0][0] > 0) all.unshift([0, all[0][1]]);
  if (all.at(-1)[0] < 6) all.push([6, all.at(-1)[1]]);
  return `values="${all.map((f) => f[1]).join(";")}" keyTimes="${all.map((f) => +(f[0] / 6).toFixed(4)).join(";")}" dur="6s" repeatCount="indefinite"`;
}
const fade = (frames) => `<animate attributeName="opacity" ${timing(frames)}/>`;
const move = (frames) => `<animateTransform attributeName="transform" type="translate" ${timing(frames)}/>`;
const spin = (frames) => `<animateTransform attributeName="transform" type="rotate" ${timing(frames)}/>`;
const put = (x, y, art, animation = "", scale = 1) =>
  `<g transform="translate(${x} ${y})">${animation}<g transform="scale(${scale})">${art}</g></g>`;
const svg = (label, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 240" role="img" aria-label="${label}"><rect width="480" height="240" fill="#43bdee"/><g fill="none" stroke="#fff" stroke-opacity=".3" stroke-width="4" stroke-linecap="round"><path d="M190 30q10-9 20 0t20 0M330 58q10-9 20 0t20 0M250 128q10-9 20 0t20 0M400 178q10-9 20 0t20 0M210 214q10-9 20 0t20 0"/></g>${body}</svg>`;
const words = (x, y, text, size, animation) =>
  `<text x="${x}" y="${y}" ${font} font-size="${size}" text-anchor="middle" fill="#fff27a" stroke="${ink}" stroke-width="7" stroke-linejoin="round" paint-order="stroke">${animation}${text}</text>`;

const path = [[0.6, 0, 0], [2, 60, 0], [2.4, 60, 0], [3.6, 60, 44], [5.4, 60, 44], [5.8, 0, 0]];
const find = svg(
  "A thumb moves the stick and one duck in the crowd moves the same way",
  `<rect x="14" y="26" width="140" height="188" rx="22" fill="#ffd32e" stroke="#fff" stroke-width="5"/>
<circle cx="84" cy="124" r="50" fill="#1b93c7" stroke="#fff" stroke-width="5"/>
${put(84, 124, `<circle r="22" fill="${pink}" stroke="${ink}" stroke-width="4"/>`, move([[0.4, "84 124"], [0.7, "108 124"], [2, "108 124"], [2.2, "84 124"], [2.4, "84 148"], [3.6, "84 148"], [3.8, "84 124"]]))}
${put(210, 60, duck())}${put(420, 54, duck(), move([[1, "420 54"], [2.6, "376 40"], [4.4, "376 40"], [5.6, "420 54"]]))}${put(222, 186, duck(), move([[2.6, "222 186"], [4.2, "250 196"], [5.8, "222 186"]]))}${put(428, 190, duck())}
${put(340, 144, `<circle r="40" fill="none" stroke="#fff" stroke-width="5" stroke-dasharray="9 9">${fade([[2.2, 0], [2.6, 1], [5.2, 1], [5.5, 0]])}</circle>${duck()}`, move(path.map(([t, x, y]) => [t, `${280 + x} ${100 + y}`])))}
${words(340, 88, "That’s me!", 26, fade([[3.5, 0], [3.8, 1], [5.2, 1], [5.5, 0]]))}`,
);

const route = [[0, "60 176"], [1, "104 78"], [1.5, "104 78"], [2.5, "238 160"], [3, "238 160"], [4, "372 78"], [5.6, "372 78"], [5.9, "60 176"]];
const toys = svg(
  "A duck swims to a boat, an octopus and a whale while other ducks do the same",
  `${put(104, 62, toyArt.boat, "", 1.2)}${put(238, 142, toyArt.octopus, "", 1.2)}${put(372, 62, toyArt.whale, "", 1.2)}
${put(170, 196, duck(), move([[0.4, "170 196"], [2, "232 188"], [3.4, "232 188"], [5, "150 206"], [5.9, "170 196"]]))}${put(420, 172, duck(), move([[1, "420 172"], [2.4, "410 98"], [4, "410 98"], [5.6, "420 172"]]))}${put(60, 120, duck(), move([[2, "60 120"], [3.2, "84 92"], [5.8, "60 120"]]))}
${put(372, 78, duck(), move(route))}
${[[104, 1.05], [238, 2.55], [372, 4.05]].map(([x, t]) => `<g transform="translate(${x} ${x === 238 ? 92 : 24})"><g>${fade([[t, 0], [t + 0.2, 1], [5.5, 1], [5.7, 0]])}<circle r="17" fill="#36b37e" stroke="#fff" stroke-width="4"/><path d="M-7 0l5 6 9-12" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></g></g>`).join("")}`,
);

const dunk = svg(
  "One duck bumps the duck beside it, which flips over and turns out to be Sam",
  `${put(80, 66, duck())}${put(400, 60, duck())}${put(92, 190, duck())}${put(408, 188, duck())}
${put(214, 132, duck(), move([[0.6, "150 132"], [1.7, "196 132"], [2, "196 104"], [2.3, "214 132"], [5.6, "214 132"], [5.8, "150 132"]]), 1.3)}
${put(286, 132, `<g transform="rotate(180)">${spin([[2.2, "0"], [2.6, "180"], [5.6, "180"], [5.8, "0"]])}${duck()}<g>${fade([[2.3, 0], [2.6, 1], [5.6, 1], [5.8, 0]])}${duck(pink)}</g></g>`, "", 1.3)}
<g fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round">${fade([[2.15, 0], [2.25, 1], [2.9, 0]])}<path d="M246 84l-9-22M326 84l9-22M286 74V50M236 176l-16 12M336 176l16 12"/></g>
${words(286, 74, "Sam!", 40, fade([[2.5, 0], [2.8, 1], [5.5, 1], [5.7, 0]]))}`,
);

export default [
  {
    title: "Which duck is you?",
    text: "Move the stick and watch for the duck that copies you. Don’t say it out loud.",
    art: find,
  },
  {
    title: "Reach all five toys",
    text: "Get there first for 2 points. The crowd visits toys too, so act natural.",
    art: toys,
  },
  {
    title: "Dunk your friends",
    text: "Spotted someone? Get close and tap Dunk for a point. You only have three.",
    art: dunk,
  },
];
