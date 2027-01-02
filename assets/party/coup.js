const powers = {
  inspect: ["Inspect", "The Chair privately learns one player’s team. An Infiltrators result can mean an Infiltrator or the Mole. Each player can be inspected once."],
  peek: ["Peek", "The Chair privately sees the next three cards in order."],
  special: ["Special", "The Chair picks any other player to be Chair for one election. Normal seat order then resumes."],
  dismiss: ["Dismiss", "The Chair removes one player for the rest of the match. Dismissing the Mole wins it for Employees."],
};
const win = {
  Trust: "Employees win when the fifth Trust passes.",
  Takeover: "Infiltrators win when the sixth Takeover passes.",
};

export const coupGame = {
  name: "Corporate Coup",
  help: `<section><h3>Goal</h3>
      <p><b>Employees</b> win with five Trust resolutions or by dismissing the Mole.</p>
      <p><b>Infiltrators</b> win with six Takeovers, or by electing the Mole as Director once three Takeovers have passed. The Mole is on their team.</p>
      <p>There is one Mole, plus 1 Infiltrator with 5–6 players, 2 with 7–8 or 3 with 9–10. Infiltrators know their whole team. The Mole knows their ally only with 5–6 players.</p>
      <p>Anything learned privately can be shared, hidden or lied about. Never show your screen.</p></section>
    <section><h3>Turn</h3><ol>
      <li><b>Nominate.</b> The Chair picks a Director. The last elected Director can’t serve again yet. Nor can the last elected Chair while more than five players remain.</li>
      <li><b>Vote.</b> Everyone in play can change their vote until the last ballot arrives. A majority approves. A tie rejects.</li>
      <li><b>Discard in silence.</b> The Chair draws three cards and discards one. The Director discards one of the other two. The last card passes.</li>
      <li><b>Pass the chair.</b> The next player in seat order becomes Chair.</li></ol>
      <p>The deck starts with 6 Trust and 11 Takeovers. Discards stay secret and are reshuffled when fewer than three cards remain.</p>
      <p>After three Takeovers, a Director who is elected without ending the match is not the Mole.</p></section>
    <section><h3>Powers</h3><p>Some Takeovers give the Chair a power they must use. Tap one to see how it works.</p>
      ${Object.values(powers).map(([name, text]) => `<details><summary>${name}</summary><p>${text}</p></details>`).join("")}
      <p><b>5–6 players:</b> Peek on the third Takeover, Dismiss on the fourth and fifth.<br>
      <b>7–8 players:</b> Inspect on the second, Special on the third, Dismiss on the fourth and fifth.<br>
      <b>9–10 players:</b> as 7–8, plus Inspect on the first.</p></section>
    <section><h3>Deadlock and veto</h3>
      <p><b>Deadlock.</b> Every rejected team adds one. At three, the top card passes without its power and term limits clear. Any passed resolution resets the count.</p>
      <p><b>Veto.</b> After five Takeovers, the Director can ask to discard both cards. If the Chair accepts, both cards are discarded and Deadlock goes up by one, triggering the top card at three. If not, the Director must choose.</p></section>`,
};

const svg = path => `<svg class="cc-icon" viewBox="0 0 24 24" aria-hidden="true">${path}</svg>`;
const icons = {
  Trust: svg('<path fill="currentColor" d="M12 1.5 21 5v6.5c0 5.5-3.8 9.2-9 11-5.2-1.8-9-5.5-9-11V5z"/><path class="cut" d="m7.5 12 3.2 3.2 6-6.4"/>'),
  Takeover: svg('<path fill="currentColor" d="M14.5 1 3.5 13.5H11L8.5 23l12-13.5H13z"/>'),
  yes: svg('<path class="line" d="m4 12.5 5.2 5.2L20 6.5"/>'),
  no: svg('<path class="line" d="m5.5 5.5 13 13m0-13-13 13"/>'),
};
const teamOf = role => role === "Employee" ? "Employees" : "Infiltrators";
const list = names => names.length < 2 ? names.join("") : names.slice(0, -1).join(", ") + " and " + names.at(-1);

