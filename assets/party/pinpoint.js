import { seat, tally } from "./motion.js";
import { place, roster } from "./rounds.js";

function pinTimers(phase) {
  const clue = phase === "write";
  const clock = '<span id="clock" role="timer"></span>';
  return `<div class="pin-timers">
    <div aria-current="${clue ? "step" : "false"}">Clue ${clue ? clock : "<span>Done</span>"}</div>
    <div aria-current="${clue ? "false" : "step"}">Guess ${clue ? "<span>Waiting</span>" : clock}</div>
  </div>`;
}

export function pinSettings(g, send) {
  const panel = document.getElementById("settings");
  const active = g.players.filter((p) => p.online).length;
  if (active >= g.min)
    document.getElementById("start").textContent =
      "Start game · " + active * g.cycles + " rounds";
  for (const [key, title, options] of [
    ["pack", "Scales", g.packs],
    ["cycles", "Turns per player", [1, 2]],
  ]) {
    const group = document.createElement("div");
    group.className = "packlist pin-options";
    group.setAttribute("role", "group");
    group.setAttribute("aria-label", title);
    for (const value of options) {
      const b = document.createElement("button");
      b.textContent =
        key === "cycles"
          ? value + (value === 1 ? " turn each" : " turns each")
          : value;
      b.setAttribute("aria-pressed", value === g[key]);
      b.onclick = () =>
        send({
          type: "settings",
          pack: g.pack,
          cycles: g.cycles,
          [key]: value,
        });
      group.append(b);
    }
    const label = document.createElement("div");
    label.className = "pin-label";
    label.textContent = title;
    panel.append(label, group);
  }
}

// The dial is drawn around 0,0 with a radius of 100. Its scale runs clockwise
// from 0 at the lower left to 100 at the lower right.
const turn = (n) => -135 + n * 2.7;
const spot = (degrees, r) => {
  const a = (degrees * Math.PI) / 180;
  return [r * Math.sin(a), -r * Math.cos(a)].map((n) => Number(n.toFixed(2)));
};
const wedge = (from, to) => {
  const [a, b] = [turn(Math.max(0, from)), turn(Math.min(100, to))];
  const wide = b - a > 180 ? 1 : 0;
  return `M${spot(a, 28)}L${spot(a, 84)}A84 84 0 ${wide} 1 ${spot(b, 84)}L${spot(b, 28)}A28 28 0 ${wide} 0 ${spot(a, 28)}Z`;
};
// Moves each label just far enough along the rim to clear the others. The marks
// they point to stay exactly on the guesses.
export function spread(angles, gap) {
  const groups = [];
  angles.forEach((angle, i) => {
    groups.push({ sum: angle - i * gap, size: 1 });
    for (let last; groups.length > 1; ) {
      last = groups.at(-1);
      const before = groups.at(-2);
      if (before.sum / before.size <= last.sum / last.size) break;
      before.sum += last.sum;
      before.size += last.size;
      groups.pop();
    }
  });
  const end = 150 - (angles.length - 1) * gap;
  return groups
    .flatMap(({ sum, size }) => Array(size).fill(Math.max(-150, Math.min(end, sum / size))))
    .map((angle, i) => angle + i * gap);
}

// Equal slices of a circle. A lone slice is left whole, so it has no seam.
const slice = (n, of) =>
  of === 1 ? "" : `pathLength="100" stroke-dasharray="${100 / of} 100" transform="rotate(${(n * 360) / of - 90})"`;

// One mark per number guessed, exactly on the scale, with its label on the rim.
// Players who chose the same number share the label, a slice each.
function pinMarks(g, best) {
  const seats = Object.keys(g.guesses).map(Number);
  const values = [...new Set(seats.map((i) => g.guesses[i]))].sort((a, b) => a - b);
  const labels = spread(values.map(turn), 9.3);
  const marks = values.map((value, at) => {
    const [x, y] = spot(labels[at], 95.5);
    const who = seats.filter((i) => g.guesses[i] === value);
    const drop = seats.indexOf(who[0]);
    const line = `<path d="M${spot(turn(value), 75)}L${spot(turn(value), 84)}L${x} ${y}"/>`;
    const slices = who.map((i, n) => `<circle class="pin-slice" r="3.5" ${slice(n, who.length)} style="${seat(i)};--drop:${seats.indexOf(i)}"/>`).join("");
    return [`<g class="pin-shaft" style="${who.length === 1 ? seat(who[0]) + ";" : ""}--drop:${drop}">${line}${line}</g>`,
      `<g transform="translate(${x} ${y})"><g class="pin-mark" style="--drop:${drop}">
        ${best.includes(value) ? '<circle class="pin-best" r="9.4"/>' : ""}
        <circle class="pin-head" r="7"/>${slices}<text dy=".35em" style="font-size:${value === 100 ? 6.6 : 8.6}px">${value}</text>
      </g></g>`];
  });
  // No line crosses a label.
  return [0, 1].map((part) => marks.map((mark) => mark[part]).join("")).join("");
}

