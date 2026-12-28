// Signal Lost: one radio, from the first clue to the winner. Waveforms depend
// only on the seat or line number, so they can't say anything about a role.
import { age, gains, seat, since, tally } from "./motion.js";
import { place, roster } from "./rounds.js";
import { wordKey } from "./words.js";

const width = 1000;
// Repeatable noise: the same line looks the same on every screen and redraw.
const jitter = (n) => {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return (x - Math.floor(x)) * 2 - 1;
};
const line = (y, step = 10, end = width) => {
  let d = "";
  for (let x = 0; x <= end; x += step) d += (x ? "L" : "M") + x + " " + y(x).toFixed(1);
  return d;
};
const path = (name, d, style = "") => `<path class="${name}" style="${style}" d="${d}"/>`;
const svg = (name, content, box = width) =>
  `<svg class="${name}" viewBox="0 0 ${box} 100" preserveAspectRatio="none">${content}</svg>`;
// Drawn twice over, so a band can drift along without a seam.
const noise = (i, name = "", style = "") =>
  path("noise " + name, line((x) => {
    const at = x % width;
    return 50 + Math.sin((at / width) * Math.PI * 2 * (3 + (i % 4)) + i * 2) * 14 + jitter(at + i * 97) * (9 + (i % 4) * 5);
  }, 10, width * 2), style);
const band = (lines) => svg("band", lines, width * 2);
const shapes = {
  // Caught: a burst in the middle of the band.
  caught: line((x) => 50 + Math.sin(x / 6.2) * 47 * Math.exp(-(((x - 500) / 125) ** 2)), 4),
  escaped: line(() => 50, width),
  lock: line((x) => 50 - Math.sin((x / width) * Math.PI * 10) * 40, 5),
};
const scope = (result = "") =>
  `<div class="scope ${result}" aria-hidden="true">${band([0, 1, 2, 3].map((i) => noise(i)).join(""))}${result ? svg("tones", path("tone", shapes[result])) : ""}</div>`;
// On the TV every player is a line, flat until they lock in.
const lines = ({ done }) =>
  `<div class="scope" aria-hidden="true">${band(done.map((on, i) => noise(i, on ? "live" : "idle", on ? since("locked" + i) : "")).join(""))}</div>`;
const trace = (i) => svg("trace", path("noise", line((x) => 50 + Math.sin(x / 40 + i) * 16 + jitter(x + i * 131) * 24, 20)));

// The front of the radio: channel, clock and dial. Every channel sits at its
// own spot on the dial.
function set(g) {
  let at = 0;
  for (const letter of g.channel) at = (at * 31 + letter.charCodeAt(0)) % 83;
  const stations = [90, 92, 94, 96, 98, 100, 102, 104, 106];
  return `<div class="set">
    <small>Signal Lost<span> &nbsp;/&nbsp; Round ${g.round} of ${g.rounds}</span></small>
    <b id="timer"><span id="clock"></span></b>
    <h2>${g.channel}</h2>
    ${g.done ? lines(g) : scope()}
    <div class="tuner" style="--station:${at + 8}%" aria-hidden="true">${stations.map((n) => `<i>${n}</i>`).join("")}</div>
  </div>`;
}