// A modal hides the page from assistive technology. Put the public status
// inside the active dialog, and keep it separate from the controls we freeze.
function announce(text) {
  const parent = document.querySelector("dialog[open]:modal") || document.body;
  let region = parent.querySelector(":scope > .cc-live");
  if (!region) {
    region = document.createElement("span");
    region.className = "cc-live";
    if (parent === document.body) region.id = "cc-announce";
    region.setAttribute("role", "status");
    parent.append(region);
  }
  // Register the empty live region before changing its contents.
  requestAnimationFrame(() => {
    if (region.isConnected && region.textContent !== text) region.textContent = text;
  });
}

// The server has already moved on when a result arrives. Cover the new phase
// with the result until its deadline, without holding anything up.
const revealMs = 3300;
let shown, covered = [], uncover;
function release() {
  clearTimeout(uncover);
  for (const el of covered) el.inert = false;
  covered = [];
}

function reveal(room, g, escape, done) {
  const m = g.minutes[0];
  const key = g.reveal && m && [g.started, g.minutes.length, g.reveal.kind].join();
  const now = performance.now();
  // A later message can only confirm a result already on screen.
  if (key && shown?.key !== key) {
    const left = Math.min(revealMs, g.reveal.remaining);
    shown = { key, kind: g.reveal.kind, turn: g.turn, began: now + left - revealMs };
  }
  if (key) shown.turn = g.turn;
  const since = shown ? now - shown.began : Infinity;
  if (!shown || !m || (!key && shown.turn !== g.turn) || since > revealMs - 60) return false;
  if (room.querySelector(".cc-reveal")) return true;

  const { kind } = shown;
  const name = i => escape(g.players[i].name);
  const policy = m.outcome.match(/Trust|Takeover/)?.[0];
  const deadlock = m.outcome.startsWith("Deadlock");
  const team = `Chair <b>${name(m.chair)}</b> · Director <b>${name(m.director)}</b>`;
  const art = pose => `<div class="cc-art ${pose}" aria-hidden="true"></div>`;
  const resolution = policy && `<div class="cc-policy ${policy}">${icons[policy]}<b>${policy}</b>
    <span>${policy === "Trust" ? g.trust + "/5" : g.takeover + "/6"}</span></div>`;
  let content;
  if (kind === "election") {
    const seats = Object.keys(m.votes).map(Number);
    const step = Math.min(160, 1050 / seats.length);
    const passed = !deadlock && m.outcome !== "Rejected";
    const side = (vote, label, pose) => {
      const names = seats.flatMap((i, at) => m.votes[i] === vote
        ? [`<li data-at="${250 + at * step}" style="--at:${Math.round(250 + at * step)}ms">${name(i)}</li>`] : []);
      return `<section class="${vote ? "yes" : "no"} ${vote === passed ? "" : "lost"}">${art(pose)}
        <div class="cc-count"><b>${names.length}</b><span>${vote ? icons.yes : icons.no}${label}</span></div>
        <ul>${names.join("")}</ul></section>`;
    };
    content = `<div class="cc-kicker">Election ${g.minutes.length} · ${team}</div>
      <div class="cc-versus">${side(true, "Approve", "chief")}${side(false, "Reject", "shock")}</div>
      <div class="cc-result"><div class="cc-stamp">${passed ? "Approved!" : "Rejected!"}</div>
        <p>${deadlock ? "Deadlock 3/3. The top card passes." : !passed ? "Deadlock " + g.strikes + "/3"
          : m.cleared ? name(m.director) + " is not the Mole."
          : g.winner ? "With three Takeovers passed, the Director is revealed…" : "The team takes office."}</p>
        ${deadlock ? resolution : ""}</div>`;
  } else {
    const fired = kind === "dismissal";
    const pose = fired || (kind === "veto" && m.veto === "accepted" && !deadlock) ? "shock"
      : policy === "Trust" ? "chief" : "rival";
    const stamp = fired ? "Dismissed!" : kind === "veto" ? "Veto " + m.veto + "!" : "Resolution passed!";
    const power = { inspect: 1, peek: 1, special: 1, dismiss: 1 }[g.phase] && !deadlock;
    content = `${art(pose)}<div class="cc-result">
      <div class="cc-kicker">${team}</div>
      <div class="cc-stamp">${stamp}</div>
      ${fired ? `<div class="cc-name">${name(m.fired)}</div>
        <p>${m.fired === g.me ? "You’re out of play. Watch in silence." : "Out of play for the rest of the match."}</p>`
      : kind === "veto" && m.veto === "refused" ? "<p>The Director must pass one of the two cards.</p>"
      : kind === "veto" && !deadlock ? `<p>Both cards are discarded. Deadlock ${g.strikes}/3</p>`
      : (deadlock ? "<p>Both cards are discarded. Deadlock 3/3, so the top card passes.</p>" : "") + resolution +
        (power ? `<p>${name(g.chair)} must use <b>${powers[g.phase][0]}</b>.</p>` : "")}</div>`;
  }
  const el = document.createElement("div");
  el.className = "cc-reveal " + kind;
  el.popover = "manual";
  el.style.cssText = `--since:${-Math.round(since)}ms;--leave:${revealMs - 200 - Math.round(since)}ms`;
  el.innerHTML = content;
  room.append(el);
  // The top layer also covers an open history or help dialog.
  el.showPopover?.();
  release();
  covered = [...document.querySelectorAll("#room > .panel, body > header, dialog[open] > :not(.cc-live)")];
  for (const item of covered) item.inert = true;
  uncover = setTimeout(() => {
    release();
    if (!el.isConnected) return;
    el.remove();
    done();
  }, revealMs - since);

  if (kind === "election" && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const totals = [...el.querySelectorAll("section")].map(s =>
      [s.querySelector(".cc-count b"), [...s.querySelectorAll("li")].map(li => Number(li.dataset.at))]);
    const count = () => {
      if (!el.isConnected) return;
      const age = performance.now() - shown.began;
      for (const [total, times] of totals) total.textContent = times.filter(at => at <= age).length;
      if (age < 1350) requestAnimationFrame(count);
    };
    count();
  }
  const plain = i => g.players[i].name;
  const votes = Object.values(m.votes);
  announce(kind === "election"
    ? `Election ${g.minutes.length}. ${deadlock || m.outcome === "Rejected" ? "Rejected" : "Approved"}, ${votes.filter(Boolean).length} to ${votes.filter(v => !v).length}.${deadlock ? " Deadlock. " + policy + " passes." : ""}`
    : kind === "dismissal" ? plain(m.fired) + " is dismissed."
    : kind === "veto" ? `Veto ${m.veto}.${deadlock ? " Deadlock. " + policy + " passes." : ""}`
    : policy + " passes. " + (policy === "Trust" ? g.trust + " of 5." : g.takeover + " of 6."));
  return true;
}