function pinDial(g, { marks = "", winners = [], escape }) {
  const { ends, guess, target } = g;
  const report = g.phase === "report";
  const guessing = g.phase === "vote" && !g.host && !g.locked;
  const value = target ?? guess ?? (guessing ? 50 : null);
  const numbers = Array.from({ length: 11 }, (_, i) => {
    const [x, y] = spot(turn(i * 10), 68);
    return `<text x="${x}" y="${y}" dy=".36em">${i * 10}</text>`;
  }).join("");
  const scale = `M${spot(turn(0), 81.5)}A81.5 81.5 0 1 1 ${spot(turn(100), 81.5)}`;
  const answer = target == null ? "" : `<g class="pin-zones">
      <path class="pin-outer" d="${wedge(target - 20.5, target + 20.5)}"/><path class="pin-middle" d="${wedge(target - 10.5, target + 10.5)}"/><path class="pin-near" d="${wedge(target - 5.5, target + 5.5)}"/>
    </g>
    ${report ? '<g class="pin-burst"><circle r="82"/><circle r="82"/><circle r="82"/></g>' : ""}
    <path class="pin-needle" d="M-3 -20L0 -84L3 -20Z"/>`;
  const own = target == null && value != null ? `<g class="pin-own" style="${seat(g.me)}"><path d="M0 -71L2.6 -86H-2.6Z"/><circle cy="-92" r="7"/></g>` : "";
  // Everyone tied for first shares the bull. The last guesses stay readable
  // around it.
  const crown = winners.length ? `<g class="pin-crown"><circle r="60"/><circle r="50"/><circle r="40"/>
      <g class="pin-champ">${winners.map((i, at) => `<circle r="15" ${slice(at, winners.length)} style="${seat(i)}"/>`).join("")}<text dy=".2em">${g.players[winners[0]].score}</text><text class="pin-unit" y="17">${g.players[winners[0]].score === 1 ? "point" : "points"}</text></g></g>` : "";
  const hub = guessing
    ? '<div class="pin-hub" aria-hidden="true"><b>50</b></div>'
    : value == null
      ? '<div class="pin-hub" aria-hidden="true"><b>?</b></div>'
      : `${report ? '<div class="pin-hub pin-hush" aria-hidden="true"><b>?</b></div>' : ""}<output class="pin-hub">${target != null ? "Target" : "Your guess"} <b>${value}</b></output>`;
  return `<div class="pin-scale">
    <div class="pin-dial" style="--turn:${turn(value ?? 50)}deg">
      <svg viewBox="-100 -100 200 200" aria-hidden="true">
        <circle class="pin-rim" r="100"/><circle class="pin-face" r="84"/><circle class="pin-ring" r="66"/><circle class="pin-face" r="47"/>
        ${answer}
        <path class="pin-ticks" pathLength="100" d="${scale}"/><path class="pin-ticks pin-tens" pathLength="100" d="${scale}"/>
        <g class="pin-numbers">${numbers}</g>
        ${own}${marks}
        <circle class="pin-bull" r="28"/>
        ${crown}
      </svg>
      ${hub}
      ${guessing ? `<input id="dial" type="range" aria-label="Your guess, from 0 ${escape(ends[0])} to 100 ${escape(ends[1])}" min="0" max="100" value="50">` : ""}
    </div>
    <div class="poles"><span><em>0</em> ${escape(ends[0])}</span><span><em>100</em> ${escape(ends[1])}</span></div>
  </div>`;
}

// One short of a better ring.
const near = (away) =>
  ({ 6: ". So close to 3 points!", 11: ". So close to 2 points!", 21: ". So close!" })[away] ?? "";

// Each phone leads with its own result. The TV has the full story.
export function pinYou(g) {
  const guess = g.guesses[g.me];
  const away = Math.abs(guess - g.target);
  const text =
    g.me === g.guide
      ? "Points for your clue"
      : guess == null
        ? "You didn’t lock in a guess"
        : away
          ? `You guessed ${guess}, ${away} away${near(away)}`
          : `You guessed ${guess}. Bullseye!`;
  return `<div class="pin-you"><b data-points="${g.points[g.me]}">+${g.points[g.me]}</b><span>${text}</span></div>`;
}