const longest = (words) => Math.max(...words.map((w) => w.length));
const plural = (n, word) => n + " " + word + (n === 1 ? "" : "s");
// Rough width of a name in ems, to size it to the whole screen.
const ems = (name) =>
  [...name].reduce((sum, c) => sum + (/[mw]/i.test(c) ? 1.02 : /[ilj.' ]/.test(c) ? 0.36 : 0.7), 0).toFixed(2);

// How long the interceptor has the screen. Matches --out in signal.css.
const takeover = 5800;
// The dial seeks past a few names and stops on the interceptor. The names on
// the way depend only on the channel, so every screen shows the same ones.
function hijack({ players, result, channel }, escape) {
  const order = players.map((_, i) => i).filter(i => i !== result.spy).sort((a, b) => jitter(a * 7 + channel.length) - jitter(b * 7 + channel.length));
  const stops = Array.from({ length: 5 }, (_, i) => order[i % order.length]);
  stops.push(result.spy);
  const outcome = result.caught ? "caught" : "escaped";
  return `<div class="hijack ${outcome}" aria-hidden="true"><i class="flood"></i>
    <p><span>Who’s the interceptor?</span><span>The interceptor</span></p>
    <div class="stations">${stops.map((i, at) => `<b style="--at:${at};--ems:${ems(players[i].name)}">${escape(players[i].name)}</b>`).join("")}</div>
    <i class="needle"></i>${scope(outcome)}
    <strong>${result.caught ? "Was caught" : "Escaped"}</strong></div>`;
}

// Standings, clues and votes in one list. Same row parts as standings().
function table({ players, result, clues, me }, escape) {
  const rank = (p) => 1 + players.filter((o) => o.score > p.score).length;
  return `<div class="standings">${players
    .map((p, i) => ({ ...p, i, rank: rank(p) }))
    .sort((a, b) => a.rank - b.rank)
    .map(({ name, score, i, rank }) => {
      const spy = i === result.spy;
      return `<div class="${spy ? "spy" : ""} ${i === me ? "me" : ""}" style="${seat(i)}"><i>${rank}</i><span>${escape(name)}${i === me ? " (you)" : ""}${spy ? ' <span class="role">Interceptor</span>' : ""}</span>${clues[i] ? `<q>${escape(clues[i])}</q>` : '<q class="none">No clue</q>'}<em class="votes">${plural(result.counts[i], "vote")}</em>${result.gains[i] ? `<em class="gain">+${result.gains[i]}</em>` : ""}<b>${score}</b></div>`;
    })
    .join("")}</div>`;
}

function report(room, g, escape, manages) {
  const { players, me, host, result } = g;
  const best = Math.max(...players.map((p) => p.score));
  const leaders = players.filter((p) => p.score === best);
  const end = g.round === g.rounds;
  const outcome = result.caught ? "caught" : "escaped";
  const button = !manages ? "" : end ? '<button id="again">Play again</button>' : '<button id="next">Next round</button>';
  room.innerHTML = `<div class="panel report ${end ? "end" : ""}"><div class="row"><small>Signal Lost &nbsp;/&nbsp; Round ${g.round} of ${g.rounds}</small>${button}</div>
   ${end ? `<h2 class="winner">${leaders.length === 1 ? escape(leaders[0].name) + " wins!" : "Tie for first!"}</h2>${scope("lock")}` : ""}
   ${host ? "" : `<div class="mine"><b>+${result.gains[me]}</b> this round${place(players, me, end)}</div>`}
   <div class="verdict ${outcome}"><p>The interceptor</p><h3>${escape(players[result.spy].name)} <b>${result.caught ? "was caught" : "escaped"}</b></h3>${end ? "" : scope(outcome)}</div>
   <div class="facts"><p>Secret word <b>${result.answer}</b></p><p class="${result.decoded ? "" : "miss"}">Interceptor’s pick <b>${result.guess ? (result.decoded ? "✓ " : "✗ ") + result.guess : "No guess"}</b></p></div>
   ${table(g, escape)}
   ${manages ? "" : "<p>Waiting for the host…</p>"}</div>${age() < takeover ? hijack(g, escape) : ""}`;
  // One tap skips ahead, and can't press whatever is hidden underneath.
  const cover = room.querySelector(".hijack");
  if (cover) cover.onclick = () => cover.remove();
  // The backdrop sits outside the screen, so it needs the screen's age too.
  document.body.style.setProperty("--age", -Math.round(age()) + "ms");
  // Totals move once the screen is handed back.
  tally(room.querySelector(".standings"), players, gains(players), age() - takeover);
}

export function renderSignal(room, g, send, escape, changed) {
  const { players, me, host, phase, options, answer, mine, result } = g;
  const $ = (id) => document.getElementById(id);
  const manages = host || g.owner;
  const reset = manages ? '<button id="reset" class="quiet">Back to lobby</button>' : "";
  if (result) {
    // Nothing changes until the host moves on, so keep focus and scrolling.
    if (!changed && room.querySelector(".report") && !manages) return;
    report(room, g, escape, manages);
    if (g.round < g.rounds) room.querySelector(".report").insertAdjacentHTML("beforeend", reset);
    if ($("next")) {
      $("next").disabled = players.filter(p => p.online).length < 4;
      if ($("next").disabled) $("next").textContent = "Waiting for 4 players";
      $("next").onclick = () => send({ type: "next" });
    }
  } else {
    const writing = phase === "clues";
    // Preserve focus, the onscreen keyboard and an open secret as other
    // players lock in. A new phase or round always draws a new screen.
    if (!changed && !host && $(mine === undefined ? "open" : "locked")) {
      $("progress").textContent = g.ready;
      return;
    }
    const clue = (i) =>
      g.clues?.[i]
        ? `<span>${escape(g.clues[i])}</span>`
        : '<span class="none">No clue</span>';
    const board = `<div class="frequencies ${longest(g.board) > 10 ? "long" : ""}" style="--longest:${longest(g.board)}">${g.board.map((w, i) => `<div style="--i:${i}">${w}</div>`).join("")}</div>`;
    const wide = `style="--longest:${Math.max(7, ...Object.values(g.clues ?? {}).map((w) => w.length))}"`;
    const clues = () =>
      `<div class="readout" ${wide}>${players.map((p, i) => `<div class="${g.done?.[i] ? "done" : ""}" style="--i:${i}"><b>${g.done?.[i] ? "✓ " : ""}${escape(p.name)}</b>${clue(i)}${trace(i)}</div>`).join("")}</div>`;
    const progress = `<span id="progress">${g.ready}</span>/${players.length} locked`;
    const mode = `<p class="now"><b>${writing ? (host ? "Send a clue from your phone" : "Send a clue") : host ? "Talk it out, then vote on your phone" : "Talk it out and vote"}</b> <span>${progress}</span></p>`;
    let content;
    if (host)
      content = writing
        ? board + roster(players, g.done, escape) + `<div class="foot"><p>Crew, hint at your word. Interceptor, blend in.</p>${reset}</div>`
        : `<div class="debate">${clues()}${board}</div>${reset}`;
    else {
      // Everything that tells the roles apart stays inside the tap: the word,
      // the ballot and the pick.
      const vote = !writing && mine === undefined;
      const pick = !writing && mine !== undefined
        ? `<p>Your vote · <b>${escape(options ? mine : players[mine].name)}</b></p>` : "";
      const ballot = vote
        ? `<p>${options ? "Which word is real?" : "Who’s the interceptor?"} Your tap locks it.</p><div class="ballot" ${wide}>${(options || players.map((p) => p.name)).map((name, i) => (!options && i === me ? "" : `<button data-pick="${i}"><b>${escape(name)}</b>${options ? "" : clue(i)}</button>`)).join("")}</div>`
        : "";
      const secret = options
        ? `<p>Interceptor · One of these is real</p>${vote ? "" : `<h2>${options.map((w) => `<span>${w}</span>`).join(" ")}</h2>`}`
        : `<p>Crew · Your word</p><h2>${answer}</h2>`;
      const hint = writing
        ? `<p>${options ? "Blend in with a clue that could fit." : "Hint at it without giving it away."}</p>` : "";
      content =
        `<details class="secret" id="open"><summary><span>${vote ? "Tap to vote" : "Tap to check your secret"}</span><span>Tap to hide</span></summary>${secret}${hint}${pick}${ballot}</details>` +
        (mine !== undefined
          ? `<p id="locked" tabindex="-1">✓ Locked in${writing ? ` · <b>${escape(mine)}</b>` : ""}</p>`
          : writing
            ? '<form id="transmit"><label>Give one clue outside the board<input aria-label="Clue" aria-describedby="clueRule" required maxlength="20" autocomplete="off" enterkeyhint="send"/><span id="clueRule">One word, letters only</span></label><button>Send clue</button></form>'
            : "") +
        (writing ? board : clues()) + reset;
    }
    const focused = room.contains(document.activeElement);
    room.innerHTML = `<div class="panel ${phase}">${set(g)}${mode}${content}</div>`;
    // The control that was just used is gone. Keep keyboard and screen reader
    // users on the confirmation that replaced it.
    if (!changed && focused) $("locked")?.focus({ preventScroll: true });
    if ($("transmit")) {
      const input = $("transmit").querySelector("input");
      input.oninput = () => input.setCustomValidity("");
      $("transmit").onsubmit = (e) => {
        e.preventDefault();
        const text = input.value.trim();
        if (
          !/^\p{L}{1,20}$/u.test(text) ||
          g.board.some((w) => wordKey(w) === wordKey(text))
        ) {
          input.setCustomValidity(
            "Use one word, letters only, outside the board.",
          );
          input.reportValidity();
        } else send({ type: "clue", text });
      };
    }
    for (const b of room.querySelectorAll("[data-pick]"))
      b.onclick = () =>
        send({
          type: "vote",
          pick: options ? options[b.dataset.pick] : Number(b.dataset.pick),
        });
  }
  if ($("again")) $("again").onclick = () => send({ type: "reset" });
  if ($("reset"))
    $("reset").onclick = () => {
      if (confirm("End this game and reset scores?")) send({ type: "reset" });
    };
}
