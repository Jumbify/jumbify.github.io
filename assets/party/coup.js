export const coupGame = {
  name: "Corporate Coup",
  rules: [
    "Employees need 4 Trust. The Mole and fellow Infiltrators need 4 Takeovers, or 2 Takeovers with the Mole as Director. They know their teammates. Keep your role private.",
    "The Chair nominates another player as Director. A majority of online players must approve. Votes become public. Two consecutive failed elections or missed nominations give a Takeover. The Chair rotates after each meeting.",
    "The Chair and Director secretly choose Invest or Divert. Two Investments earn Trust. Even one Diversion normally gives a Takeover. A missed signature counts as Invest.",
    "Before the result, a majority can spend one of two audits to publish both orders and turn a split into Trust. Two Diversions still give a Takeover. Ties and missed votes never help a proposal pass.",
  ],
};

export function renderCoup(room, g, send, escape) {
  // Leave controls and the role disclosure in place as other votes arrive.
  const progress = room.querySelector(`[data-coup-turn="${g.turn}"]`);
  if (progress && g.phase !== "nominate" && !g.locked) {
    progress.textContent = g.ready + "/" + g.total + " ready";
    return;
  }
  const name = i => escape(g.players[i].name);
  const end = !!g.winner;
  const pair = g.director == null ? "" : " · Director " + name(g.director);
  const title = {
    nominate: g.canAct ? "Nominate a Director" : name(g.chair) + " is nominating",
    ballot: "Approve this team?",
    sign: g.canAct ? "Sign your secret order" : "Orders are being signed",
    audit: "Audit both orders?",
    report: g.winner + " win!",
  }[g.phase];
  const prompts = {
    nominate: g.strikes ? "Another failed election gives a Takeover." : "Discuss who you trust with the budget.",
    ballot: "A majority must approve. Votes become public.",
    sign: "One Divert gives a Takeover unless an audit catches a split.",
    audit: "A majority spends one audit. Reveal both orders and turn a split into Trust.",
    report: g.coupWin ? "The Mole directed two Takeovers." : "Four " + (g.trust === 4 ? "Trust" : "Takeover") + " points secured.",
  };
  const choices = g.phase === "nominate"
    ? g.players.flatMap((p, i) => i !== g.me && p.online ? [[i, name(i)]] : [])
    : [[true, { ballot: "Approve", sign: "Invest", audit: "Audit" }[g.phase]],
       [false, { ballot: "Reject", sign: "Divert", audit: "Pass" }[g.phase]]];
  const controls = g.canAct ? '<div class="cc-options">' + choices.map(([value, label]) =>
    `<button data-order="${value}">${label}</button>`).join("") + "</div>" : "";
  const role = g.role ? `<details class="cc-role"><summary>Private role</summary>
    <strong>${g.role}</strong> · ${g.role === "Employee" ? "Build Trust" : "Secure Takeovers"}
    ${g.allies.length ? "<br>Allies · " + g.allies.map(name).join(", ") : ""}</details>` : "";
  const track = (label, score) => `<div>${label} · ${score}/4<span>${[1,2,3,4].map(n =>
    `<i class="${score >= n ? "filled" : ""}"></i>`).join("")}</span></div>`;
  const ballots = votes => votes ? "<small>" + g.players.map((_, i) =>
    name(i) + (i in votes ? votes[i] ? " ✓" : " ✕" : " –")).join(" · ") + "</small>" : "";
  const order = invest => invest ? "Invest" : "Divert";
  const log = g.minutes.map((m, i) => `<div><b>${g.minutes.length - i}. ${m.outcome}</b> · ${name(m.chair)}
    ${m.director == null ? "" : " + " + name(m.director)}
    ${m.orders ? "<br>Audited · " + m.orders.map(order).join(" + ") : ""}
    ${ballots(m.votes)}</div>`).join("");
  const reveal = end ? '<div class="cc-options">' + g.roles.map((r, i) =>
    `<div>${name(i)} · <b>${r}</b></div>`).join("") + "</div>" : "";
  const manage = g.host || g.owner;
  room.innerHTML = `<div class="panel round cc-board">
    <div class="row"><small>Corporate Coup · Meeting ${g.minutes.length + (end ? 0 : 1)}</small>
    ${end ? manage ? '<button id="again">Play again</button>' : "" : '<span id="clock"></span>'}</div>
    <div class="cc-track">${track("Trust", g.trust)}${track("Takeover", g.takeover)}</div>
    <small>Audits left · ${g.audits} &nbsp; Failed elections · ${g.strikes}/2</small>
    ${role}<h2>${title}</h2>
    ${end ? "" : "<b>Chair " + name(g.chair) + pair + "</b>"}
    <p>${prompts[g.phase]}</p>${controls}${reveal}
    ${end ? "" : `<p data-coup-turn="${g.turn}">${g.locked ? "Locked in · " : ""}${g.ready}/${g.total} ready</p>${ballots(g.votes)}`}
    ${log ? '<section class="cc-log" aria-label="Meeting minutes">' + log + "</section>" : ""}
    ${manage && !end ? '<button class="quiet" id="reset">Back to lobby</button>' : ""}
  </div>`;
  for (const button of room.querySelectorAll("[data-order]"))
    button.onclick = () => send({ type: "submit", value: JSON.parse(button.dataset.order) });
  if (manage) room.querySelector("#reset,#again").onclick = () => {
    if (end || confirm("End this match and return to the lobby?")) send({ type: "reset" });
  };
}
