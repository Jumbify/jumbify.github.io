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
    panel.append(group);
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

export function pinReveal(g, escape) {
  const lanes = g.players
    .map((p, i) => {
      if (i === g.guide) return "";
      const n = g.guesses[i];
      const mark =
        n == null ? "" : `<span class="pin-mark" style="left:${n}%"></span>`;
      return `<div class="pin-lane" style="--seat:${colors[i]};--entry:${i * 105}ms">
      <b>${escape(p.name)}</b>
      <div class="pin-track"><div class="pin-zones"></div>${mark}</div>
      <span>${n == null ? "Miss" : n + "%"}</span>
    </div>`;
    })
    .join("");
  return `<div class="pin-scale pin-board" style="--pos:${g.target}%">
    <div class="poles"><span>0 · ${escape(g.ends[0])}</span><span>${escape(g.ends[1])} · 100</span></div>
    ${lanes}
    <output>Target · <b>${g.target}%</b></output>
    <div class="pin-key"><span>±5 · +3</span><span>±10 · +2</span><span>±20 · +1</span></div>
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
    chip.style.color = colors[i];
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
