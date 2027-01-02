import { paceView } from "./pace.mjs";
import * as coup from "./coup.mjs";
import * as agent from "./agent.mjs";
import * as pinpoint from "./pinpoint.mjs";
import { advance as advanceSignal } from "./signal.mjs";
import * as punch from "./punch.mjs";
import * as bluff from "./bluff.mjs";
import * as social from "./social.mjs";

export const modes = {
  coup: { engine: coup, min: 5, max: 10, rounds: 1 },
  agent: { engine: agent, min: 4, max: 12, rounds: 3 },
  pinpoint: { engine: pinpoint, max: 12 },
  likely: { engine: social, max: 16, rounds: 8 },
  punch: { engine: punch, max: 10, rounds: 3 },
  meld: { engine: social, max: 12, rounds: 6 },
  bluff: { engine: bluff, max: 12, rounds: 5 },
};
export function roundView(s, players, me) {
  const { mode, phase, round, rounds, turn } = s;
  const canConfigure = me === -1 || (s.phonesOnly && s.players[me]?.token === s.host);
  const details =
    phase !== "lobby"
      ? modes[mode].engine.view(s, me)
      : mode === "likely" && canConfigure
        ? {
            packs: [...Object.keys(social.packs), "Custom"],
            pack: s.pack,
            custom: s.custom,
          }
        : {};
  if (mode === "pinpoint" && phase === "lobby" && canConfigure) {
    details.packs = Object.keys(pinpoint.packs);
    details.pack = s.pinPack ?? "Classic";
    details.cycles = s.cycles ?? 1;
  }
  // Round-by-round score changes would expose individual votes.
  if (mode === "likely" && !(phase === "report" && round === rounds && rounds > 1))
    players = players.map((p) => ({ ...p, score: 0 }));
  // The TV shows who has answered. Punchline and Bluff Bowl votes stay
  // anonymous, since a locked seat there would give away an author.
  const open =
    mode === "pinpoint"
      ? phase === "vote"
      : phase === "write" || (mode === "likely" && phase === "vote");
  if (me === -1 && open && mode !== "agent")
    details.done = players.map((_, i) => modes[mode].engine.view(s, i).locked);
  return {
    ...details,
    mode,
    phase,
    round,
    rounds,
    turn,
    players,
    me,
    min: modes[mode].min ?? 3,
    max: modes[mode].max,
    host: me === -1,
    ...paceView(s, me),
  };
}
export function timeout(s) {
  modes[s.mode].engine.advance(s);
  s.turn++;
}
export function act(s, me, m, connected) {
  // A confirmation dialog can outlive a turn, but never reset a later match.
  if (me === -1 && m.type === "reset" && s.mode === "coup" && m.started != null) {
    if (m.started !== s.coup?.started) return false;
  } else if (s.turn !== m.turn) return false;
  const { engine, rounds } = modes[s.mode];
  if (me === -1) {
    if (m.type === "settings" && s.mode === "pinpoint" && s.phase === "lobby")
      return pinpoint.settings(s, m);
    if (m.type === "settings" && s.mode === "likely" && s.phase === "lobby") {
      if (m.pack === "Custom") {
        if (
          !Array.isArray(m.words) ||
          !m.words.length ||
          m.words.length > 12 ||
          !m.words.every(
            (w) => typeof w === "string" && w.trim() && w.length <= 100,
          )
        )
          return false;
        s.custom = [...new Set(m.words.map((w) => w.trim()))];
      } else if (
        typeof m.pack !== "string" ||
        !Object.hasOwn(social.packs, m.pack)
      )
        return false;
      s.pack = m.pack;
      s.used = [];
      return true;
    }
    if (m.type === "reset" && s.phase !== "lobby") {
      if (s.mode === "coup") delete s.coup;
      s.phase = "lobby";
      s.until = null;
      s.round = 1;
      s.players = s.players.filter(connected);
      for (const p of s.players) p.score = 0;
    } else if (m.type === "start" && s.phase === "lobby") {
      const active = s.players.filter(connected);
      if (active.length < (modes[s.mode].min ?? 3)) return false;
      s.players = active;
      s.rounds =
        s.pack === "Custom" ? Math.min(rounds, s.custom.length) : rounds;
      engine.start(s, connected);
    } else if (
      m.type === "next" &&
      !(s.mode === "pinpoint" && s.until != null) &&
      s.phase === "report" &&
      s.round < s.rounds
    ) {
      if (["agent", "punch"].includes(s.mode) && s.players.filter(connected).length < (modes[s.mode].min ?? 3))
        return false;
      s.round++;
      engine.start(s, connected);
    } else return false;
    s.turn++;
    return true;
  }
  const open = s.mode === "coup" || (s.until == null ? !!s.wait : Date.now() < s.until);
  if (m.type === "draft" && s.mode === "punch" && open)
    return punch.draft(s, me, m.value);
  if (
    m.type !== "submit" ||
    (s.mode !== "coup" && !["write", "vote"].includes(s.phase)) ||
    !open
  )
    return false;
  const before = s.phase;
  if (!engine.submit(s, me, m.value)) return false;
  if (before !== s.phase) s.turn++;
  return true;
}

// Preserve seat indices for returning players. Only close a phase early
// when every outstanding action belongs to a disconnected phone.
export function skipAbsent(s) {
  if (!s.players.some((p) => p.away) || !s.players.some((p) => !p.away)) return;
  if (s.signal) {
    if (!["clues", "vote"].includes(s.phase)) return;
    const entries = s.phase === "clues" ? s.clues : s.ballots;
    if (s.players.every((p, i) => p.away || i in entries)) advanceSignal(s);
  } else if (s.mode) {
    if (s.mode === "agent" && ["write", "vote"].includes(s.phase) && s.players[s.agent.spy].away)
      return timeout(s);
    for (let n = 0; n < 2 && ["write", "vote"].includes(s.phase); n++) {
      if (
        !s.players.every(
          (p, i) => p.away || modes[s.mode].engine.view(s, i).locked,
        )
      )
        break;
      timeout(s);
    }
  } else if (["pick", "draw"].includes(s.phase) && s.players[s.turn]?.away)
    return true;
}