let checkedRole, changing = false;

export function renderCoup(room, g, send, escape) {
  const name = i => escape(g.players[i].name);
  const code = new URLSearchParams(location.search).get("room");
  const end = !!g.winner;
  const player = g.me >= 0;
  const out = g.fired.includes(g.me);
  const latest = g.minutes[0];
  const acting = g.phase === "enact" ? g.director : g.chair;
  const actor = name(acting);
  // What everyone sees, then what the player making the decision sees.
  const [waiting, watch, action, prompt] = {
    nominate: ["Choosing a Director",
      latest ? `${actor} is picking a Director.${out ? "" : " Make your case out loud."}`
        : player ? `Check your role first. ${actor} picks a Director next.`
        : `Everyone, check your private role on your phone. Then ${actor} picks a Director.`,
      "Nominate a Director", latest ? "Pick someone, then confirm." : "Check your role first. Then pick someone and confirm."],
    ballot: ["The board is voting",
      (player ? "" : "Vote on your phone. ") + "A majority approves. A tie rejects.",
      "Approve this team?", "A majority approves. A tie rejects."],
    shortlist: ["Reviewing resolutions", `${actor} secretly discards one of three cards. No talking until one passes.`,
      "Discard one resolution", "The other two go to the Director. Stay silent."],
    enact: ["Deciding the outcome", `${actor} secretly discards one of two cards. The other one passes. Stay silent.`,
      "Discard one to pass the other", "The card you keep passes. Stay silent."],
    veto: ["Considering a veto", `${name(g.director ?? acting)} asked to discard both cards. ${actor} decides.`,
      "Accept the Director’s veto?", "Accept to discard both and raise Deadlock by one. Refuse to make the Director choose."],
    inspect: ["Choosing who to inspect", `${actor} will privately learn one player’s team.`,
      "Inspect one player", "Only you see their team. You can share it, hide it or lie."],
    finding: ["Checking a player’s team", `Only ${actor} sees the result. They may tell the truth or lie.`,
      "Review the result", "Only you see this. You can share it, hide it or lie."],
    peek: ["Peeking at the deck", `Only ${actor} sees the next three cards. They may tell the truth or lie.`,
      "See the next three cards", "Only you see these. You can share them, hide them or lie."],
    special: ["Choosing a special Chair", `${actor} picks the Chair for one election. Seat order then resumes.`,
      "Choose a special Chair", "They run the next election only. Seat order then resumes."],
    dismiss: ["Deciding who to dismiss", `${actor} must remove one player. If it’s the Mole, Employees win.`,
      "Dismiss one player", "Find the Mole and Employees win. Anyone else is out for the match."],
  }[g.phase] ?? [];

  const offline = () => g.players.flatMap((p, i) => !p.online && !g.fired.includes(i) ? [p.name] : []);
  const say = () => {
    const away = offline();
    announce(end ? `${g.winner} win. ${g.reason} The Mole was ${g.players[g.roles.indexOf("Mole")].name}.`
      : `${g.phase === "enact" ? "Director" : "Chair"} ${g.players[acting].name}. ${waiting}.` +
        (g.canAct ? g.phase === "ballot" ? " Vote on your device." : " Your turn." : "") +
        (away.length ? " Offline: " + away.join(", ") + "." : ""));
  };

  // The ballot is the only control that changes while its phase is open.
  function updateBallot() {
    const box = room.querySelector(".cc-ballot");
    if (!box) return;
    const voted = g.myVote !== undefined;
    if (!voted || box.dataset.sent === String(g.myVote)) changing = false;
    const state = voted && !changing ? "voted-" + g.myVote : "open-" + g.myVote;
    if (box.dataset.state === state) return;
    const focused = box.contains(document.activeElement);
    box.dataset.state = state;
    delete box.dataset.sent;
    box.innerHTML = voted && !changing
      ? `<div class="cc-voted ${g.myVote ? "yes" : "no"}">${g.myVote ? icons.yes : icons.no}<span>You voted ${g.myVote ? "Approve" : "Reject"}</span>
          <button data-change-vote>Change vote</button></div>`
      : `<div class="cc-options">${[true, false].map(v => `<button data-order="${v}"${voted ? ` aria-pressed="${v === g.myVote}"` : ""}>
          ${v ? icons.yes : icons.no}<span>${v ? "Approve" : "Reject"}</span></button>`).join("")}</div>`;
    const change = box.querySelector("[data-change-vote]");
    if (change) change.onclick = () => {
      changing = true;
      updateBallot();
    };
    for (const b of box.querySelectorAll("[data-order]")) b.onclick = () => {
      const value = b.dataset.order === "true";
      if (value === g.myVote) {
        changing = false;
        return updateBallot();
      }
      box.dataset.sent = value;
      send({ type: "submit", value, turn: g.turn });
    };
    if (focused) box.querySelector("button").focus();
  }

  // Presence and ballot updates never replace an active hand or role panel.
  function update() {
    const away = offline();
    const notice = room.querySelector(".cc-offline");
    const text = away.length && !end
      ? "Offline · " + away.join(", ") + ". Join room " + code + " with the same nickname to take over." : "";
    const changed = notice.textContent !== text;
    notice.textContent = text;
    for (const b of room.querySelectorAll("[data-release]"))
      b.disabled = !g.players[b.dataset.release].online;
    if (g.pending) {
      const total = g.players.length - g.fired.length;
      room.querySelector(".cc-pending").textContent =
        `${total - g.pending.length} of ${total} voted. Waiting for ` + list(g.pending.map(i => g.players[i].name));
      updateBallot();
    }
    const busy = reveal(room, g, escape, say);
    if (!busy && changed) say();
    return busy;
  }
  if (room.querySelector(`[data-coup-turn="${g.turn}"]`)) {
    update();
    return;
  }
  changing = false;

  const won = end && player && teamOf(g.roles[g.me]) === g.winner;
  const title = end ? (player ? (won ? "You won!" : "You lost") : g.winner + " win!") : g.canAct ? action : waiting;
  const scene = end ? (g.winner === "Employees" ? "chief" : "rival")
    : ["veto", "dismiss"].includes(g.phase) || (g.phase === "nominate" && latest?.outcome === "Rejected") ? "shock"
    : ["inspect", "finding", "peek", "shortlist"].includes(g.phase) ? "sleuth"
    : g.phase === "special" ? "rival" : g.phase === "enact" ? "sleuth" : "chief";
  const speaker = end ? "Final verdict" : g.phase === "ballot" ? "Board vote"
    : g.canAct ? "Your turn · " + (g.phase === "enact" ? "Director" : "Chair")
    : (g.phase === "enact" ? "Director" : "Chair") + " · " + actor;
  const stamp = end ? "Case closed!" : g.phase === "veto" ? "Veto requested!"
    : g.phase === "enact" && latest?.veto === "refused" ? "Veto refused!"
    : g.phase === "shortlist" ? "Elected!"
    : g.phase === "nominate" && latest?.special != null ? "Special election!"
    : ["inspect", "special", "dismiss", "peek"].includes(g.phase) ? powers[g.phase][0] + "!" : "";

  // Anyone dismissed without ending the match was not the Mole.
  const cleared = [...new Set([...g.minutes.filter(m => m.cleared).map(m => m.director), ...g.fired])];
  const order = (value, label, extra = "") => `<button data-order='${JSON.stringify(value)}' ${extra}>${label}</button>`;
  const confirmBar = idle => `<button data-confirm disabled data-idle="${idle}">${idle}</button>`;
  let controls = "";
  if (g.canAct && g.phase === "ballot") controls = '<div class="cc-ballot"></div>';
  else if (g.targets)
    controls = `<div class="cc-options">${g.targets.map(i => order(i, name(i), 'aria-pressed="false"')).join("")}</div>
      ${confirmBar("Pick a player")}`;
  else if (g.hand)
    controls = `<div class="cc-hand">${g.hand.map((policy, i) =>
      order(i, icons[policy] + `<b>${policy}</b><small>Discard</small>`, `class="cc-card ${policy}" aria-label="Discard ${policy}" aria-pressed="false"`)).join("")}</div>
      <p class="cc-passes" role="status">${g.phase === "enact" ? "Tap the card to discard. The other one passes." : "Tap the card to discard."}</p>
      ${confirmBar("Pick a card to discard")}
      ${g.canVeto ? `<div class="cc-options one">${order("veto", "Ask to veto both cards")}</div>` : ""}`;
  else if (g.canAct && g.phase === "veto")
    controls = `<div class="cc-options">${order(true, "Accept veto")}${order(false, "Refuse veto")}</div>`;
  else if (g.preview)
    controls = `<ol class="cc-hand">${g.preview.map((policy, i) =>
      `<li class="cc-card ${policy}">${icons[policy]}<b>${policy}</b><small>${["Next", "Second", "Third"][i]}</small></li>`).join("")}</ol>
      <div class="cc-options one">${order("done", "Continue")}</div>`;
  else if (g.finding) {
    const who = name(latest.inspected);
    controls = `<p class="cc-finding ${g.finding}"><b>${who} is on the ${g.finding}’ team.</b>
      ${g.finding === "Employees" ? "They are not an Infiltrator or the Mole."
        : cleared.includes(latest.inspected) ? "They are an Infiltrator. They’ve already been ruled out as the Mole."
        : "They are an Infiltrator or possibly the Mole. The result doesn’t say which."}</p>
      <div class="cc-options one">${order("done", "Continue")}</div>`;
  }
  const secret = g.hand || g.preview || g.finding;
  if (secret) controls = `<details class="cc-private"><summary>Reveal ${g.hand ? "my hand" : "private result"}</summary>${controls}</details>`;

  const rivals = Math.floor((g.players.length - 3) / 2);
  const allies = g.allies?.map(a => `<b>${name(a.seat)}</b> (${a.role})`) ?? [];
  // Every role card looks the same from across the room.
  const firstLook = !latest && checkedRole !== g.started;
  const role = g.role ? `<details class="cc-role${firstLook ? " first" : ""}"><summary>${firstLook ? "Check your private role" : "Private role"}</summary>
    <div><small>Your role</small><strong>${g.role}</strong>
    <p><b>Goal.</b> ${{
      Employee: "Pass five Trust or dismiss the Mole.",
      Infiltrator: "Pass six Takeovers, or get the Mole elected Director after three.",
      Mole: "Pass six Takeovers, or get elected Director after three. Avoid being dismissed.",
    }[g.role]}</p>
    <p><b>You know.</b> ${{
      Employee: "Only your own role.",
      Infiltrator: `Your team: ${list(allies)}. ${g.players.length >= 7 ? "The Mole doesn’t know who you are." : "The Mole knows you too."}`,
      Mole: allies.length ? `Your ally: ${list(allies)}.`
        : `The ${rivals} Infiltrators know you’re the Mole, but you don’t know who they are.`,
    }[g.role]}</p>
    <p><b>Try this.</b> ${{
      Employee: "Say what you drew and compare stories. Watch who keeps passing Takeovers.",
      Infiltrator: "Act like an Employee. Blame Takeovers on a bad draw and build support for the Mole.",
      Mole: "Act like an Employee. Passing Trust early earns the votes you need later.",
    }[g.role]} You may lie about your role and cards, but never show your screen.</p></div></details>` : "";

  const track = (label, score, count) => `<div class="cc-path ${label}"><div>${icons[label]}${label} <b>${score}/${count}</b></div>
    <span>${Array.from({ length: count }, (_, i) => {
      const power = count === 6 && g.powers[i];
      const note = power || (i + 1 === count ? label : "");
      const text = power ? powers[power][0] : note ? "Win" : "";
      const face = `${score > i ? "✓" : i + 1}<em>${text}</em>`;
      return `<i class="${score > i ? "filled" : ""}">${note
        ? `<button data-power="${note}" aria-expanded="false" aria-label="${label} ${i + 1}${score > i ? ", passed" : ""}: ${text}. Explain">${face}</button>` : face}</i>`;
    }).join("")}</span><p class="cc-note" role="status" hidden></p></div>`;

  const log = g.minutes.map((m, i) => {
    const voted = v => Object.keys(m.votes).filter(j => m.votes[j] === v).map(name);
    const [yes, no] = [voted(true), voted(false)];
    return `<div><b>${g.minutes.length - i}. ${m.outcome}</b> · Chair ${name(m.chair)} · Director ${name(m.director)}
      ${m.cleared ? " · Director is not the Mole" : ""}
      ${m.veto ? " · Veto " + m.veto : ""}
      ${m.fired != null ? " · Dismissed " + name(m.fired) : ""}
      ${m.inspected != null ? " · Inspected " + name(m.inspected) : ""}
      ${m.special != null ? " · Special Chair " + name(m.special) : ""}
      <small><b>${yes.length} Approve</b>${yes.length ? " · " + yes.join(", ") : ""}</small>
      <small><b>${no.length} Reject</b>${no.length ? " · " + no.join(", ") : ""}</small></div>`;
  });
  const seating = `<ol class="cc-order" aria-label="Seat order">${g.players.map((_, i) => {
    const gone = g.fired.includes(i);
    const tags = gone ? ["Dismissed"] : [
      i === g.chair && "Chair", i === g.director && (g.phase === "ballot" ? "Nominee" : "Director"),
      i === g.nextChair && "Next Chair",
      g.phase === "nominate" && i !== g.chair && !g.eligible.includes(i) && "Term limit"].filter(Boolean);
    return `<li class="${gone ? "gone" : i === g.chair ? "chair" : i === g.nextChair ? "next" : ""}"><span>${name(i)}${i === g.me ? " (you)" : ""}</span>${tags.map(t => ` <em>${t}</em>`).join("")}</li>`;
  }).join("")}</ol>`;
  const verdict = end ? `<div class="cc-verdict">The Mole was <b>${name(g.roles.indexOf("Mole"))}</b></div>
    <div class="cc-roles">${g.roles.map((r, i) =>
      `<div class="${teamOf(r)}"><span>${name(i)}${i === g.me ? " (you)" : ""}</span><b>${r}</b></div>`).join("")}</div>` : "";
  const manage = g.host || g.owner;
  const seats = g.players.flatMap((p, i) => i === g.me || g.fired.includes(i) ? [] :
    [`<button class="quiet" data-release="${i}">${name(i)}</button>`]).join("");

  // A reader keeps their place in the history while play moves on.
  const reading = room.querySelector(".cc-history[open]");
  const place = reading && { top: reading.scrollTop, below: reading.scrollHeight - reading.scrollTop };
  release();
  room.innerHTML = `<div class="panel round cc-board${g.canAct && !end ? " acting" : ""}" data-coup-turn="${g.turn}">
    <div class="row cc-head"><span>Corporate <b>Coup</b></span>
      ${end && manage ? '<button id="again">Play again</button>' : `<span>Election ${g.minutes.length + (g.director == null || g.pending ? 1 : 0)}</span>`}</div>
    <div class="cc-layout">
      <section class="cc-scene">
        <div class="cc-art ${scene}" aria-hidden="true"></div>
        <div class="cc-dialogue">
          <div class="cc-tags"><div class="cc-speaker">${speaker}</div>${stamp ? `<div class="cc-stamp">${stamp}</div>` : ""}</div>
          ${out && !end ? '<p class="cc-out"><b>You’re dismissed.</b> Watch in silence. You can’t vote.</p>' : ""}
          <h2>${title}</h2>
          ${end && player ? `<p class="cc-was">You were ${g.roles[g.me] === "Mole" ? "the <b>Mole</b>" : `an <b>${g.roles[g.me]}</b>`}. ${g.winner} win.</p>` : ""}
          ${g.director != null && !end ? `<div class="cc-team">Chair <b>${name(g.chair)}</b> · Director <b>${name(g.director)}</b></div>` : ""}
          <p class="cc-prompt">${end ? g.reason : g.canAct ? prompt : watch}</p>
          ${firstLook ? role : ""}
          <div class="cc-actions">${end ? "" : controls}</div>
          ${g.pending ? '<p class="cc-pending"></p>' : ""}
          ${firstLook ? "" : role}
          <p class="cc-offline"></p>
        </div>
      </section>
      <section class="cc-dossier">
        <div class="cc-tracks">${track("Trust", g.trust, 5)}${track("Takeover", g.takeover, 6)}</div>
        <div class="cc-stats"><b>Deadlock ${g.strikes}/3</b><span>Deck ${g.deckSize}</span><span>Discards ${g.discardSize}</span></div>
        ${!end && g.takeover >= 3 ? '<div class="cc-warning">Electing the Mole as Director now wins it for Infiltrators.' + (g.takeover >= 5 ? " Veto available." : "") + '</div>' : ""}
        ${end ? verdict : `<div class="cc-intel">${seating}
          ${cleared.length ? "<div><b>Not the Mole</b> · " + cleared.map(i => name(i) + (g.fired.includes(i) ? " (dismissed)" : "")).join(", ") + "</div>" : ""}
          <div><b>Starting teams</b> · ${g.players.length - rivals - 1} Employees · ${rivals} Infiltrator${rivals === 1 ? "" : "s"} · 1 Mole</div>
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
  const history = room.querySelector(".cc-history");
  if (history) room.querySelector("[data-history]").onclick = () => history.showModal();
  if (place && history) {
    history.showModal();
    // New entries go on top, so hold the lines being read where they are.
    history.scrollTop = place.top && history.scrollHeight - place.below;
  }
  if (!update()) say();

  const card = room.querySelector(".cc-role");
  if (card) card.ontoggle = () => {
    if (card.open) checkedRole = g.started;
  };
  // The shared screen picks its type size from the height of the panel.
  const refit = () => g.host && dispatchEvent(new Event("resize"));
  const substitute = room.querySelector(".cc-seats");
  if (substitute) substitute.ontoggle = refit;
  for (const button of room.querySelectorAll("[data-power]"))
    button.onclick = () => {
      const open = button.getAttribute("aria-expanded") !== "true";
      for (const b of room.querySelectorAll("[data-power]")) b.setAttribute("aria-expanded", b === button && open);
      for (const note of room.querySelectorAll(".cc-note")) {
        const mine = open && note.parentElement.contains(button);
        const [heading, text] = powers[button.dataset.power] ?? ["Win", win[button.dataset.power]];
        note.hidden = !mine;
        note.textContent = mine ? heading + ". " + text : "";
      }
      refit();
    };
  for (const button of room.querySelectorAll("[data-release]"))
    button.onclick = () => {
      if (confirm("Disconnect " + button.textContent + " and open this seat for a substitute?"))
        send({ type: "releaseSeat", seat: Number(button.dataset.release), turn: g.turn });
    };
  const sure = room.querySelector("[data-confirm]");
  let choice;
  for (const button of room.querySelectorAll(".cc-actions [data-order]")) {
    if (button.closest(".cc-ballot")) continue;
    const value = JSON.parse(button.dataset.order);
    // Seats and cards are picked first, then confirmed. Answers go straight away.
    button.onclick = button.hasAttribute("aria-pressed") ? () => {
      choice = choice === value ? undefined : value;
      for (const b of room.querySelectorAll(".cc-actions [aria-pressed]"))
        b.setAttribute("aria-pressed", choice === JSON.parse(b.dataset.order));
      const picked = choice !== undefined;
      sure.disabled = !picked;
      const rest = g.hand?.filter((_, i) => i !== choice);
      sure.textContent = !picked ? sure.dataset.idle
        : g.phase === "shortlist" ? "Discard " + g.hand[choice]
        : g.phase === "enact" ? `Discard ${g.hand[choice]} and pass ${rest[0]}`
        : { nominate: "Nominate ", inspect: "Inspect ", special: "Make Chair: ", dismiss: "Dismiss " }[g.phase] + g.players[choice].name;
      const passes = room.querySelector(".cc-passes");
      if (passes) passes.textContent = !picked ? "Tap the card to discard."
        : g.phase === "enact" ? `${rest[0]} will pass.` : `The Director gets ${rest[0] === rest[1] ? "two " + rest[0] + " cards" : list(rest)}.`;
    } : () => send({ type: "submit", value, turn: g.turn });
  }
  if (sure) sure.onclick = () => {
    if (choice !== undefined) send({ type: "submit", value: choice, turn: g.turn });
  };
  if (manage) room.querySelector("#reset,#again").onclick = () => {
    if (end || confirm("End this match and return to the lobby?")) send({ type: "reset", started: g.started });
  };
}
