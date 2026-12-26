const colors = ["Red", "Blue", "Green", "Gold", "Pink", "Purple"];
const shapes = ["●", "▲", "■", "★", "◆", "♥"];
const inks = ["#ff5353", "#55acff", "#5be884", "#ffda36", "#ff86c9", "#bd90ff"];
let audio,
  timer,
  muted = false,
  lastTurn;
export function unlockFuse() {
  if (!window.AudioContext) return;
  try {
    audio ??= new AudioContext();
    audio.resume().catch(() => {});
  } catch {}
}
export function stopFuse() {
  clearInterval(timer);
  lastTurn = undefined;
}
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
    if (kind === "numbers")
      keys.forEach((b, i) => (b.disabled = labels[i] <= progress));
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

export function renderFuse(room, g, send, escape) {
  const { players, me, host, phase, turn, holder, targets, task } = g;
  const lit = phase === "lit",
    end = phase === "survivor";
  const name = (i) => escape(players[i].name);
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
    room.querySelector(".sf-seats img") ?? room.querySelector(".sf-active")
  )?.getBoundingClientRect();
  // Tempo and presence updates must not replay the entrance. The host keeps
  // focus until the reset button changes meaning at the end.
  const fresh = room.querySelector(".sf")?.dataset.turn !== String(turn);
  const focused =
    host &&
    phase !== "survivor" &&
    room.contains(document.activeElement) &&
    document.activeElement.id;
  room.innerHTML =
    '<div class="panel sf' +
    (fresh ? " sf-fresh" : "") +
    '" data-turn="' +
    turn +
    '"></div>';
  const panel = room.firstChild;
  if (task)
    return play(panel, task, (answer) => send({ type: "solve", turn, answer }));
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
  if (host && lit && !g.paused) panel.dataset.tempo = g.tempo;
  const icon = end
    ? '<i aria-hidden="true">🏆</i>'
    : lit
      ? '<img src="/assets/party/fuse.svg" alt="">'
      : '<i aria-hidden="true">💥</i>';
  panel.innerHTML =
    '<div class="sf-hero">' +
    icon +
    "<div><small>SHORT FUSE · ROUND " +
    g.round +
    "</small><h2>" +
    headline +
    "</h2><p>" +
    detail +
    '</p></div></div><div class="sf-seats" style="--seats:' +
    (players.length < 5 ? players.length : players.length < 7 ? 3 : 4) +
    '">' +
    players
      .map(
        (p, i) =>
          '<div class="' +
          (i === star ? "sf-active" : p.score ? "" : "sf-out") +
          '">' +
          (i === star ? icon : "") +
          "<span>" +
          name(i) +
          (i === me ? " (you)" : "") +
          (p.online ? "" : " · offline") +
          '</span><b data-lost="' +
          (p.score ? "♥".repeat(3 - p.score) : "") +
          '">' +
          ("♥".repeat(p.score) || "Out") +
          "</b></div>",
      )
      .join("") +
    "</div>" +
    (host
      ? '<div class="sf-controls"><button id="reset"' +
        (end ? ">Play again" : ' class="quiet">Back to lobby') +
        '</button><button id="sf-audio" class="quiet"></button></div>'
      : "");
  if (!host) return;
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
  if (focused)
    document.getElementById(focused)?.focus({ preventScroll: true });
  clearInterval(timer);
  if (lit && !g.paused)
    timer = setInterval(() => tone(), [0, 850, 440, 205][g.tempo]);
  if (lastTurn !== turn) {
    if (!lit) tone(true);
    const bomb = panel.querySelector(".sf-seats img");
    if (
      bomb &&
      previous &&
      !matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      requestAnimationFrame(() => {
        const now = bomb.getBoundingClientRect();
        bomb.animate(
          [
            {
              transform:
                "translate(" +
                (previous.x - now.x) +
                "px," +
                (previous.y - now.y) +
                "px) rotate(-180deg)",
            },
            { transform: "none" },
          ],
          300,
        );
      });
    lastTurn = turn;
  }
}
