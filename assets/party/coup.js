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
  const waiting = {
    nominate: "Choosing a Director", shortlist: "Reviewing resolutions",
    enact: "Deciding the outcome", veto: "Considering a veto",
    inspect: "Choosing who to inspect", special: "Appointing a special Chair",
    dismiss: "Deciding who to dismiss", peek: "Reviewing the deck", finding: "Checking team membership",
  }[g.phase];
  const title = end ? g.winner + " win!" : g.canAct || !waiting ? action : waiting;
  const latest = g.minutes[0];
  const scene = end ? (g.winner === "Employees" ? "chief" : "rival")
    : ["veto", "dismiss"].includes(g.phase) || latest?.outcome === "Rejected" ? "shock"
    : ["inspect", "finding", "peek", "shortlist"].includes(g.phase) ? "sleuth"
    : ["enact", "special", "ballot"].includes(g.phase) ? "rival" : "chief";
  const speaker = end ? "Final verdict" : g.phase === "ballot" ? "Board vote"
    : (g.canAct ? "Your turn · " : "") + (g.phase === "enact" ? "Director" : "Chair") + (g.canAct ? "" : " · " + name(acting));
  const stamp = end ? "Case closed!" : g.phase === "veto" ? "Veto requested!"
    : g.phase === "enact" && latest?.veto === "refused" ? "Veto denied!"
    : g.phase === "shortlist" ? "Elected!"
    : g.phase === "nominate" && latest?.fired != null ? "Dismissed!"
    : g.phase === "nominate" && latest?.special != null ? "Special election!"
    : g.phase === "nominate" && latest ? latest.outcome + "!"
    : ["inspect","special","dismiss","peek"].includes(g.phase) ? "Takeover!" : "";
  const prompt = {
    nominate: !latest ? "Check your private role before nominations." : "Choose from the eligible board members.",
    ballot: "A majority carries the vote. A tie rejects the team.",
    shortlist: "Pass the other two cards to the Director in silence.",
    enact: "The remaining card passes. Keep your choice private.",
    inspect: "Check one player’s team. Each player can be inspected once.",
    finding: "Only the Chair sees this finding.",
    peek: "Only the Chair sees the next three cards in order.",
    special: "Appoint the next Chair for one election only.",
    dismiss: "Dismiss the Mole to win for Employees. Anyone else leaves play silently.",
    veto: "Accept to advance the tracker. Refuse to force a decision.",
  }[g.phase];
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
    <strong>${g.role}</strong>${g.role === "Employee" ? "Build Trust or dismiss the Mole." :
      g.role === "Mole" ? "Pass Takeovers. Get elected Director after the third." : "Pass Takeovers and protect the Mole."}
    ${g.allies?.map(a => "<br>" + name(a.seat) + " · " + a.role).join("") || ""}</details>` : "";
  const track = (label, score, count) => `<div class="cc-path"><div>${label} <b>${score}/${count}</b></div>
    <span>${Array.from({ length: count }, (_, i) => {
      const power = count === 6 && powers[g.powers[i]];
      return `<i class="${score > i ? "filled" : ""}">${score > i ? "✓" : i + 1}
        <em>${power || (i + 1 === count ? "Win" : "")}</em></i>`;
    }).join("")}</span></div>`;
  const cleared = [...new Set(g.minutes.filter(m => m.cleared).map(m => m.director))];
  const log = g.minutes.map((m, i) => `<div><b>${g.minutes.length - i}. ${m.outcome}</b> · ${name(m.chair)} + ${name(m.director)}
    ${m.cleared ? " · Director ruled out as Mole" : ""}
    ${m.veto ? " · Veto " + m.veto : ""}
    ${m.fired != null ? " · Dismissed " + name(m.fired) : ""}
    ${m.inspected != null ? " · Inspected " + name(m.inspected) : ""}
    ${m.special != null ? " · Special Chair " + name(m.special) : ""}
    <small>${Object.keys(m.votes).map(j => name(j) + (m.votes[j] ? " ✓" : " ✕")).join(" · ")}</small></div>`);
  const reveal = end ? `<div class="cc-verdict">The Mole was <b>${name(g.roles.indexOf("Mole"))}</b></div>
    <div class="cc-options">${g.roles.map((r, i) =>
      `<div>${name(i)} · <b>${r}</b></div>`).join("")}</div>` : "";
  const manage = g.host || g.owner;
  const privateView = g.hand || g.preview || g.finding;
  const secret = g.preview ? "Top first · " + g.preview.join(" → ")
    : g.finding ? name(latest.inspected) + " · " + g.finding : "";
  const order = g.phase === "nominate" ? g.players.flatMap((p, i) =>
    g.fired.includes(i) ? [] : [name(i) + (i !== g.chair && !g.eligible.includes(i) ? " (term limit)" : "")]).join(" → ") : "";
  const rivals = Math.floor((g.players.length - 3) / 2);
  const seats = g.players.flatMap((p, i) => i === g.me || g.fired.includes(i) ? [] :
    [`<button class="quiet" data-release="${i}">${name(i)}</button>`]).join("");
  room.innerHTML = `<div class="panel round cc-board" data-coup-turn="${g.turn}">
    <div class="row cc-head"><span>Corporate <b>Coup</b></span>
      ${end && manage ? '<button id="again">Play again</button>' : `<span>Election ${g.minutes.length + (g.director == null || g.pending ? 1 : 0)}</span>`}</div>
    <div class="cc-layout">
      <section class="cc-scene">
        <div class="cc-art ${scene}" aria-hidden="true">${stamp ? `<span>${stamp}</span>` : ""}</div>
        <div class="cc-dialogue">
          <div class="cc-speaker">${speaker}</div>
          <h2>${title}</h2>
          ${g.director != null && !end ? `<div class="cc-team">Chair <b>${name(g.chair)}</b> · Director <b>${name(g.director)}</b></div>` : ""}
          ${role}
          <div class="cc-actions">${privateView ? `<details class="cc-private"><summary>Reveal ${g.hand ? "my hand" : "private result"}</summary>
            ${secret ? "<p>" + secret + "</p>" : ""}${controls}</details>` : controls}</div>
          ${g.pending ? '<p class="cc-pending" aria-live="polite"></p>' : ""}
          <p class="cc-prompt">${end ? g.reason : out ? "You’ve been dismissed. Watch silently." : prompt}</p>
          <p class="cc-offline" role="status"></p>
        </div>
      </section>
      <section class="cc-dossier">
        <div class="cc-track">${track("Trust", g.trust, 5)}${track("Takeover", g.takeover, 6)}</div>
        <div class="cc-stats"><b>Deadlock ${g.strikes}/3</b><span>Deck ${g.deckSize}</span><span>Discards ${g.discardSize}</span></div>
        ${!end && g.takeover >= 3 ? '<div class="cc-warning">Elect the Mole as Director and Infiltrators win.' + (g.takeover >= 5 ? " Veto available." : "") + '</div>' : ""}
        ${end ? reveal : `<div class="cc-intel">
          <div><b>Starting teams</b> · ${g.players.length - rivals - 1} Employees · ${rivals} Infiltrator${rivals === 1 ? "" : "s"} · 1 Mole</div>
          ${order ? "<div><b>Seat order</b> · " + order + "</div>" : ""}
          ${cleared.length ? "<div><b>Ruled out as Mole</b> · " + cleared.map(name).join(", ") + "</div>" : ""}
        </div>`}
        ${log.length ? `<section class="cc-log" aria-label="Latest election">${log[0]}</section>
        <button class="quiet" data-history>Meeting history (${log.length})</button>
        <dialog aria-label="Meeting history" class="cc-history"><form method="dialog"><button>Close history</button></form>${log.join("")}</dialog>` : ""}
      </section>
    </div>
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
