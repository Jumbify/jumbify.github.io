import { age, since } from "./motion.js";

const colors = ["Red", "Blue", "Green", "Gold", "Pink", "Purple"];
const shapes = ["●", "▲", "■", "★", "◆", "♥"];
const inks = ["#ff5353", "#55acff", "#5be884", "#ffda36", "#ff86c9", "#bd90ff"];
let audio,
  timer,
  muted = false,
  lastTurn,
  lastRound,
  lastDeal;
export function unlockFuse() {
  if (!window.AudioContext) return;
  try {
    audio ??= new AudioContext();
    audio.resume().catch(() => {});
  } catch {}
}
export function stopFuse() {
  clearInterval(timer);
  lastTurn = lastRound = lastDeal = undefined;
}
// The bomb on the cover, with its rope and spark free to burn. Three lengths of
// rope match the three captions and say nothing more about the time left.
const rope = "M133 87Q127 25 180 49T210 23";
const bomb = (state = "") => `<svg class="sf-bomb ${state}" viewBox="-6 -8 252 238" aria-hidden="true">
  <path class="sf-rope" d="${rope}" pathLength="100" fill="none"/>
  <g transform="rotate(18 125 135)" stroke="#17142c" stroke-width="8">
    <rect x="99" y="42" width="52" height="36" rx="6" fill="#645280"/>
    <circle cx="125" cy="138" r="86" fill="#292440"/>
    <path d="M59 122Q66 83 110 74" fill="none" stroke="#706589" stroke-linecap="round" stroke-width="13"/>
    <g class="sf-glare"><path d="M72 117L120 133Q110 179 72 117M179 117L130 133Q144 179 179 117" fill="#ffda44" stroke="#ffda44"/>
    <path d="M90 177L109 164L124 177L141 164L158 177" fill="none" stroke="white"/></g>
    <path class="sf-dud" d="M78 128l32 20m0-20l-32 20M140 128l32 20m0-20l-32 20M100 178h50" fill="none" stroke="#a79bc0" stroke-width="9" stroke-linecap="round"/>
  </g>
  <g class="sf-spark"><path d="M-6-3L-11-23L4-9L23-19L13 0L30 10L8 11L8 32L-6 13L-29 23L-16 4L-31-9Z" fill="#fff880" stroke="#ff6b14" stroke-width="4"/></g>
  <g class="sf-smoke" fill="#b9aebf"><circle cx="133" cy="70" r="9"/><circle cx="140" cy="62" r="13"/><circle cx="130" cy="52" r="17"/></g>
</svg>`;
// What the blast leaves behind.
const scorch = `<svg class="sf-scorch" viewBox="0 0 240 240" aria-hidden="true">
  <path class="sf-char" d="M120 34l9 27 21-34-3 39 40-27-24 38 49-9-40 27 60 12-58 12 41 30-50-9 21 44-38-29 1 53-24-43-20 45-4-49-38 34 17-45-54 13 40-32-59-8 57-15-40-33 51 12-24-45 39 31z"/>
  <path class="sf-ember" d="M120 74l7 17 18-15-4 23 29-7-20 21 29 12-32 5 16 23-27-10-3 27-14-21-20 17 4-25-30 5 21-18-25-13 30-4-14-24 25 11z"/>
  <path class="sf-flame" d="M120 2l16 50 42-46-9 57 66-16-45 44 50 28-59 11 32 55-59-20-7 73-30-58-49 49 9-65-73 6 51-41-55-33 65-5-30-55 57 22z"/>
</svg>`;
function tone(blast = false) {
  if (document.hidden || muted || audio?.state !== "running") return;
  const osc = audio.createOscillator(),
    gain = audio.createGain(),
    t = audio.currentTime;
  osc.type = blast ? "sawtooth" : "square";
  osc.frequency.value = blast ? 180 : 900;
  osc.frequency.exponentialRampToValueAtTime(
    blast ? 30 : 530,
    t + (blast ? 0.55 : 0.055),
  );
  gain.gain.value = blast ? 0.16 : 0.045;
  gain.gain.exponentialRampToValueAtTime(0.001, t + (blast ? 0.65 : 0.07));
  osc.connect(gain).connect(audio.destination);
  osc.start();
  osc.stop(t + 0.7);
}
function play(panel, task, solve) {
  const { kind, answer, labels, size, word, ink } = task;
  const prompts = {
    math: "Solve " + task.question,
    reverse: "Count down to 1",
    ink: "Match the ink or symbol",
    numbers: "Tap from 1 to " + size,
    target: "Hit the moving target",
    odd: "Find the odd one out",
    memory: "Watch the pattern",
  };
  const count =
    labels?.length ?? (kind === "target" ? 9 : kind === "memory" ? 4 : size);
  const grid = document.createElement("div");
  grid.className = "sf-grid " + kind;
  grid.style.setProperty(
    "--columns",
    count === 16 ? 4 : count > 4 && kind !== "ink" ? 3 : 2,
  );
  panel.innerHTML =
    "<small>YOU HAVE THE BOMB</small><h2>" +
    prompts[kind] +
    "</h2>" +
    (kind === "ink"
      ? '<strong style="color:' +
        inks[ink] +
        '">' +
        colors[word] +
        " <span>" +
        shapes[ink] +
        "</span></strong>"
      : "");
  const feedback = document.createElement("p");
  feedback.className = "sf-feedback";
  feedback.setAttribute("role", "status");
  panel.append(grid, feedback);
  const keys = [];
  let progress = 0;
  function update() {
    delete panel.dataset.result;
    feedback.style.setProperty("--progress", progress / answer.length);
    if (kind === "target")
      keys.forEach((b, i) => {
        b.textContent = i === answer[progress] ? "◎" : "";
        b.disabled = i !== answer[progress];
        b.setAttribute("aria-label", b.disabled ? "Empty" : "Target");
      });
    if (kind === "numbers" || kind === "reverse")
      keys.forEach((b, i) => (b.disabled = answer.slice(0, progress).includes(i)));
    feedback.textContent =
      answer.length > 1 ? progress + " / " + answer.length : "";
  }
  for (let i = 0; i < count; i++) {
    const b = document.createElement("button");
    keys.push(b);
    grid.append(b);
    b.textContent =
      labels?.[i] ?? (kind === "ink" ? shapes[i] + " " + colors[i] : i + 1);
    b.onclick = () => {
      if (i !== answer[progress]) {
        progress = 0;
        update();
        feedback.textContent = "Try again!";
        panel.dataset.result = "wrong";
        if (kind === "memory") replay();
        else {
          keys.forEach((k) => (k.disabled = true));
          setTimeout(() => {
            if (!grid.isConnected) return;
            keys.forEach((k) => (k.disabled = false));
            update();
          }, 750);
        }
        return;
      }
      progress++;
      if (progress === answer.length) {
        keys.forEach((k) => (k.disabled = true));
        feedback.textContent = "Got it!";
        feedback.style.setProperty("--progress", 1);
        panel.dataset.result = "right";
        solve(answer);
      } else update();
    };
  }
  function replay() {
    keys.forEach((b) => (b.disabled = true));
    panel.querySelector("h2").textContent = prompts.memory;
    answer.forEach((i, j) => {
      setTimeout(() => keys[i].classList.add("flash"), j * 500 + 100);
      setTimeout(() => keys[i].classList.remove("flash"), j * 500 + 480);
    });
    setTimeout(
      () => {
        if (!grid.isConnected) return;
        panel.querySelector("h2").textContent = "Repeat the pattern";
        keys.forEach((b) => (b.disabled = false));
        update();
      },
      answer.length * 500 + 100,
    );
  }
  update();
  if (kind === "memory") replay();
}

