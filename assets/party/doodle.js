export function rank(players, player) {
  return 1 + players.filter((p) => p.score > player.score).length;
}

export function artistPoints(points) {
  return points * 0.75;
}

export function comebackBonus(players, player, artist = false) {
  const gap = Math.max(...players.map((p) => p.score)) - player.score;
  return Math.min(artist ? 75 : 100, 25 * Math.floor(gap / 150));
}

export function recordTurn(players, artist, guesser, points, elapsed) {
  const drawing = artistPoints(points);
  for (const p of players) {
    p.stats ??= {};
    p.stats.before = rank(players, p);
    const base = p === artist ? drawing : p === guesser ? points : 0;
    p.stats.bonus = base ? comebackBonus(players, p, p === artist) : 0;
    p.stats.gain = base + p.stats.bonus;
  }
  artist.stats.art = (artist.stats.art || 0) + drawing;
  if (elapsed != null)
    guesser.stats.time = Math.min(guesser.stats.time ?? Infinity, elapsed);
  for (const p of players) p.score += p.stats.gain;
  for (const p of players) {
    const stats = p.stats;
    const now = rank(players, p);
    stats.move = stats.before - now;
    stats.worst = Math.max(stats.worst || 1, stats.before, now);
    stats.climb = Math.max(stats.climb || 0, stats.worst - now);
  }
}

export function awards(players) {
  const results = [];
  function best(title, key, format, compare = Math.max) {
    const eligible = players.filter(
      (p) => p.stats?.[key] != null && (key === "time" || p.stats[key] > 0),
    );
    if (!eligible.length) return;
    const value = compare(...eligible.map((p) => p.stats[key]));
    results.push({
      title,
      detail: format(value),
      names: eligible.filter((p) => p.stats[key] === value).map((p) => p.name),
    });
  }
  best("Crowd Favorite", "cheers", n => n + (n === 1 ? " cheer" : " cheers"));
  best("Best Artist", "art", (n) => n + " drawing pts");
  best("Fastest Guesser", "time", (n) => (n / 1000).toFixed(2) + "s", Math.min);
  best(
    "Biggest Comeback",
    "climb",
    (n) => "+" + n + (n === 1 ? " place" : " places"),
  );
  return results;
}

export const cheers = [
  ["👏", "Applause"],
  ["😂", "Too funny"],
  ["🔥", "On fire"],
  ["💜", "Love it"],
];

export function addCheer(state, seat, message) {
  if (
    state.phase !== "reveal" ||
    message.round !== state.round ||
    message.turn !== state.turn ||
    !state.players[seat] ||
    !Number.isInteger(message.choice) ||
    !cheers[message.choice] ||
    state.cheers?.[seat] != null
  )
    return false;
  state.cheers ??= {};
  state.cheers[seat] = message.choice;
  const artist = state.players[state.turn];
  if (artist && seat !== state.turn) {
    artist.stats ??= {};
    artist.stats.cheers = (artist.stats.cheers ?? 0) + 1;
  }
  return true;
}

// Strokes are stored in an 800 by 600 space. The bitmap matches the pixels the
// board covers, so lines stay sharp at any size. Resizing clears the picture.
export function fitBoard(canvas) {
  const width = Math.min(4000, Math.round(canvas.clientWidth * devicePixelRatio));
  if (!width || width === canvas.width) return false;
  canvas.width = width;
  canvas.height = Math.round(width * 0.75);
  canvas
    .getContext("2d")
    .setTransform(canvas.width / 800, 0, 0, canvas.height / 600, 0, 0);
  return true;
}
