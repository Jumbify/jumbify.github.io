export function pinTimers(phase) {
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

const colors = [
  "#a62956",
  "#2351c1",
  "#007659",
  "#a64107",
  "#6032c6",
  "#006891",
  "#9a290c",
  "#6b6413",
  "#af207d",
  "#36387f",
  "#047575",
  "#70421e",
];

export function pinPoles(ends, escape) {
  return `<div class="poles"><span>${escape(ends[0])}<em>0</em></span><span>${escape(ends[1])}<em>100</em></span></div>`;
}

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
          ? `You guessed ${guess}, ${away} away`
          : `You guessed ${guess}. Bullseye!`;
  return `<div class="pin-you"><b class="${g.points[g.me] ? "" : "zero"}">+${g.points[g.me]}</b><span>${text}</span></div>`;
}

export function pinGuess() {
  return `<div class="pin-adjust">
    <button type="button" data-step="-1" aria-label="Decrease guess by one">−</button>
    <output for="dial">Your guess <b>50</b></output>
    <button type="button" data-step="1" aria-label="Increase guess by one">+</button>
  </div>`;
}

export function bindGuess(room, send) {
  const dial = room.querySelector("#dial");
  const lock = room.querySelector("#lockPin");
  const steps = room.querySelectorAll("[data-step]");
  const update = () => {
    room.querySelector("output b").textContent = dial.value;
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
  dial.oninput = update;
  update();
  lock.onclick = () => send({ type: "submit", value: dial.valueAsNumber });
}

export function pinReveal(g, escape) {
  const distance = Math.min(
    ...Object.values(g.guesses).map((n) => Math.abs(n - g.target)),
  );
  const closest = g.players.filter(
    (p, i) => Math.abs(g.guesses[i] - g.target) === distance,
  );
  const highlight =
    closest.length === 1
      ? escape(closest[0].name)
      : closest.length + " players";
  const callout = !closest.length
    ? "No guesses this round"
    : distance === 0
      ? "Bullseye! · " + highlight
      : "Closest · " + highlight + " · " + distance + " away";
  const lanes = g.players
    .map((p, i) => {
      if (i === g.guide) return "";
      const n = g.guesses[i];
      const mark =
        n == null ? "" : `<span class="pin-mark" style="left:${n}%"></span>`;
      return `<div class="pin-lane ${distance <= 20 && closest.includes(p) ? "best" : ""}" style="--seat:${colors[i]};--entry:${i * 105}ms">
      <b>${escape(p.name)}</b>
      <div class="pin-track">${mark}</div>
      <span>${n ?? "Miss"}</span>
    </div>`;
    })
    .join("");
  return `<div class="pin-scale pin-board" style="--pos:${g.target}%">
    ${pinPoles(g.ends, escape)}
    <div class="pin-field">
      <div class="pin-band"><div class="pin-zones"></div><output class="pin-flag">Target <b>${g.target}</b></output></div>
      ${lanes}
    </div>
    <div class="pin-foot">
      <div class="pin-highlight">${callout}</div>
      <div class="pin-key"><span>Within 5 · +3</span><span>10 · +2</span><span>20 · +1</span></div>
    </div>
  </div>`;
}

// Replay only the remaining beats on reconnect. A score change must not
// give away the target before the last marker has landed.
export function playReveal(room, g) {
  const panel = room.querySelector(".round");
  const motion = !matchMedia("(prefers-reduced-motion: reduce)").matches;
  const elapsed = g.elapsed;
  const target = 1250 + g.players.length * 105;
  const scores = target + 950;
  if (motion) {
    panel.classList.add("pin-stage");
    panel.style.setProperty("--elapsed", elapsed + "ms");
    panel.style.setProperty("--target", target + "ms");
    panel.style.setProperty("--scores", scores + "ms");
  }
  const order = g.players
    .map((p, i) => i)
    .sort((a, b) => g.players[b].score - g.players[a].score);
  room.querySelectorAll(".standings b").forEach((total, index) => {
    const i = order[index];
    const gain = g.points[i];
    const chip = document.createElement("em");
    chip.className = "pin-gain";
    chip.style.setProperty("--seat", colors[i]);
    chip.textContent = "+" + gain;
    total.before(chip);
    if (!motion || !gain) return;
    const start = performance.now() + scores - elapsed;
    const count = () => {
      if (!total.isConnected) return;
      const progress = Math.max(
        0,
        Math.min(1, (performance.now() - start) / 650),
      );
      total.textContent =
        g.players[i].score - gain + Math.floor(progress * gain);
      if (progress < 1) requestAnimationFrame(count);
    };
    count();
  });
}
