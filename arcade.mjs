// The relay stamps the sender from the authenticated socket. Never accept
// a seat, score, or destination supplied by a controller.
export function route(s, me, m) {
  if (s.phase !== "playing" || m.turn !== s.turn) return;
  const host = me === -1 || (s.phonesOnly && s.players[me]?.token === s.host);
  // Only the simulating phone can publish the ring and bot positions.
  if (host && s.phonesOnly && m.type === "arena") {
    if (
      Array.isArray(m.arena) &&
      m.arena.length === 2 + 7 * s.players.length &&
      m.arena.every((n) => Number.isFinite(n) && Math.abs(n) <= 10000)
    )
      return { broadcast: true, data: { arena: m.arena, turn: s.turn } };
    return;
  }
  if (host && (!Number.isInteger(m.to) || !s.players[m.to])) return;
  const to = host ? s.players[m.to].token : s.host;
  if (host && m.type === "cue" && ["ready", "go", "out"].includes(m.cue))
    return { to, data: { cue: m.cue, turn: s.turn } };
  if (m.type === "rtc" && typeof m.sdp === "string" && m.sdp.length <= 12000) {
    return { to, data: { rtc: true, from: me, sdp: m.sdp, turn: s.turn } };
  }
  if (
    !host &&
    m.type === "pad" &&
    Array.isArray(m.frame) &&
    m.frame.length === 4 &&
    m.frame.every(Number.isFinite)
  )
    return { to, data: { pad: true, from: me, frame: m.frame, turn: s.turn } };
}
export function matchAction(s, m, connected) {
  if (m.turn !== s.turn) return false;
  if (m.type === "start" && s.phase === "lobby") {
    const active = s.players.filter((p) => connected(p.token));
    if (active.length < 2) return false;
    s.players = active;
    s.phase = "playing";
    s.round = 1;
  } else if (m.type === "finish" && s.phase === "playing") {
    if (
      !Number.isInteger(m.winner) ||
      m.winner < -1 ||
      m.winner >= s.players.length
    )
      return false;
    s.winner = m.winner;
    if (s.winner >= 0) s.players[s.winner].score++;
    const done = s.round >= 7 || s.players.some((p) => p.score >= 3);
    s.phase = done ? "podium" : "break";
    s.until = done ? null : Date.now() + 4000;
  } else if (m.type === "reset" && s.phase !== "lobby") {
    s.phase = "lobby";
    s.until = null;
    s.players = s.players.filter((p) => connected(p.token));
    for (const p of s.players) p.score = 0;
  } else return false;
  s.turn++;
  return true;
}
