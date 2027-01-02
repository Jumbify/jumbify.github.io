export const coupGame = {
  name: "Corporate Coup",
  rules: [
    "Employees win with five Trust resolutions or by dismissing the Mole. Infiltrators win with six Takeovers or by electing the Mole as Director once three Takeovers have passed.",
    "There is one Mole plus 1 Infiltrator at 5–6 players, 2 at 7–8 or 3 at 9–10. Infiltrators know their team. The Mole knows their ally only with 5–6 players. Check your private role before play. You can bluff about anything you learn privately.",
    "The Chair rotates in seating order. Nominate another player as Director. The last elected Director and, above five active players, the last elected Chair are ineligible. Everyone still in play votes. A tie fails. Once three Takeovers have passed, an elected Director who continues playing cannot be the Mole.",
    "The deck starts with 6 Trust and 11 Takeover cards. Without communicating, the Chair deliberately discards one of three, then the Director discards one of two. The remaining resolution passes. Discards stay secret. Below three cards, the deck reshuffles with discards after the session.",
    "After five Takeovers the Director may request a veto. If the Chair agrees, discard both cards. Otherwise the Director must choose. Vetoes and failed elections advance the tracker. At three, pass the top card without its power and clear term limits. Any resolution resets the tracker.",
    "The Chair must use a triggered power. Inspect reveals a team privately, once per target. Peek shows the next three cards in order. Special appoints another Chair for one election before normal rotation resumes. Dismiss removes someone from play. Dismissed players stay silent.",
  ],
};

const powers = { inspect: "Inspect", peek: "Peek", special: "Special", dismiss: "Dismiss" };

