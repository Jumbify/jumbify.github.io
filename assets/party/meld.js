// Mind Meld screens. Everything here comes from the view the server already
// sent, so nothing about an answer can appear before the round is over.
import { age, gains, since, tally } from "./motion.js";

// The two heads from the cover, facing each other.
const body = {
  mint: ["436 178 200 270", "M445 317q-2-130 87-130 94 0 94 123t-93 121l-22-28-32 17-19-37-36 0Z", "M468 278q14-65 64-66", "M515 292q18-27 36 0m-7 23q16 19 30-4", "M501 320h16"],
  pink: ["588 178 200 270", "M779 317q2-130-87-130-94 0-94 123t93 121l22-28 32 17 19-37 36 0Z", "M753 278q-14-65-64-66", "M670 292q18-27 36 0m-30 23q-16 19-30-4", "M707 320h16"],
};
const head = (kind) => {
  const [box, skull, shine, face, cheek] = body[kind];
  return `<svg class="head ${kind}" viewBox="${box}" aria-hidden="true"><path d="${skull}"/><path d="${shine}"/><path d="${face}"/><path d="${cheek}"/></svg>`;
};
const minds = `<div class="minds" aria-hidden="true">${head("mint")}${head("pink")}</div>`;
// Lets blobs that touch run together like drops of water.
const goo = `<svg class="goo-filter" width="0" height="0" aria-hidden="true"><filter id="goo" x="-10%" y="-20%" width="120%" height="140%"><feGaussianBlur stdDeviation="9"/><feColorMatrix values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -9"/></filter></svg>`;

function yours(g, groups, escape) {
  const at = groups.findIndex(({ seats }) => seats.includes(g.me));
  const gain = at < 0 ? 0 : groups[at].gain;
  let text = "No answer from you this round.";
  if (at >= 0) {
    const others = groups[at].seats.filter((i) => i !== g.me).map((i) => g.players[i].name);
    const last = others.at(-1);
    text = !others.length
      ? `Nobody else said “${escape(g.rows[at][0])}”.`
      : "You melded with " +
        (others.length > 3
          ? others.length + " others!"
          : escape(others.length > 1 ? others.slice(0, -1).join(", ") + " & " + last : last) + "!");
  }
  return `<p class="meld-you${gain ? " hit" : ""}"><b>+${gain}</b><span>${text}</span></p>`;
}

function results(g, content, escape) {
  const groups = g.rows.map(([, , group]) => group);
  if (!groups.length) return g.host ? content : yours(g, groups, escape);
  // Unfamiliar rows keep the standard layout instead of guessing at names.
  if (groups.some((group) => !group)) return content;
  const full = groups.length === 1 && groups[0].gain === groups[0].seats.length * (g.round === 6 ? 2 : 1);
  // Whole sentences need a tighter layout to fit a full room on one screen.
  const wordy = g.rows.reduce((total, [answer]) => total + answer.length, 0) > 240;
  const cards = groups.map(({ seats, gain }, i) => {
    // One blob for each person who said it. Smallest groups land first and the
    // biggest meld lands last.
    const delay = Math.round(((groups.length - 1 - i) / groups.length) * 700);
    const n = seats.length;
    const size = Math.max(30, 170 / (n + 0.7));
    const blobs = seats.map((_, at) =>
      `<i class="${at < n / 2 ? "" : "pink"}" style="--from:${n > 1 ? (at / (n - 1)) * 2 - 1 : 0};width:${size}%;left:${n > 1 ? (at * (100 - size)) / (n - 1) : 0}%"></i>`);
    return `<div class="${g.highlight?.includes(i) ? "top " : ""}${n < 2 ? "solo" : ""}" style="--delay:${delay}ms;--n:${n}">
      <div class="blobs" aria-hidden="true">${blobs.join("")}</div>
      <p class="meld-answer"><b>${escape(g.rows[i][0])}</b>${gain ? ` <em>+${gain}</em>` : ""}</p>
      <ul role="list">${seats
        .map((seat) => `<li>${escape(g.players[seat].name)}${seat === g.me ? " (you)" : ""}</li>`)
        .join("")}</ul>
    </div>`;
  });
  return `${g.host ? "" : yours(g, groups, escape)}${goo}<div class="meld-results${full ? " full" : ""}${wordy ? " wordy" : ""}">${cards.join("")}</div>`;
}

// Returns the HTML to show in place of the standard round content.
export function enhanceMeld(g, content, escape) {
  if (g.mode !== "meld") return content;
  if (g.phase === "report") return g.rows ? results(g, content, escape) : content;
  if (g.phase !== "write") return content;
  if (g.host) return minds + content;
  if (g.locked) return `<div class="meld-sent" style="${since("sent")}">${minds}</div>`;
  return (
    content.replace("<input ", '<input enterkeyhint="done" aria-describedby="meldHint" ') +
    '<p id="meldHint">Out of time? Whatever you’ve typed still counts.</p>'
  );
}

// The standings keep their old scores until the last answers have fused.
const scores = 1900;
let shown;
export function playMeld(room, g) {
  if (g.phase !== "report") return;
  // The backdrop sits outside the screen and isn't redrawn with it, so it gets
  // the screen's age once.
  if (shown !== g.turn) document.body.style.setProperty("--age", -Math.round(age()) + "ms");
  shown = g.turn;
  const winner = room.querySelector(".winner");
  if (winner) {
    winner.innerHTML = `${head("mint")}<span>${winner.innerHTML}</span>${head("pink")}`;
    const [side, name] = winner.children;
    // From the middle of the heading to the middle of a head, in em.
    const reach = (name.offsetWidth + side.clientWidth) / 2 / parseFloat(getComputedStyle(winner).fontSize);
    winner.style.setProperty("--reach", reach.toFixed(2));
  }
  const list = room.querySelector(".standings");
  if (list) tally(list, g.players, gains(g.players), age() - scores);
}
