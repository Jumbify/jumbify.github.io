import { frameLength, dunks, toys } from "./assets/party/pond.js";

// The relay stamps the sender from the authenticated socket. Never accept
// a seat, score, or destination supplied by a controller.
export function route(s, me, m) {
  if (s.phase !== "playing" || m.turn !== s.turn) return;
  const host = me === -1 || (s.phonesOnly && s.players[me]?.token === s.host);
  // Only the simulating phone can publish the ring and bot positions.
  if (host && s.phonesOnly && m.type === "arena") {
    if (
      Array.isArray(m.arena) &&
      m.arena.length === (s.duck ? frameLength(s.players.length) : 2 + 7 * s.players.length) &&
      m.arena.every((n) => Number.isFinite(n) && Math.abs(n) <= 10000)
    )
      return { broadcast: true, data: { arena: m.arena, turn: s.turn } };
    return;
  }
  if (host && (!Number.isInteger(m.to) || !s.players[m.to])) return;
  const to = host ? s.players[m.to].token : s.host;
  if (host && m.type === "cue" && ["ready", "go", "out"].includes(m.cue))
    return { to, data: { cue: m.cue, turn: s.turn } };
  // What one Odd Duck player's phone may know. Only that phone gets it.
  if (host && s.duck && m.type === "tell") {
    const most = [3, 2 ** toys.length - 1, dunks, 3];
    if (
      Array.isArray(m.tell) &&
      m.tell.length === most.length &&
      m.tell.every((n, i) => Number.isInteger(n) && n >= 0 && n <= most[i])
    )
      return { to, data: { tell: m.tell, turn: s.turn } };
    return;
  }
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
// Odd Duck: a point per rival dunked, two for finding every toy and one for
// being the last player left. The host reports what happened, not the points.
export const duckRounds = 5;
function scoreDucks(s, { how, winner, out }) {
  const seat = (n) => Number.isInteger(n) && n >= -1 && n < s.players.length;
  if (
    !["toys", "last", "time", "none"].includes(how) ||
    !seat(winner) ||
    !Array.isArray(out) ||
    out.length !== s.players.length ||
    !out.every((by, i) => seat(by) && by !== i) ||
    ["toys", "last"].includes(how) !== winner >= 0 ||
    (winner >= 0 && out[winner] >= 0)
  )
    return false;
  for (const by of out) if (by >= 0) s.players[by].score++;
  if (winner >= 0) s.players[winner].score += how === "toys" ? 2 : 1;
  s.winner = winner;
  s.recap = { how, out };
  const done = s.round >= duckRounds;
  s.phase = done ? "podium" : "break";
  s.until = done ? null : Date.now() + 8000;
  return true;
}
export function matchAction(s, m, connected) {
  if (m.turn !== s.turn) return false;
  if (m.type === "start" && s.phase === "lobby") {
    const active = s.players.filter((p) => connected(p.token));
    if (active.length < 2) return false;
    s.players = active;
    s.phase = "playing";
    s.round = 1;
  } else if (s.duck && m.type === "finish" && s.phase === "playing") {
    if (!scoreDucks(s, m)) return false;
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