function bindGuess(room, send) {
  const dial = room.querySelector("#dial");
  const board = room.querySelector(".pin-dial");
  const lock = room.querySelector("#lockPin");
  const steps = room.querySelectorAll("[data-step]");
  const update = () => {
    board.style.setProperty("--turn", turn(dial.valueAsNumber) + "deg");
    board.querySelector(".pin-hub b").textContent = dial.value;
    lock.textContent = "Lock in " + dial.value;
    for (const b of steps)
      b.disabled =
        b.dataset.step === "-1" ? dial.value === "0" : dial.value === "100";
  };
  for (const b of steps)
    b.onclick = () => {
      dial.valueAsNumber += Number(b.dataset.step);
      update();
    };
  // The range input keeps its keyboard and screen reader controls. Touch and
  // mouse turn the board around it.
  let last, offset;
  const read = (e) => {
    const box = board.getBoundingClientRect();
    const x = e.clientX - box.left - box.width / 2;
    const y = e.clientY - box.top - box.height / 2;
    // Too close to the middle to tell a direction.
    if (Math.hypot(x, y) < box.width * 0.1) return null;
    return ((Math.atan2(x, -y) * 180) / Math.PI + 135) / 2.7;
  };
  const move = (e) => {
    const n = read(e);
    // Past either end the pointer stays put instead of jumping across the gap.
    if (n == null || Math.abs(n - last) > 60) return;
    last = n;
    dial.value = Math.round(n + offset);
    update();
  };
  board.onpointerdown = (e) => {
    const n = read(e);
    if (n == null || e.button) return;
    board.setPointerCapture(e.pointerId);
    // Picking the pointer up doesn't move it. Anywhere else sends it there.
    offset = Math.abs(n - dial.valueAsNumber) < 6 ? dial.valueAsNumber - n : 0;
    last = n;
    move(e);
  };
  board.onpointermove = (e) => {
    if (board.hasPointerCapture(e.pointerId)) move(e);
  };
  board.onmousedown = (e) => {
    e.preventDefault();
    dial.focus({ preventScroll: true });
  };
  dial.oninput = update;
  update();
  lock.onclick = () => send({ type: "submit", value: dial.valueAsNumber });
}

const away = (g, i) => Math.abs(g.guesses[i] - g.target);
const token = (guess) => `<span class="pin-token ${guess === 100 ? "pin-full" : ""}">${guess ?? "–"}</span>`;

// Names go up with their guesses, in seat order, so the closest isn't given away.
function pinCalls(g, escape) {
  let drop = 0;
  return `<div class="pin-calls">${g.players
    .map((p, i) => i === g.guide ? "" : `<div class="${i in g.guesses ? "pin-call" : ""}" style="${seat(i)};--drop:${i in g.guesses ? drop++ : 0}">${token(g.guesses[i])}<span>${escape(p.name)}</span>${i in g.guesses ? "" : "<small>No guess</small>"}</div>`)
    .join("")}</div>`;
}

// Standings that also say who guessed what, and how far off it was.
function pinTable(g, escape) {
  const { players, points, guesses, guide, skipped } = g;
  const rank = (p) => 1 + players.filter((o) => o.score > p.score).length;
  const detail = (i) =>
    skipped ? "" : i === guide ? "Guide" : !(i in guesses) ? "No guess" : away(g, i) ? away(g, i) + " away" : "Bullseye";
  return `<div class="standings">${players
    .map((p, i) => ({ ...p, i, rank: rank(p) }))
    .sort((a, b) => a.rank - b.rank)
    .map(({ name, score, i, rank }) => `<div class="${rank === 1 && score ? "lead" : ""} ${!g.host && i === g.me ? "me" : ""}" style="${seat(i)}"><i>${rank}</i>${skipped ? '<span class="pin-token"></span>' : i === guide ? '<span class="pin-token pin-guide"></span>' : token(guesses[i])}<span>${escape(name)}</span><small>${detail(i)}</small>${points[i] ? `<em class="gain">+${points[i]}</em>` : ""}<b>${score}</b></div>`)
    .join("")}</div>`;
}

export function pinReveal(g, escape, winners) {
  const landed = Object.keys(g.guesses).map(Number);
  const distance = Math.min(...landed.map((i) => away(g, i)));
  const closest = landed.filter((i) => away(g, i) === distance);
  const names = closest.length === 1 ? escape(g.players[closest[0]].name) : closest.length + " players";
  const callout = !closest.length
    ? "Nobody guessed"
    : distance === 0
      ? "Bullseye: " + names
      : distance <= 2 ? "So close! " + names + ", " + distance + " away"
      : "Closest: " + names + ", " + distance + " away";
  return {
    bullseye: distance === 0,
    callout,
    dial: pinDial(g, { escape, winners, marks: pinMarks(g, distance <= 20 ? closest.map((i) => g.guesses[i]) : []) }),
  };
}