// Seats slide from their old places to the new ones once the heart is out. It
// mirrors the standings in motion.js, which only count points up.
function drop(list, before, after) {
  const elapsed = age();
  const spots = [...list.children].map((el) => [el.offsetLeft, el.offsetTop]);
  after.forEach((i, at) => {
    const el = list.children[at];
    const [x, y] = spots[before.indexOf(i)].map((n, axis) => n - spots[at][axis]);
    if (!x && !y) return;
    el.animate(
      [
        { transform: `translate(${(x / el.offsetWidth) * 100}%, ${(y / el.offsetHeight) * 100}%)` },
        { transform: "none" },
      ],
      { id: "rerank", delay: 1700, duration: 480, fill: "backwards", easing: "cubic-bezier(.25,.85,.35,1.12)" },
    ).currentTime = elapsed;
  });
}

function controls(panel, end, send) {
  const labelText = end ? "Play again" : "Back to lobby";
  panel.insertAdjacentHTML("beforeend",
    `<div class="sf-controls"><button id="reset" class="${end ? "" : "quiet"}">${labelText}</button>
     <button id="sf-audio" class="quiet"></button></div>`);
  const sound = panel.querySelector("#sf-audio");
  function label() {
    sound.textContent =
      muted || audio?.state !== "running" ? "Enable effects" : "Mute effects";
  }
  label();
  sound.onclick = () => {
    muted = !muted && audio?.state === "running";
    if (!muted) unlockFuse();
    audio?.addEventListener("statechange", label, { once: true });
    label();
  };
  panel.querySelector("#reset").onclick = () => {
    if (end || confirm("End this game and reset lives?"))
      send({ type: "reset" });
  };
}

