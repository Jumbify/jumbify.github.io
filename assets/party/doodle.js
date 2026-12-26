export function rank(players, player) {
  return 1 + players.filter((p) => p.score > player.score).length;
}

export function recordTurn(players, artist, guesser, points, elapsed) {
  for (const p of players) {
    p.stats ??= {};
    p.stats.before = rank(players, p);
    p.stats.gain = p === artist ? points / 2 : p === guesser ? points : 0;
  }
  artist.stats.art = (artist.stats.art || 0) + points / 2;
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
  best("Best Artist", "art", (n) => n + " drawing pts");
  best("Fastest Guesser", "time", (n) => (n / 1000).toFixed(2) + "s", Math.min);
  best(
    "Biggest Comeback",
    "climb",
    (n) => "+" + n + (n === 1 ? " place" : " places"),
  );
  return results;
}
