// Motion shared by every game. docs/party-themes.md explains how to theme it.
//
// A room redraws whenever anything changes, so nothing here starts from zero
// on a redraw. Each beat remembers when it began and is given that age as a
// negative delay: redraws carry on mid-beat, and a reload shows the result.
const seats = [
  "#a62956", "#2351c1", "#007659", "#a64107", "#6032c6", "#006891",
  "#9a290c", "#6b6413", "#af207d", "#36387f", "#047575", "#70421e",
  "#8a1f7a", "#1f6f2a", "#8f3a3a", "#3d5a80",
];
export const seat = (i) => `--seat:${seats[i % seats.length]}`;

let current, began, opening, base, displayed;
let seen = new Map();

// Call first in every render. What a scene opens with isn't news. What turns
// up in it later is.
export function scene(id, players, lobby) {
  opening = id !== current;
  if (!opening) return;
  const scores = players.map((p) => p.score);
  if (lobby) base = scores.map(() => 0);
  else if (displayed) base = displayed;
  // A reload can land between two standings, so wait for the next one.
  else if (current === undefined)
    base = scores.some(Boolean) ? null : scores;
  displayed = null;
  began = current === undefined ? -Infinity : performance.now();
  current = id;
  seen = new Map();
}
export function leave() {
  current = base = displayed = undefined;
}
// Milliseconds since the scene began, or since something turned up in it.
export function age(id) {
  let from = began;
  if (id != null) {
    if (!seen.has(id)) seen.set(id, opening ? -Infinity : performance.now());
    from = seen.get(id);
  }
  return Math.min(performance.now() - from, 60000);
}
export const since = (id) => `--since:-${Math.round(age(id))}ms`;

// Points won since the standings were last on screen.
export function gains(players) {
  displayed ??= players.map((p) => p.score);
  return players.map((p, i) => (base ? Math.max(0, p.score - (base[i] ?? 0)) : 0));
}

// Call last in every render. New screens inherit --since, so any CSS
// animation inside one can use it as its delay.
export function settle(room) {
  for (const screen of room.children)
    if (!screen.style.getPropertyValue("--since"))
      screen.style.setProperty("--since", `-${Math.round(age())}ms`);
}

// Replays the game's backdrop, and its wipe if it has one.
export function change(wipes = true) {
  const backdrop = document.querySelector(".backdrop");
  backdrop?.replaceWith(backdrop.cloneNode(true));
  document.querySelector(".wipe")?.remove();
  if (!wipes) return;
  const wipe = document.createElement("div");
  wipe.className = "wipe";
  wipe.setAttribute("aria-hidden", "true");
  document.body.append(wipe);
  const running = wipe.getAnimations();
  if (!running.length) return wipe.remove();
  Promise.allSettled(running.map((a) => a.finished)).then(() => wipe.remove());
}

// Counts each total up, then slides the rows from the old order to the new.
// Rows are in ranked order, with ties in seat order, and hold <i>rank</i> and
// <b>total</b>. Elapsed is negative until the standings may be shown.
export function tally(list, players, won, elapsed = age()) {
  if (elapsed >= 1200 || !won.some(Boolean)) return;
  // Building the screen takes a moment. Start on the old scores.
  if (elapsed > 0 && elapsed < 50) elapsed = 0;
  const before = players.map((p, i) => p.score - won[i]);
  const order = (scores) =>
    players.map((p, i) => i).sort((a, b) => scores[b] - scores[a]);
  const previous = order(before);
  const rows = [...list.children];
  // Some screens stay up while messages arrive.
  if (rows[0].dataset.tally) return;
  rows[0].dataset.tally = "on";
  const spots = rows.map((row) => [row.offsetLeft, row.offsetTop]);
  const start = performance.now() - elapsed;
  order(players.map((p) => p.score)).forEach((i, at) => {
    const row = rows[at];
    const from = spots[previous.indexOf(i)];
    // Percentages stay right when the TV picks a new type size.
    const x = ((from[0] - spots[at][0]) / row.offsetWidth) * 100;
    const y = ((from[1] - spots[at][1]) / row.offsetHeight) * 100;
    if (x || y)
      row.animate(
        [{ transform: `translate(${x}%, ${y}%)` }, { transform: "none" }],
        {
          id: "rerank",
          delay: 600,
          duration: 440,
          fill: "backwards",
          easing: "cubic-bezier(.25,.85,.35,1.12)",
        },
      ).currentTime = elapsed;
    const rank = (scores) => 1 + scores.filter((n) => n > scores[i]).length;
    const old = rank(before);
    const place = row.querySelector("i");
    const final = place.textContent;
    const moved = String(old) !== final;
    if (!won[i] && !moved) return;
    const total = row.querySelector("b");
    // Reserve the final width so the name doesn't rewrap as digits appear.
    total.style.minWidth = total.textContent.length + "ch";
    row.classList.add("tally");
    row.style.setProperty("--tally", -Math.round(elapsed) + "ms");
    if (moved) place.textContent = old;
    function count(time) {
      if (!row.isConnected) return;
      const now = time - start;
      const left = Math.min(1, Math.max(0, 1 - now / 600));
      if (won[i])
        total.textContent = players[i].score - Math.round(won[i] * left ** 2);
      if (moved && now >= 800) place.textContent = final;
      if (now < (moved ? 800 : 600)) requestAnimationFrame(count);
    }
    count(start + elapsed);
  });
}