let prediction;
export function renderFuse(room, g, send, escape) {
  const { players, me, host, phase, turn, holder, targets, task } = g;
  if (g.round === 1 && g.phase === "lit") prediction = "";
  const lit = phase === "lit",
    end = phase === "survivor";
  const managesRoom = host || g.owner;
  // Keep the owner's ticking in sync even as their phone changes into a puzzle.
  if (managesRoom) {
    clearInterval(timer);
    if (lit && !g.paused)
      timer = setInterval(() => tone(), [0, 850, 440, 205][g.tempo]);
  }
  const name = (i) => escape(players[i].name);
  // The fuse only burns across between rounds. A pass is too quick for it, and
  // nothing may cover a challenge while the real one is burning.
  const passed = lit && g.round === lastRound;
  if (lit && (task || targets || (passed && turn !== lastDeal)))
    document.querySelector(".wipe")?.remove();
  lastRound = lit ? g.round : undefined;
  lastDeal = turn;
  const current = players[holder];
  // Presence changes and tempo cues must not restart a half-finished puzzle.
  if (
    task &&
    room.querySelector(".sf-grid")?.closest("[data-turn='" + turn + "']")
  )
    return;
  // Keep the actual buttons under fingers across tempo and presence updates.
  if (targets) {
    let list = room.querySelector('[data-turn="' + turn + '"] .sf-pass');
    if (!list) {
      room.innerHTML =
        '<div class="panel sf" data-turn="' +
        turn +
        '"><h2>Pass to…</h2><div class="sf-pass"></div></div>';
      if (managesRoom) controls(room.firstChild, end, send);
      list = room.querySelector(".sf-pass");
      // Set once so the buttons never resize under a finger.
      list.classList.toggle("sf-few", targets.length < 5);
    }
    for (const b of list.children) {
      const eligible = targets.includes(Number(b.dataset.to));
      b.disabled = !eligible;
      b.style.visibility = eligible ? "visible" : "hidden";
    }
    for (const to of targets) {
      if (list.querySelector('[data-to="' + to + '"]')) continue;
      const b = document.createElement("button");
      b.dataset.to = to;
      b.textContent = players[to].name;
      if (list.classList.contains("sf-few")) {
        const lives = players[to].score;
        b.dataset.lives = "♥".repeat(lives);
        b.setAttribute("aria-label", `${players[to].name}, ${lives} ${lives === 1 ? "life" : "lives"} left`);
      }
      b.onclick = () => send({ type: "pass", turn, to });
      const vacant = list.querySelector(":disabled");
      if (vacant) vacant.replaceWith(b);
      else list.append(b);
    }
    return;
  }
  const previous = (
    room.querySelector(".sf-seats .sf-bomb") ?? room.querySelector(".sf-active")
  )?.getBoundingClientRect();
  // The host keeps focus until the reset button changes meaning at the end.
  const focused =
    managesRoom &&
    phase !== "survivor" &&
    room.contains(document.activeElement) &&
    document.activeElement.id;
  room.innerHTML =
    '<div class="panel sf' +
    (passed ? " sf-passed" : "") +
    '" data-turn="' +
    turn +
    '"></div>';
  const panel = room.firstChild;
  if (task) {
    play(panel, task, (answer) => send({ type: "solve", turn, answer }));
    if (managesRoom) controls(panel, end, send);
    return;
  }
  const star = end ? g.winner : holder;
  const mine = star === me;
  const headline = g.paused
    ? "Paused"
    : (mine ? "You" : name(star)) +
      (end
        ? mine
          ? " win!"
          : " wins!"
        : lit
          ? mine
            ? " have the bomb"
            : " has the bomb"
          : current.score
            ? " lost a life!"
            : mine
              ? "’re out!"
              : " is out!");
  // The TV shows the same tempo as its ticking, for muted or noisy rooms.
  const detail = g.paused
    ? "Waiting for players to reconnect"
    : host
      ? end
        ? "Last one standing"
        : lit
          ? ["", "The fuse is lit…", "Heating up!", "Any second now!"][g.tempo]
          : "Boom!"
      : end
        ? "Game over"
        : players[me].score
          ? "You have " + players[me].score + " of 3 lives"
          : "You’re out · Watch the finish!";
  if ((host || g.phonesOnly) && lit && !g.paused) panel.dataset.tempo = g.tempo;
  const icon = end ? bomb("sf-out-cold") : lit ? bomb() : scorch;
  // Most lives first. A blast starts from the order before it.
  const order = (lives) =>
    players.map((p, i) => i).sort((a, b) => lives[b] - lives[a]);
  const lives = players.map((p) => p.score);
  const blast = !lit && !end;
  const seat = (i) => {
    const p = players[i];
    const hit = blast && i === holder;
    const lost = 3 - p.score - (hit ? 1 : 0);
    return (
      '<div class="' +
      (i === star ? "sf-active" : p.score ? "" : "sf-out") +
      '">' +
      (i === star && lit ? icon : "") +
      "<span>" +
      name(i) +
      (i === me ? " (you)" : "") +
      (p.online ? "" : " · offline") +
      '</span><b data-lost="' +
      (p.score ? "♥".repeat(lost) : "") +
      '">' +
      ("♥".repeat(p.score) || "Out") +
      (hit && p.score ? '<em aria-hidden="true"></em>' : "") +
      "</b></div>"
    );
  };
  // Each heart in the headline, the one just lost still going out.
  const hearts =
    blast && !g.paused
      ? '<div class="sf-hearts" aria-hidden="true">' +
        [0, 1, 2]
          .map((n) => `<i class="${n < current.score ? "" : n === current.score ? "sf-dying" : "sf-gone"}">♥</i>`)
          .join("") +
        "</div>"
      : "";
  // The rope burns down when the caption changes. Redraws carry on from there.
  if (lit)
    panel.style.setProperty("--caption", since("tempo" + turn + g.tempo).slice(8));
  panel.innerHTML =
    '<div class="sf-hero">' +
    icon +
    "<div><small>SHORT FUSE · ROUND " +
    g.round +
    "</small><h2>" +
    headline +
    "</h2>" +
    hearts +
    "<p>" +
    detail +
    '</p></div></div><div class="sf-seats" style="--seats:' +
    (players.length < 5 ? players.length : players.length < 7 ? 3 : 4) +
    '">' +
    order(lives).map(seat).join("") +
    "</div>";
  if (!host && !end && !players[me].score) {
    const label = document.createElement("label");
    label.textContent = "Predict the winner ";
    const select = document.createElement("select");
    select.add(new Option("Pick a survivor", ""));
    players.forEach((p, i) => {
      if (p.score) select.add(new Option(p.name, String(i)));
    });
    select.value = prediction ?? "";
    select.onchange = () => prediction = select.value;
    label.append(select);
    panel.append(label);
  }
  if (end && prediction) {
    const verdict = document.createElement("p");
    verdict.textContent = Number(prediction) === g.winner ? "You called it!" : "You backed " + players[Number(prediction)].name;
    panel.append(verdict);
  }
  if (managesRoom) controls(panel, end, send);
  if (blast) {
    const before = [...lives];
    before[holder]++;
    drop(panel.querySelector(".sf-seats"), order(before), order(lives));
  }
  if (!managesRoom) return;
  if (focused)
    document.getElementById(focused)?.focus({ preventScroll: true });
  if (lastTurn !== turn) {
    if (!lit) tone(true);
    const carried = panel.querySelector(".sf-seats .sf-bomb");
    if (carried && previous && passed)
      requestAnimationFrame(() => {
        const now = carried.getBoundingClientRect();
        const x = previous.x - now.x,
          y = previous.y - now.y;
        if (!now.width || (!x && !y)) return;
        // Tossed, so it can be followed across a full room.
        carried.animate(
          [
            { transform: `translate(${x}px,${y}px) rotate(-200deg)`, easing: "ease-out" },
            { transform: `translate(${x / 2}px,${y / 2 - now.height * 1.6}px) rotate(-100deg) scale(1.7)`, easing: "ease-in" },
            { transform: "none" },
          ],
          380,
        );
      });
    lastTurn = turn;
  }
}
