// The cast comes from the game's own sheet through .cc-lesson in coup.css.
const slide = (title, text, cast, label, scene) => ({ title, text, art: `<div class="cc-lesson">
  ${cast.map(pose => `<div class="cc-art ${pose}"></div>`).join("")}
  <svg viewBox="0 0 480 240" role="img" aria-label="${label}">
    <g font-family="system-ui" font-weight="900" text-anchor="middle">${scene}</g></svg></div>` });
// Everything ends in view, so a still picture makes sense too.
const pop = (at, content) => `<g opacity="1"><animate attributeName="opacity" values="0;0;1;1" keyTimes="0;${at};${at + .04};1" dur="6s" repeatCount="indefinite"/>${content}</g>`;
const plate = (x, name, goal, color) => `<rect x="${x - 108}" y="164" width="216" height="64" rx="4" fill="${color}" stroke="#101938" stroke-width="4"/>
  <text x="${x}" y="190" font-size="23" fill="#101938">${name}</text><text x="${x}" y="215" font-size="18" fill="#101938">${goal}</text>`;
const stamp = (x, y, text, size = 40) => `<text x="${x}" y="${y}" font-size="${size}" fill="#fff7db" stroke="#101938" stroke-width="9" paint-order="stroke" transform="rotate(-4 ${x} ${y})">${text}</text>`;
const icon = { Trust: "M0-22 18-15v13C18 9 11 17 0 21-11 17-18 9-18-2v-13z", Takeover: "M5-23-17 3H-2L-7 22 17-6H2z" };
const card = (x, policy, extra = "") => `<g transform="translate(${x} 175)"><g>${extra}
  <rect x="-48" y="-52" width="96" height="108" rx="6" fill="${policy === "Trust" ? "#72e2db" : "#ff826d"}" stroke="#fff3d4" stroke-width="4"/>
  <path d="${icon[policy]}" transform="translate(0 -14)" fill="#101938"/><text y="40" font-size="18" fill="#101938">${policy}</text></g></g>`;
const discard = at => `<animateTransform attributeName="transform" type="translate" values="0 0;0 0;0 -260;0 -260" keyTimes="0;${at};${at + .07};1" dur="6s" repeatCount="indefinite"/>`;
export default [
  slide("Read your private role", "Employees need 5 Trust or the Mole dismissed. Infiltrators need 6 Takeovers.", ["chief", "rival"],
    "Employees want five Trust. Infiltrators want six Takeovers.",
    pop(.06, plate(121, "Employees", "5 Trust", "#72e2db")) + pop(.25, plate(359, "Infiltrators", "6 Takeovers", "#ff826d"))),
  slide("Elect a Director", "After 3 Takeovers, electing the Mole as Director wins it for Infiltrators.", ["chief", "sleuth"],
    "The Chair nominates a Director and the board approves, four to one.",
    pop(.06, plate(121, "Chair", "Nominates", "#ffcb45")) + pop(.2, plate(359, "Director", "Needs a majority", "#fff5d9")) +
    pop(.5, stamp(240, 42, "Approved 4–1", 34))),
  slide("Discard in secret", "Chair discards 1 of 3. Director discards 1 of 2. The last card passes.", ["sleuth"],
    "Three cards. The Chair discards one, the Director discards one and Takeover passes.",
    card(110, "Trust", discard(.25)) + card(240, "Takeover") + card(370, "Takeover", discard(.5)) + pop(.68, stamp(390, 195, "It passes!", 30))),
];
