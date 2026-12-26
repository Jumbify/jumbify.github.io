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

// The word's strip is always the full width of the page, so it never hints at
// the word's length. Nothing under it is sent before it is due.
function strip(text, under = "", state = "") {
  return `<div class="strip ${state}"><b class="under">${under}</b><i class="cover-up"><span>${text}</span></i></div>`;
}

function wire(g, escape) {
  const asked = g.answers.length;
  const last = g.answers.at(-1);
  const left = 6 - asked;
  const word = g.hint
    ? strip(`Starts with ${escape(g.hint)}`, escape(g.hint), asked === 6 ? "peeled fresh" : "peeled")
    : strip(`First letter in ${left} ${left === 1 ? "answer" : "answers"}`);
  // Unused slots are <i>, so only real answers are spans.
  const slots = '<i aria-hidden="true"></i>'.repeat(12 - asked);
  return `<div class="wire" style="${since()}">
    <small class="strip-name">Secret word</small>
    ${word}
    <div class="page">
      <div class="latest" aria-live="polite">${last
        ? `<strong class="ink" data-reply="${last}" style="--tilt:${[-7, 5, -4, 7, -6][asked % 5]}deg">${last}</strong><small>Answer ${asked} of 12</small>`
        : "<strong>Ask the first question</strong>"}</div>
      <div class="tape">${g.answers.map((v, i) => `<span><b class="ink" data-reply="${v}" style="--tilt:${[-4, 3, -2, 5, -5, 2, 4][i % 7]}deg">${v}</b></span>`).join("")}${slots}</div>
    </div>
  </div>`;
}

// Time is a black bar crossing out the rule under the clock. More bars close
// in behind the page near the end. Both pick up at the time already gone.
function closeIn(room, g) {
  if (g.remaining == null) return;
  document.body.style.setProperty("--left", Math.round(g.remaining) + "ms");
  room.querySelector(".time")?.remove();
  room.querySelector(".round > .row").insertAdjacentHTML("beforeend",
    `<i class="time" style="--left:${Math.round(g.remaining)}ms;--allowed:${g.allowed}ms" aria-hidden="true"></i>`);
}

let filed;
const fileId = (g) => JSON.stringify([g.round, g.me, g.role, g.secret, g.handler]);

export function renderBrief(g, escape) {
  filed = fileId(g);
  const handler = g.role === "Handler";
  const mission =
    g.role === "Agent"
      ? "Steer the questions away from the word. Stay undercover."
      : "Work out the word and watch for misleading questions.";
  // Agent and Analyst cards share one look, so a glance never gives a role away.
  const secret = [handler ? "" : g.role, g.secret].filter(Boolean).join(" · ");
  const card = g.host
    ? ""
    : `<details class="dossier"><summary><span>${handler ? "Secret word" : "Private role"} · tap to peek</span><span>Tap to hide</span></summary>
      <div><strong style="--letters:${secret.length}">${escape(secret)}</strong>${handler ? "" : `<p>${mission}</p>`}</div></details>`;
  const controls = handler
    ? `<div class="replies" role="group" aria-label="Your answer">
    ${["Yes", "No", "Maybe"].map((v) => `<button data-reply="${v}" ${g.answers.length === 12 ? "disabled" : ""}>${v}</button>`).join("")}
    <button data-reply="solved">Solved!</button></div>`
    : "";
  return `${card}${controls}${wire(g, escape)}`;
}

// An answer changes the transcript and nothing else. The Handler's buttons and
// an open role stay the same elements, so a tap is never lost to a redraw.
export function updateBrief(room, g, escape) {
  const panel = room.querySelector(".round");
  if (g.phase !== "write" || !panel?.querySelector(".wire") || filed !== fileId(g)) return false;
  if (panel.dataset.turn === String(g.turn)) return true;
  panel.dataset.turn = g.turn;
  panel.querySelector("h2").textContent = g.prompt;
  panel.querySelector(".note").textContent = g.note;
  panel.querySelector(".wire").outerHTML = wire(g, escape);
  // Spent buttons stay put, or Solved would slide under the Handler's thumb.
  if (g.answers.length === 12)
    for (const b of panel.querySelectorAll('.replies button:not([data-reply="solved"])')) b.disabled = true;
  closeIn(room, g);
  return true;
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
  const end = g.round === g.rounds;
  const spy = g.highlight[0];
  const tag = end ? "h3" : "h2";
  const verdict = g.caught ? "Caught" : "Escaped";
  // One size for the whole room, so the bar says nothing about the name.
  const longest = Math.max(...g.players.map((p) => p.name.length));
  return `<div class="case ${verdict.toLowerCase()}${end ? " closed" : ""}" style="--longest:${longest}">
    <${tag} class="agent-name"><small>The Agent was</small> <span><b>${escape(g.players[spy].name)}</b></span></${tag}>
    <div class="culprit" style="${seat(spy)}"><i class="photo" aria-hidden="true">${g.caught ? '<i class="cell"></i>' : ""}</i></div>
    <strong class="stamp">${verdict}</strong>
    <p class="finding">The word was <b>${escape(g.answer)}</b>. ${g.solved ? "Solved in time." : "Never solved."}<br>${escape(g.players[g.handler].name)} was the Handler.</p>
    ${end ? '<div class="flap"><small>Case closed</small></div>' : ""}
  </div>`;
}

const reported = (g) => g.phase === "report" && g.answer;

// Returns the HTML to show in place of the standard round content.
export function enhanceAgent(g, content, escape) {
  if (reported(g)) return report(g, escape);
  if (g.phase !== "vote") return content;
  const word = `<div class="word-was" style="--letters:${g.answer.length}">
    <small class="strip-name">${g.solved ? "Solved! The word was" : "Time’s up. The word was"}</small>
    ${strip("", escape(g.answer), "off")}</div>`;
  return word + (g.locked && !g.host
    ? `<div class="envelope" style="${since("sealed")}"><p>Vote sealed.</p><p>Waiting for the remaining votes…</p></div>`
    : suspects(g, escape));
}

// The standings keep their old scores until the last bar is off.
const scores = 2500;
export function playAgent(room, g) {
  if (g.phase !== "report") closeIn(room, g);
  if (g.phase === "vote") {
    room.querySelector(".note").remove();
    room.querySelector(".word-was").prepend(room.querySelector("h2"));
  }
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
