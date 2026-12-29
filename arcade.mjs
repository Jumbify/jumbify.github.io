import { events, rushLength } from "./assets/party/rush.js";
import { frameLength, looks, tellMost } from "./assets/party/pond.js";

// The relay stamps the sender from the authenticated socket. Never accept
// a seat, score, or destination supplied by a controller.
export function route(s, me, m) {
  if (s.phase !== "playing" || m.turn !== s.turn) return;
  const host = me === -1 || (s.phonesOnly && s.players[me]?.token === s.host);
  // Only the simulating phone can publish the ring and bot positions.
  if (host && s.phonesOnly && m.type === "arena") {
    if (
      Array.isArray(m.arena) &&
      m.arena.length === (s.rush ? rushLength(s.players.length) : s.duck ? frameLength(s.players.length) : 2 + 7 * s.players.length) &&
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
    if (
      Array.isArray(m.tell) &&
      m.tell.length === tellMost.length &&
      m.tell.every((n, i) => Number.isInteger(n) && n >= 0 && n <= tellMost[i])
    )
      return { to, data: { tell: m.tell, turn: s.turn } };
    return;
  }
  // The frozen pool, for picking a duck. It includes that player's own duck.
  if (host && s.duck && m.type === "ask") {
    if (
      Array.isArray(m.ask) &&
      m.ask.length < 160 &&
      m.ask.every((n) => Number.isInteger(n) && Math.abs(n) <= 2000)
    )
      return { to, data: { ask: m.ask, turn: s.turn } };
    return;
  }
  if (!host && s.duck && m.type === "guess") {
    if (Number.isInteger(m.pick) && m.pick >= -1 && m.pick < 60)
      return { to, data: { guess: true, from: me, pick: m.pick, turn: s.turn } };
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
// Odd Duck: a point per task, two per player you name, one off for naming the
// crowd, and two for never being named. The host reports what happened, not
// the points.
export const duckRounds = 3;
function scoreDucks(s, { tasks, hits, wrong }) {
  const n = s.players.length;
  const count = (list) =>
    Array.isArray(list) && list.length === n && list.every((x) => Number.isInteger(x) && x >= 0 && x <= looks);
  if (
    !count(tasks) ||
    !count(wrong) ||
    !Array.isArray(hits) ||
    hits.length !== n ||
    !hits.every(
      (list, i) =>
        Array.isArray(list) &&
        list.length + wrong[i] <= looks &&
        new Set(list).size === list.length &&
        list.every((k) => Number.isInteger(k) && k >= 0 && k < n && k !== i),
    )
  )
    return false;
  const found = new Set(hits.flat());
  const absent = s.players.flatMap((p, i) => p.away ? [i] : []);
  const points = s.players.map((_, i) => tasks[i] + 2 * hits[i].length - wrong[i] +
    (found.has(i) || absent.includes(i) ? 0 : 2));
  s.players.forEach((p, i) => (p.score = Math.max(0, p.score + points[i])));
  const best = Math.max(...points);
  s.winner = points.filter((p) => p === best).length === 1 ? points.indexOf(best) : -1;
  s.recap = { tasks, hits, wrong };
  if (absent.length) s.recap.absent = absent;
  const done = s.round >= duckRounds;
  s.phase = done ? "podium" : "break";
  s.until = done ? null : Date.now() + 9000;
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
    delete s.tiebreak;
    s.hostHidden = false;
    s.arcadeId = crypto.randomUUID();
    if (s.rush) {
      s.order = events.map((_, i) => i + 1);
      for (let i = s.order.length - 1; i > 1; i--) {
        const j = 1 + Math.floor(Math.random() * i);
        [s.order[i], s.order[j]] = [s.order[j], s.order[i]];
      }
    }
  } else if (s.rush && m.type === "finish" && s.phase === "playing") {
    const scores = m.scores;
    if (
      !Array.isArray(scores) ||
      scores.length !== s.players.length ||
      !scores.every((n) => Number.isInteger(n) && n >= 0 && n <= 120)
    )
      return false;
    const mail = (s.order?.[s.round - 1] ?? s.round) === 5;
    const times = mail ? m.delivered : null;
    if (
      times != null &&
      (!Array.isArray(times) ||
        times.length !== scores.length ||
        !times.every((t) => Number.isInteger(t) && t >= 0 && t <= 20010))
    )
      return false;
    // Competition ranks skip occupied places after a tie. Only players
    // present at the buzzer compete, even during the room reconnect grace.
    const eligible = scores.map(
      (n, i) => n > 0 && !s.players[i].away && (!connected || connected(s.players[i].token)),
    );
    const ranks = scores.map((n, i) =>
      eligible[i]
        ? 1 +
          scores.filter(
            (other, j) => eligible[j] && (other > n || (other === n && times && times[j] < times[i])),
          ).length
        : 0,
    );
    const multiplier = s.round === events.length ? 2 : 1;
    const awards = ranks.map((rank) => (rank ? Math.max(0, 4 - rank) * multiplier : 0));
    const winners = ranks.flatMap((rank, i) => (rank === 1 ? [i] : []));
    s.players.forEach((p, i) => (p.score += awards[i]));
    s.recap = { scores, winners, awards, ranks, times };
    s.phase = s.round === events.length ? "podium" : "break";
    s.until = s.phase === "break" ? Date.now() + 5000 : null;
  } else if (s.duck && m.type === "finish" && s.phase === "playing") {
    if (!scoreDucks(s, m)) return false;
  } else if (m.type === "finish" && s.phase === "playing") {
    if (
      !Number.isInteger(m.winner) ||
      m.winner < -1 ||
      m.winner >= s.players.length
    )
      return false;
    if (s.tiebreak && m.winner >= 0 && !s.tiebreak.includes(m.winner)) return false;
    s.winner = m.winner;
    if (s.winner >= 0) s.players[s.winner].score++;
    const high = Math.max(...s.players.map(p => p.score));
    const leaders = s.players.flatMap((p, i) => p.score === high ? [i] : []);
    // A single overtime round keeps all-idle rooms from looping forever.
    if (s.round === 7 && leaders.length > 1) s.tiebreak = leaders;
    const done = s.round > 7 || (s.round === 7 && !s.tiebreak) || high >= 3;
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
