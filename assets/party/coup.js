export const coupGame = {
  name: "Corporate Coup",
  rules: [
    "Employees win with five Trust resolutions or by dismissing the Mole. Infiltrators win with six Takeovers or by electing the Mole as Director once three Takeovers have passed.",
    "Infiltrators know their team. The Mole knows their ally only with 5–6 players. Check your private role before play. You can bluff about anything you learn privately.",
    "The Chair rotates in seating order. Nominate another player as Director. The last elected Director and, above five active players, the last elected Chair are ineligible. Everyone votes. A tie fails.",
    "The deck starts with 6 Trust and 11 Takeover cards. Without communicating, the Chair deliberately discards one of three, then the Director discards one of two. The remaining resolution passes. Discards stay secret. Below three cards, the deck reshuffles with discards after the session.",
    "After five Takeovers the Director may request a veto. If the Chair agrees, discard both cards. Otherwise the Director must choose. Vetoes and failed elections advance the tracker. At three, pass the top card without its power and clear term limits. Any resolution resets the tracker.",
    "The Chair must use a triggered power. Inspect reveals a team privately, once per target. Peek shows the next three cards in order. Special appoints another Chair for one election before normal rotation resumes. Dismiss removes someone from play. Dismissed players stay silent.",
  ],
};

const powers = { inspect: "Inspect", peek: "Peek", special: "Special", dismiss: "Dismiss" };

export function renderCoup(room, g, send, escape) {
  const name = i => escape(g.players[i].name);
  // Other phones locking votes must not replace a button under a finger.
  const pending = room.querySelector(`[data-ballot="${g.turn}"]`);
  if (pending && g.canAct && g.phase === "ballot" && g.players.every(p => p.online) && !room.querySelector(".cc-offline")) {
    pending.textContent = "Waiting for " + g.pending.map(i => g.players[i].name).join(", ");
    return;
  }
  const end = !!g.winner;
  const out = g.fired.includes(g.me);
  const acting = g.phase === "enact" ? g.director : g.chair;
  const action = {
    nominate: "Nominate a Director", ballot: "Approve this team?",
    shortlist: "Discard one resolution", enact: "Discard one to pass the other",
    veto: "Accept the Director’s veto?", inspect: "Inspect one team membership",
    special: "Choose a special Chair", dismiss: "Dismiss a player",
    peek: "Review the next three cards", finding: "Review team membership",
  }[g.phase];
  const title = end ? g.winner + " win!" : g.canAct || g.phase === "ballot"
    ? action : name(acting) + " · " + action;
  const choices = [];
  if (g.targets) for (const i of g.targets) choices.push([i, name(i)]);
  if (g.hand) {
    g.hand.forEach((policy, i) => choices.push([i, "Discard " + policy]));
    if (g.canVeto) choices.push(["veto", "Request veto"]);
  }
  if (g.canAct && g.phase === "ballot") choices.push([true, "Approve"], [false, "Reject"]);
  if (g.canAct && g.phase === "veto") choices.push([true, "Accept veto"], [false, "Refuse veto"]);
  if (g.preview || g.finding) choices.push(["done", "Continue"]);
  const controls = choices.length ? '<div class="cc-options">' + choices.map(([value, label]) =>
    `<button data-order='${JSON.stringify(value)}'>${label}</button>`).join("") + "</div>" : "";
  const role = g.role ? `<details class="cc-role"><summary>Private role</summary>
    <strong>${g.role}</strong> · ${g.role === "Employee" ? "Build Trust" : "Secure Takeovers"}
    ${g.allies?.map(a => "<br>" + name(a.seat) + " · " + a.role).join("") || ""}</details>` : "";
  const track = (label, score, count) => `<div>${label} · ${score}/${count}<span>${Array.from({ length: count }, (_, i) =>
    `<i class="${score > i ? "filled" : ""}"></i>`).join("")}</span></div>`;
  const log = g.minutes.map((m, i) => `<div><b>${g.minutes.length - i}. ${m.outcome}</b> · ${name(m.chair)} + ${name(m.director)}
    ${m.fired != null ? " · Dismissed " + name(m.fired) : ""}
    ${m.inspected != null ? " · Inspected " + name(m.inspected) : ""}
    ${m.special != null ? " · Special Chair " + name(m.special) : ""}
    <small>${Object.keys(m.votes).map(j => name(j) + (m.votes[j] ? " ✓" : " ✕")).join(" · ")}</small></div>`).join("");
  const reveal = end ? '<div class="cc-options">' + g.roles.map((r, i) =>
    `<div>${name(i)} · <b>${r}</b></div>`).join("") + "</div>" : "";
  const manage = g.host || g.owner;
  const detail = end ? g.reason : g.preview ? "Top first · " + g.preview.join(" → ")
    : g.finding ? name(g.minutes[0].inspected) + " · " + g.finding
    : g.pending ? (g.canAct ? "" : g.host || out ? "" : "Vote locked. ") + "Waiting for " + g.pending.map(name).join(", ")
    : g.phase === "shortlist" || g.phase === "enact" ? "No communication between officers. Discards stay secret."
    : g.phase === "nominate" ? "Seat order · " + g.players.flatMap((p, i) => g.fired.includes(i) ? [] : [name(i)]).join(" → ")
    : "";
  const offline = g.players.flatMap((p, i) => !p.online && !g.fired.includes(i) ? [name(i)] : []);
  room.innerHTML = `<div class="panel round cc-board">
    <div class="row"><small>Corporate Coup · Election ${g.minutes.length + (g.director == null || g.pending ? 1 : 0)}</small>
    ${end && manage ? '<button id="again">Play again</button>' : ""}</div>
    <div class="cc-track">${track("Trust", g.trust, 5)}${track("Takeover", g.takeover, 6)}</div>
    <small>Election tracker · ${g.strikes}/3 &nbsp; Deck · ${g.deckSize} &nbsp; Discards · ${g.discardSize}</small>
    ${end ? "" : `<small>${g.powers.map((p, i) => p ? (i + 1) + " " + powers[p] : "").filter(Boolean).join(" · ")} · 5 Veto</small>`}
    ${role}<h2>${title}</h2>
    ${end ? "" : "<b>Chair " + name(g.chair) + (g.director == null ? "" : " · Director " + name(g.director)) + "</b>"}
    ${!end && g.takeover >= 3 ? "<p>Electing the Mole as Director now wins the game for Infiltrators.</p>" : ""}
    ${out && !end ? "<p>You’ve been dismissed. Watch silently.</p>" : ""}
    ${detail ? `<p data-ballot="${g.turn}">${detail}</p>` : ""}${controls}${reveal}
    ${offline.length && !end ? '<p class="cc-offline">Offline · ' + offline.join(", ") + "</p>" : ""}
    ${log ? '<section class="cc-log" aria-label="Meeting minutes">' + log + "</section>" : ""}
    ${manage && !end ? '<button class="quiet" id="reset">Back to lobby</button>' : ""}
  </div>`;
  for (const button of room.querySelectorAll("[data-order]"))
    button.onclick = () => {
      if (g.phase !== "dismiss" || confirm("Dismiss " + button.textContent + " for this match?"))
        send({ type: "submit", value: JSON.parse(button.dataset.order), turn: g.turn });
    };
  if (manage) room.querySelector("#reset,#again").onclick = () => {
    if (end || confirm("End this match and return to the lobby?")) send({ type: "reset" });
  };
}
