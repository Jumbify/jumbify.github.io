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

// Around the boat and back to where it began.
const lap = Array.from({ length: 13 }, (_, i) => {
  const a = Math.PI * 0.75 + (i / 12) * Math.PI * 2;
  return [0.5 + i * 0.27, `${(170 + Math.cos(a) * 82).toFixed(0)} ${(122 + Math.sin(a) * 62).toFixed(0)}`];
});
const [[, home]] = lap;
const task = svg(
  "A duck swims around a boat, then the screen says someone completed their task",
  `${put(170, 122, toyArt.boat, "", 1.3)}
${put(330, 70, duck(), move([[1, "330 70"], [2.4, "390 96"], [4.6, "390 96"], [5.8, "330 70"]]))}${put(400, 180, duck())}${put(330, 160, duck(), move([[0.6, "330 160"], [2, "290 190"], [4.4, "290 190"], [5.6, "330 160"]]))}${put(56, 52, duck())}
${put(...home.split(" "), duck(), move(lap))}
<g>${fade([[4, 0], [4.25, 1], [5.6, 1], [5.8, 0]])}<rect x="70" y="6" width="340" height="38" rx="19" fill="#fff" stroke="${ink}" stroke-width="4"/><text x="240" y="32" ${font} font-size="19" text-anchor="middle" fill="${ink}">Someone completed their task!</text></g>`,
);

const number = (x, y, n, hot = "") =>
  `<g transform="translate(${x} ${y})"><circle r="17" fill="#fff" stroke="${ink}" stroke-width="4"/>${hot}<text y="7" ${font} font-size="19" text-anchor="middle" fill="${ink}">${n}</text></g>`;
const freeze = svg(
  "The pool freezes, every duck gets a number, and duck 3 turns out to be Sam",
  `${put(90, 90, duck())}${put(400, 84, duck())}${put(110, 196, duck())}${put(392, 196, duck())}
${put(246, 150, `<g>${spin([[2.8, "0"], [3.5, "360"]])}${duck()}<g>${fade([[2.8, 0], [3.1, 1], [5.6, 1], [5.8, 0]])}${duck(pink)}</g></g>`, move([[2.7, "246 150"], [3.1, "246 96"], [3.5, "246 150"]]), 1.4)}
<g>${fade([[0.7, 0], [0.9, 1], [2.7, 1], [2.8, 0]])}${number(90, 46, 1)}${number(400, 40, 2)}${number(110, 152, 4)}${number(392, 152, 5)}${number(246, 92, 3, `<circle r="17" fill="${pink}" stroke="${ink}" stroke-width="4">${fade([[1.5, 0], [1.7, 1]])}</circle>`)}</g>
${words(246, 60, "It’s Sam!", 42, fade([[3.3, 0], [3.5, 1], [5.6, 1], [5.8, 0]]))}`,
);

export default [
  {
    title: "Which duck is you?",
    text: "Move the stick and watch for the duck that copies you. Don’t say it out loud.",
    art: find,
  },
  {
    title: "Do your secret task",
    text: "Earn 1 point for your task. Decoys copy tasks too. Stay hidden all round for 2 more.",
    art: task,
  },
  {
    title: "Freeze! Who’s real?",
    text: "Pick a duck on your phone. Right scores 2 points, wrong loses 1. Or skip.",
    art: freeze,
  },
];
