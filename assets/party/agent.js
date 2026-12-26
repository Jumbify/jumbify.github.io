import { age, gains, seat, since, tally } from "./motion.js";

export const agentGame = {
  name: "Double Agent",
  rules: [
    "Check your private role. The Handler and the hidden Agent know the word. Analysts try to guess it. The Agent asks misleading questions while trying to blend in.",
    "Ask questions out loud. The Handler taps Yes, No or Maybe on their phone. The sixth answer exposes the first letter. After 12 answers the clock shortens for final guesses. The Handler taps Solved when someone says the word.",
    "Everyone votes for the Agent. You can’t pick yourself or the Handler. The Agent is caught only with the most votes outright.",
    "Solving earns everyone except the Agent two points. Otherwise the Agent earns two. Each correct accusation earns one point. The Agent gets one bonus point for escaping. Highest total after three rounds wins.",
  ],
};

export function renderBrief(g, escape, open) {
  const handler = g.role === "Handler";
  const asked = g.answers.length;
  const last = g.answers.at(-1);
  const mission =
    g.role === "Agent"
      ? "Steer the questions away from the word. Stay undercover."
      : "Work out the word and watch for misleading questions.";
  // A redraw keeps the card open, so its bar must not slide off again.
  // Agent and Analyst cards share one look, so a glance never gives a role away.
  const card = g.host
    ? ""
    : handler
      ? `<div class="dossier known">Handler · <b>${escape(g.secret)}</b></div>`
      : `<details class="dossier" ${open ? "open data-kept" : ""}><summary>Private role · tap to peek</summary>
      <strong>${g.role}${g.secret ? " · " + escape(g.secret) : ""}</strong><p>${mission}</p></details>`;
  const controls = handler
    ? `<div class="replies" role="group" aria-label="Your answer">
    ${asked === 12 ? "" : ["Yes", "No", "Maybe"].map((v) => `<button data-reply="${v}">${v}</button>`).join("")}
    <button data-reply="solved">Solved!</button></div>`
    : "";
  const left = 6 - asked;
  const clue = g.hint
    ? `<div class="clue found${asked === 6 ? " fresh" : ""}">Starts with <b>${escape(g.hint)}</b><i class="bar" aria-hidden="true"></i></div>`
    : `<div class="clue"><i class="bar" aria-hidden="true"></i> First letter in ${left} ${left === 1 ? "answer" : "answers"}</div>`;
  // Unused slots are <i>, so only real answers are spans.
  const slots = '<i aria-hidden="true"></i>'.repeat(12 - asked);
  return `${card}${controls}<div class="wire">
    <div class="signal-line">
      <strong ${last ? `data-last="${last}"` : ""} aria-live="polite">${last ? "Latest · " + last : "Ask the first question"}</strong>
      ${clue}
    </div>
    <div class="tape">${g.answers.map((v) => `<span data-reply="${v}">${v}</span>`).join("")}${slots}</div>
    <div class="count">${asked} / 12 answers</div>
  </div>`;
}

const photo = '<i class="photo" aria-hidden="true"></i>';

// The suspects, as photos clipped to the file. The Handler is already public.
function suspects(g, escape) {
  const [me, handler] = g.disabled;
  return `<div class="picks">${g.players
    .map(({ name }, i) => {
      const cleared = i === handler ? "Handler" : i === me ? "You" : "";
      const card = `${photo}<span>${escape(name)}${cleared ? `<small>${cleared}</small>` : ""}</span>`;
      return g.host
        ? `<div class="${cleared ? "cleared" : ""}" style="${seat(i)}">${card}</div>`
        : `<button data-index="${i}" style="${seat(i)}" ${cleared ? "disabled" : ""}>${card}</button>`;
    })
    .join("")}</div>`;
}

function report(g, escape) {
  const [, verdict, word, solved] = g.note.match(/^(\w+) · (.*) (solved|unsolved)$/);
  const end = g.round === g.rounds;
  const spy = g.highlight[0];
  const tag = end ? "h3" : "h2";
  // One size for the whole room, so the bar says nothing about the name.
  const longest = Math.max(...g.players.map((p) => p.name.length));
  return `<div class="case${end ? " closed" : ""}" style="--longest:${longest}">
    <${tag} class="agent-name"><small>The Agent was</small> <span><b>${escape(g.players[spy].name)}</b></span></${tag}>
    <div class="finding"><p>The word was <b>${escape(word)}</b>. ${solved === "solved" ? "Solved in time." : "Never solved."}</p>
      <strong class="stamp ${verdict.toLowerCase()}">${verdict}</strong></div>
    <ul class="roles" role="list">${g.rows
      .map(([name, role], i) => `<li class="${i === spy ? "spy" : ""}" style="--row:${i}"><b>${escape(name)}</b><span>${escape(role.split(" · ")[0])}</span></li>`)
      .join("")}</ul>
    ${end ? '<div class="flap"><small>Case closed</small></div>' : ""}
  </div>`;
}

const reported = (g) => g.phase === "report" && g.rows;

// Returns the HTML to show in place of the standard round content.
export function enhanceAgent(g, content, escape) {
  if (reported(g)) return report(g, escape);
  if (g.phase !== "vote") return content;
  return g.locked && !g.host
    ? `<div class="envelope" style="${since("sealed")}"><p>Vote sealed.</p><p>Waiting for the remaining votes…</p></div>`
    : suspects(g, escape);
}

// The standings keep their old scores until the last bar is off.
const scores = 2500;
export function playAgent(room, g) {
  if (!reported(g)) return;
  const file = room.querySelector(".case");
  const heading = room.querySelector(".round > h2");
  room.querySelector(".note").remove();
  const flap = file.querySelector(".flap");
  if (flap) {
    room.querySelector(".result > h3").remove();
    flap.append(heading);
    // Sized to the longest word, so a name never breaks.
    flap.style.setProperty("--word", Math.max(...heading.textContent.split(" ").map((w) => w.length)));
  } else heading.remove();
  tally(room.querySelector(".standings"), g.players, gains(g.players), age() - scores);
}
