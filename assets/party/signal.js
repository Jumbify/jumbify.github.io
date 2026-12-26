// Signal Lost's waveforms. Shapes depend only on the seat or line number, so
// they can't say anything about a role before the report does.
import { age, gains, tally } from "./motion.js";

const width = 1000;
// Repeatable noise: the same line looks the same on every screen and redraw.
const jitter = (n) => {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return (x - Math.floor(x)) * 2 - 1;
};
const line = (y, step = 10) => {
  let d = "";
  for (let x = 0; x <= width; x += step) d += (x ? "L" : "M") + x + " " + y(x).toFixed(1);
  return d;
};
const path = (name, d) => `<path class="${name}" d="${d}"/>`;
const noise = (i) =>
  path("noise", line((x) => 50 + Math.sin(x / (31 + i * 9) + i * 2) * 11 + jitter(x + i * 97) * (7 + i * 4)));
const shapes = {
  // Caught: a burst in the middle of the band.
  caught: line((x) => 50 + Math.sin(x / 6.2) * 47 * Math.exp(-(((x - 500) / 105) ** 2)), 4),
  escaped: line(() => 50, width),
  lock: line((x) => 50 - Math.sin((x / width) * Math.PI * 10) * 36, 5),
};
export const scope = (result = "") =>
  `<svg class="scope ${result}" viewBox="0 0 ${width} 100" preserveAspectRatio="none" aria-hidden="true">${[0, 1, 2, 3].map(noise).join("")}${result ? path("tone", shapes[result]) : ""}</svg>`;
export const trace = (seat) =>
  `<svg class="trace" viewBox="0 0 ${width} 100" preserveAspectRatio="none" aria-hidden="true">${path("noise", line((x) => 50 + Math.sin(x / 40 + seat) * 16 + jitter(x + seat * 131) * 24, 20))}</svg>`;

// Every channel sits at its own spot on the dial.
export function tuner(channel) {
  let at = 0;
  for (const letter of channel) at = (at * 31 + letter.charCodeAt(0)) % 83;
  return `<div class="tuner" style="--station:${at + 8}%" aria-hidden="true"></div>`;
}

// The standings keep their old scores until the static has cleared.
const scores = 2600;
export function playSignal(room, g) {
  // The backdrop sits outside the screen, so it needs the screen's age too.
  document.body.style.setProperty("--age", -Math.round(age()) + "ms");
  tally(room.querySelector(".standings"), g.players, gains(g.players), age() - scores);
}