export function renderPin(room, g, send, escape) {
  const { players, phase, round, rounds, host, locked, me, guide } = g;
  const report = phase === "report";
  const end = report && round === rounds;
  const manages = host || g.owner;
  const progress = g.total && !report && !g.done ? g.ready + " / " + g.total + " locked in" : "";
  const names = g.done ? roster(players, g.done, escape, guide) : "";
  // Another player locking in must not reset the dial or replay the reveal.
  if ((report || host || !locked) && room.querySelector(`.pin-round[data-turn="${g.turn}"]`)) {
    if (report) return;
    room.querySelector(".progress").textContent = progress;
    if (names) room.querySelector(".roster").outerHTML = names;
    return;
  }
  const best = Math.max(...players.map((p) => p.score));
  const winners = players.flatMap((p, i) => (p.score === best ? [i] : []));
  const reveal = report && pinReveal(g, escape, end ? winners : []);
  const next = players[round % players.length];
  const corner = !report
    ? pinTimers(phase)
    : !end
      ? `<span class="pin-next">${next === players[me] ? "You give the next clue" : "Up next · " + escape(next.name)} <span id="clock" role="timer"></span></span>`
      : manages ? '<button id="again">Play again</button>' : "";
  const title = !report && g.guess != null ? "You’re locked in" : escape(g.prompt);
  const note = g.note || (phase !== "vote" ? "" : host ? "Lock in a guess on your phone." : g.guess != null ? "Waiting for the other guesses…" : "");
  const heading = !reveal || g.skipped && !end
    ? `<h2>${title}</h2>`
    : `<div class="pin-title">
        ${g.skipped ? "" : `<h2 class="pin-tease" aria-hidden="true">Who’s closest?</h2><h2 class="pin-highlight">${reveal.callout}</h2>`}
        ${end ? `<h2 class="winner">${winners.length === 1 ? escape(players[winners[0]].name) + " wins!" : "Tie for first!"}</h2>` : ""}
      </div>`;
  const result = !report ? "" : `<div class="pin-swap">
      ${g.skipped ? "" : pinCalls(g, escape)}
      <div class="side">
        ${host ? "" : `${g.skipped ? "" : pinYou(g)}${place(players, me, end)}`}
        ${end && !g.skipped ? `<p class="pin-last">Last target ${g.target}. ${reveal.callout}</p>` : ""}
        ${pinTable(g, escape)}
      </div>
    </div>
    ${end && !manages ? "<p>Waiting for the host…</p>" : ""}`;
  room.innerHTML = `<div class="panel round pin-round ${report ? "pin-stage" : ""} ${reveal.bullseye ? "pin-bullseye" : ""} ${end ? "pin-end" : ""}" data-turn="${g.turn}">
    <div class="pin-top">
      <div class="row"><small>Pinpoint · Round ${round} of ${rounds}</small>${corner}</div>
      ${heading}
      ${note ? `<p class="note">${escape(note)}</p>` : ""}
      ${phase === "write" && me === guide ? '<button id="clueReady">Clue given</button>' : ""}
    </div>
    ${reveal ? reveal.dial : pinDial(g, { escape })}
    <div class="pin-info">
      ${phase === "vote" && !host && !locked ? `<div class="pin-adjust">
        <button type="button" data-step="-1" aria-label="Decrease guess by one">−</button>
        <button id="lockPin">Lock in</button>
        <button type="button" data-step="1" aria-label="Increase guess by one">+</button>
      </div>` : ""}
      ${names}${result}
      <p class="progress">${progress}</p>
      ${manages && !end ? '<button id="reset" class="quiet">Back to lobby</button>' : ""}
    </div>
  </div>`;
  if (report) playReveal(room, g);
  const ready = room.querySelector("#clueReady");
  if (ready) ready.onclick = () => send({ type: "submit", value: "ready" });
  if (room.querySelector("#dial")) bindGuess(room, send);
  const reset = room.querySelector("#reset,#again");
  if (reset)
    reset.onclick = () => {
      if (end || confirm("End this game and reset scores?"))
        send({ type: "reset" });
    };
}

// Replay only the remaining beats on reconnect. A score change must not
// give away the target before the needle has landed on it.
function playReveal(room, g) {
  const { elapsed, beats } = g;
  const times = { elapsed, step: beats.step, land: beats.land, scores: beats.scores, crown: beats.scores + (g.skipped ? 0 : 1700) };
  for (const [name, ms] of Object.entries(times))
    room.firstElementChild.style.setProperty("--" + name, Math.round(ms) + "ms");
  tally(room.querySelector(".standings"), g.players, g.points, elapsed - beats.scores);
}