export function renderCoup(room, g, send, escape) {
  const name = i => escape(g.players[i].name);
  const code = new URLSearchParams(location.search).get("room");
  // Presence and ballot updates never replace an active hand or role panel.
  function updatePresence() {
    const offline = g.players.flatMap((p, i) => !p.online && !g.fired.includes(i) ? [p.name] : []);
    const notice = room.querySelector(".cc-offline");
    notice.textContent = offline.length && !g.winner
      ? "Offline · " + offline.join(", ") + ". Join room " + code + " with the same nickname to take over." : "";
    for (const b of room.querySelectorAll("[data-release]"))
      b.disabled = !g.players[b.dataset.release].online;
    if (g.pending) {
      room.querySelector(".cc-pending").textContent =
        (g.canAct || g.host || g.fired.includes(g.me) ? "" : "Vote locked. ") +
        "Waiting for " + g.pending.map(i => g.players[i].name).join(", ");
      if (!g.canAct) room.querySelector(".cc-actions")?.remove();
    }
  }
  if (room.querySelector(`[data-coup-turn="${g.turn}"]`)) {
    updatePresence();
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
  const cleared = [...new Set(g.minutes.filter(m => m.cleared).map(m => m.director))];
  const log = g.minutes.map((m, i) => `<div><b>${g.minutes.length - i}. ${m.outcome}</b> · ${name(m.chair)} + ${name(m.director)}
    ${m.cleared ? " · Director ruled out as Mole" : ""}
    ${m.veto ? " · Veto " + m.veto : ""}
    ${m.fired != null ? " · Dismissed " + name(m.fired) : ""}
    ${m.inspected != null ? " · Inspected " + name(m.inspected) : ""}
    ${m.special != null ? " · Special Chair " + name(m.special) : ""}
    <small>${Object.keys(m.votes).map(j => name(j) + (m.votes[j] ? " ✓" : " ✕")).join(" · ")}</small></div>`);
  const reveal = end ? '<div class="cc-options">' + g.roles.map((r, i) =>
    `<div>${name(i)} · <b>${r}</b></div>`).join("") + "</div>" : "";
  const manage = g.host || g.owner;
  const privateView = g.hand || g.preview || g.finding;
  const detail = end ? g.reason : g.preview ? "Top first · " + g.preview.join(" → ")
    : g.finding ? name(g.minutes[0].inspected) + " · " + g.finding
    : g.pending ? ""
    : g.phase === "shortlist" || g.phase === "enact" ? "No communication between officers. Discards stay secret."
    : g.phase === "nominate" ? "Seat order · " + g.players.flatMap((p, i) => g.fired.includes(i) ? [] : [name(i) + (i !== g.chair && !g.eligible.includes(i) ? " (term limit)" : "")]).join(" → ")
    : g.phase === "dismiss" ? "Dismiss the Mole to win for Employees. Anyone else leaves play silently."
    : g.phase === "inspect" ? "Learn one player’s team privately. Each player can be inspected once."
    : g.phase === "special" ? "Choose the next Chair for one election. Normal rotation resumes afterward."
    : g.phase === "veto" ? "Accept to discard both and advance the tracker. Refuse to require a decision."
    : "";
  const rivals = Math.floor((g.players.length - 3) / 2);
  const seats = g.players.flatMap((p, i) => i === g.me || g.fired.includes(i) ? [] :
    [`<button class="quiet" data-release="${i}">${name(i)}</button>`]).join("");
  room.innerHTML = `<div class="panel round cc-board" data-coup-turn="${g.turn}">
    <div class="row"><small>Corporate Coup · Election ${g.minutes.length + (g.director == null || g.pending ? 1 : 0)}</small>
    ${end && manage ? '<button id="again">Play again</button>' : ""}</div>
    <div class="cc-track">${track("Trust", g.trust, 5)}${track("Takeover", g.takeover, 6)}</div>
    <small>Election tracker · ${g.strikes}/3 &nbsp; Deck · ${g.deckSize} &nbsp; Discards · ${g.discardSize}</small>
    ${end ? "" : `<small>${g.powers.map((p, i) => p ? (i + 1) + " " + powers[p] : "").filter(Boolean).join(" · ")} · 5 Veto</small>`}
    <small>Starting teams · ${g.players.length - rivals - 1} Employees · ${rivals} Infiltrator${rivals === 1 ? "" : "s"} · 1 Mole</small>
    ${cleared.length ? "<small>Ruled out as Mole · " + cleared.map(name).join(", ") + "</small>" : ""}
    ${role}<h2>${title}</h2>
    ${end ? "" : "<b>Chair " + name(g.chair) + (g.director == null ? "" : " · Director " + name(g.director)) + "</b>"}
    ${!end && g.takeover >= 3 ? "<p>Electing the Mole as Director now wins the game for Infiltrators.</p>" : ""}
    ${out && !end ? "<p>You’ve been dismissed. Watch silently.</p>" : ""}
    ${detail && !g.preview && !g.finding ? "<p>" + detail + "</p>" : ""}
    <div class="cc-actions">${privateView ? `<details class="cc-private"><summary>Reveal ${g.hand ? "my hand" : "private result"}</summary>
      ${g.hand ? "" : "<p>" + detail + "</p>"}${controls}</details>` : controls}</div>${reveal}
    ${g.pending ? '<p class="cc-pending" aria-live="polite"></p>' : ""}
    <p class="cc-offline" role="status"></p>
    ${log.length ? `<section class="cc-log" aria-label="Latest election">${log[0]}</section>
      <button class="quiet" data-history>Meeting history (${log.length})</button>
      <dialog aria-label="Meeting history" class="cc-history"><form method="dialog"><button>Close history</button></form>${log.join("")}</dialog>` : ""}
    ${manage && !end ? `<details class="cc-seats"><summary>Arrange a substitute</summary>
      <p>Choose an idle player to disconnect them. Have the substitute join room ${escape(code)} with the same nickname. Their role, vote and hand stay with the seat.</p>
      <div class="cc-options">${seats}</div></details>` : ""}
    <small id="cc-expiry" role="status"></small>
    ${manage && !end ? '<button class="quiet" id="reset">Back to lobby</button>' : ""}
  </div>`;
  updatePresence();
  const history = room.querySelector("[data-history]");
  if (history) history.onclick = () => room.querySelector(".cc-history").showModal();
  for (const button of room.querySelectorAll("[data-release]"))
    button.onclick = () => {
      if (confirm("Disconnect " + button.textContent + " and open this seat for a substitute?"))
        send({ type: "releaseSeat", seat: Number(button.dataset.release), turn: g.turn });
    };
  for (const button of room.querySelectorAll("[data-order]"))
    button.onclick = () => {
      const value = JSON.parse(button.dataset.order);
      if (g.hand && value !== "veto" && !confirm(button.textContent + "? This cannot be undone.")) return;
      if (g.phase !== "dismiss" || confirm("Dismiss " + button.textContent + " for this match?"))
        send({ type: "submit", value, turn: g.turn });
    };
  if (manage) room.querySelector("#reset,#again").onclick = () => {
    if (end || confirm("End this match and return to the lobby?")) send({ type: "reset", started: g.started });
  };
}
