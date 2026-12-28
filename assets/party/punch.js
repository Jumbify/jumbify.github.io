// Punchline's writing cards, face-off and vote reveal. Everything here comes
// from the view this screen already has, so nothing private can leak early.
import { age } from "./motion.js";

let staged;

const mic = `<svg class="punch-mic" viewBox="0 0 90 210" aria-hidden="true">
  <g stroke="#201636" stroke-width="6" stroke-linejoin="round" stroke-linecap="round">
    <path d="M45 112V186" stroke-width="13"/><path d="M45 112V186" stroke="#b9b3cf" stroke-width="4"/>
    <path d="M10 204Q12 184 45 184T80 204Z" fill="#6c5c86"/>
    <path d="M31 78H59L54 122Q53 128 45 128T36 122Z" fill="#8978ef"/>
    <circle cx="45" cy="42" r="37" fill="#d9d3f2"/>
    <path d="M22 18 68 66M34 9 78 54M12 30 57 76M68 18 22 66M56 9 12 54M78 30 33 76" stroke-width="2.5" opacity=".45"/>
    <path d="M12 58Q45 74 78 58" fill="none"/>
    <path d="M24 26Q31 17 40 16" stroke="#fff" stroke-width="7"/>
  </g></svg>`;

export function enhancePunch(g, content, escape) {
  if (g.mode !== "punch") return content;
  const scene = [g.round, g.turn, g.phase].join("|");
  if (g.phase === "revealPair" || g.phase === "report") {
    if (g.phase === "revealPair")
      document.body.style.setProperty("--land", land(g) + "ms");
    // The stage behind the panel takes its cue once. Redraws leave it alone.
    if (scene !== staged)
      document.body.style.setProperty(
        "--cue",
        Math.round((g.phase === "report" ? 1900 : land(g)) - age()) + "ms",
      );
  }
  staged = scene;

  if (g.phase === "write" && (g.host || g.locked))
    return `<div class="punch-wait">${content}${mic}</div>`;
  if (g.phase === "write" && g.fields && !g.locked) {
    let n = 0;
    return content
      .replace(/<label>/g, () =>
        `<label><small>Punchline ${++n} of ${g.fields.length}</small>`)
      .replace("<button>",
        '<p class="punch-hint">Drafts save as you type and count at the buzzer.</p><button>');
  }
  if (g.phase === "vote" && g.choices && !g.disabled)
    return `<div class="punch-stage${size(g.choices)}">${content}${mic}</div>`;
  if (g.phase === "revealPair" && g.rows?.every((row) => row[2])) return reveal(g, escape);
  return content;
}

// Short jokes can fill the TV. fit() still shrinks anything that overflows.
const size = (answers) =>
  answers.every((text) => text.length <= 45) ? " punch-short" : "";

// Votes light up one bulb at a time, then the spotlight picks a side.
const votesCast = ({ rows, unopposed }) =>
  unopposed ? 0 : rows[0][2].points + rows[1][2].points;
const land = (g) => (g.unopposed ? 900 : 1050 + 170 * votesCast(g));

function reveal(g, escape) {
  const { rows, highlight = [], unopposed, me, players } = g;
  const total = votesCast(g);
  const sweep = !unopposed && total > 1 && rows.some(([, , r]) => r.points === total);
  const cards = rows.map(([, text, { author, points }], i) => {
    const won = highlight.includes(i);
    const tag = !won ? "" : unopposed ? "Unopposed" : sweep ? "Clean sweep!" : "Winner";
    // An unopposed answer scores without a vote, so it must not claim any.
    const bulbs = Array.from({ length: total }, (_, n) =>
      `<i${n < points ? ` class="on" style="--n:${n}"` : ""}></i>`).join("");
    return `<div class="punch-card${won || !highlight.length ? " lit" : ""}${won ? " won" : ""}">
        <div class="punch-line"><b class="punch-letter">${"AB"[i]}</b><div class="punch-text">${escape(text)}</div></div>
        <div class="punch-by"><span>${escape(players[author].name)}${author === me ? " (you)" : ""}</span>${tag ? `<b class="punch-tag">${tag}</b>` : ""}</div>
        <div class="punch-votes">${unopposed ? "" : `<span class="punch-bulbs" aria-hidden="true">${bulbs}</span><span>${points} ${points === 1 ? "vote" : "votes"}</span>`}<b>+${points}</b></div>
      </div>`;
  });
  const side = highlight.length ? (highlight[0] ? 1 : -1) : 0;
  return `<div class="punch-stage punch-reveal${sweep ? " punch-sweep" : ""}${size(rows.map((row) => row[1]))}" style="--side:${side}">
    <i class="punch-beam" aria-hidden="true"></i>${side ? "" : '<i class="punch-beam punch-second" aria-hidden="true"></i>'}${cards.join("")}</div>`;
}
