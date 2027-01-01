// Odd Duck's drawings, shared by the pool, the phones and the tutorial.
// Everything is centered on 0,0 and about 60 units wide.
const ink = "#4a2c05";
export const yellow = "#ffd32e";

export const duck = (fill = yellow, extra = "") =>
  `<g stroke="${ink}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"><path fill="${fill}" d="M-27-5C-29 14-17 23 1 23 19 23 27 13 25 1 23-5 17-6 12-4 2-1-9 0-15-5-19-9-25-11-27-5Z"/><path fill="#ff8a1f" d="M21-17q9-3 10 2-2 5-11 4Z"/><circle cx="11" cy="-14" r="12.5" fill="${fill}"/><path fill="none" d="M-13 5q8 12 20 3"/></g><circle cx="15" cy="-17" r="2.8" fill="${ink}"/>${extra}`;

export const crown = `<path transform="translate(9 -27) rotate(8)" d="M-10 2l-3-13 7 5L0-15l6 9 7-5-3 13z" fill="#ff5f8d" stroke="${ink}" stroke-width="3" stroke-linejoin="round"/>`;

const line = `stroke="${ink}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"`;
export const toyArt = {
  boat: `<g ${line}><path fill="#fff" d="M-3-27v32h-19Z"/><path fill="#ff6b6b" d="M4-22v27h17Z"/><path fill="#e8453c" d="M-28 9h56l-9 17h-38Z"/></g>`,
  ball: `<g ${line}><circle r="26" fill="#fff"/><path fill="#ff5f8d" d="M0-26C-9-12-9 12 0 26-34 26-34-26 0-26Z"/><path fill="#36b37e" d="M0-26C16-18 24-6 26 2 20 14 10 24 0 26 9 10 9-10 0-26Z"/><circle cy="-22" r="4" fill="#fff"/></g>`,
  octopus: `<g ${line}><path fill="#a66bff" d="M-21-4C-21-32 21-32 21-4 21 8 29 10 27 19 20 27 14 14 11 13 11 26 2 27 0 15-2 27-11 26-11 13-14 14-20 27-27 19-29 10-21 8-21-4Z"/><path fill="none" d="M-5 1q5 5 10 0"/></g><circle cx="-8" cy="-9" r="3" fill="${ink}"/><circle cx="8" cy="-9" r="3" fill="${ink}"/>`,
  sponge: `<g ${line}><path fill="#ff9d5c" d="M-26-15q0-6 6-6h40q6 0 6 6v30q0 6-6 6h-40q-6 0-6-6Z"/></g><g fill="#c95f22"><circle cx="-14" cy="-9" r="4"/><circle cx="3" cy="-12" r="3"/><circle cx="16" cy="-4" r="4.5"/><circle cx="-4" cy="4" r="5"/><circle cx="-18" cy="10" r="3"/><circle cx="13" cy="13" r="3.5"/></g>`,
  whale: `<g ${line}><path fill="none" stroke="#fff" stroke-width="5" d="M-9-15v-8m0 0q-7-7-11 0m11 0q7-7 11 0"/><path fill="#3157c9" d="M-28 5C-28-17 8-19 14 1 17 4 21 1 21-3 14-5 13-14 17-16q5 0 7 5 3-5 8-3 1 9-5 13C28 18 14 25-5 25-20 25-28 17-28 5Z"/></g><circle cx="-16" cy="4" r="3" fill="#fff"/>`,
};

// A small picture for each kind of task, with the toy or corner it's about.
const shrink = (art, x = 0, y = 0, k = 0.62) => `<g transform="translate(${x} ${y}) scale(${k})">${art}</g>`;
const round = `<g fill="none" stroke="${ink}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><path d="M23-19A30 30 0 1 1 2-30"/><path d="M-6-34l9 4-7 8"/></g>`;
const toyList = Object.values(toyArt);
export const taskArt = (kind, what) =>
  [
    () => `${shrink(toyList[what], 0, -4, 0.85)}<g fill="${ink}"><rect x="8" y="10" width="7" height="20" rx="2"/><rect x="20" y="10" width="7" height="20" rx="2"/></g>`,
    () => shrink(toyList[what], 0, 0, 0.6) + round,
    () => `<rect x="-29" y="-24" width="58" height="48" rx="8" fill="#43bdee" stroke="${ink}" stroke-width="3"/><circle cx="${what % 2 ? 18 : -18}" cy="${what > 1 ? 13 : -13}" r="8" fill="#ff5f7e" stroke="${ink}" stroke-width="3"/>`,
    () => shrink(duck()) + round,
    () => shrink(duck(), 14, -9, 0.6) + shrink(duck(), -14, 13, 0.6),
    () => shrink(toyList[what], 0, 0, 0.65) + `<path fill="none" stroke="${ink}" stroke-width="4" stroke-linejoin="round" d="M-26 18v-37l-7 8m7-8 7 8M26-19v37l-7-8m7 8 7-8"/>`,
    () => shrink(toyList[what], -9, 5, 0.5) + shrink(duck(), 10, -7, 0.48) + round,
  ][kind]();

export const picture = (art, name = "") =>
  `<svg class="${name}" xmlns="http://www.w3.org/2000/svg" viewBox="-34 -36 68 68" width="272" height="272" aria-hidden="true">${art}</svg>`;
