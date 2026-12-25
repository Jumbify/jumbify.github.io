import * as punch from "./punch.mjs";
import * as bluff from "./bluff.mjs";
import * as social from "./social.mjs";

export const modes = {
  likely: { engine: social, max: 16, rounds: 8 },
  punch: { engine: punch, max: 10, rounds: 2 },
  meld: { engine: social, max: 12, rounds: 6 },
  bluff: { engine: bluff, max: 12, rounds: 5 },
};
export function roundView(s, players, me) {
  const { mode, phase, round, rounds, turn } = s;
  const details =
    phase !== "lobby"
      ? modes[mode].engine.view(s, me)
      : mode === "likely" && me === -1
        ? {
            packs: [...Object.keys(social.packs), "Custom"],
            pack: s.pack,
            custom: s.custom,
          }
        : {};
  // Round-by-round score changes would expose individual votes.
  if (mode === "likely" && !(phase === "report" && round === rounds))
    players = players.map((p) => ({ ...p, score: 0 }));
  return {
    ...details,
    mode,
    phase,
    round,
    rounds,
    turn,
    players,
    me,
    max: modes[mode].max,
    host: me === -1,
    remaining: s.until - Date.now(),
  };
}
export function timeout(s) {
  modes[s.mode].engine.advance(s);
  s.turn++;
}
export function act(s, me, m, connected) {
  if (s.turn !== m.turn) return false;
  const { engine, rounds } = modes[s.mode];
  if (me === -1) {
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
      s.phase = "lobby";
      s.until = null;
      s.round = 1;
      s.players = s.players.filter(connected);
      for (const p of s.players) p.score = 0;
    } else if (m.type === "start" && s.phase === "lobby") {
      const active = s.players.filter(connected);
      if (active.length < 3) return false;
      s.players = active;
      s.rounds =
        s.pack === "Custom" ? Math.min(rounds, s.custom.length) : rounds;
      engine.start(s);
    } else if (
      m.type === "next" &&
      s.phase === "report" &&
      s.round < s.rounds
    ) {
      s.round++;
      engine.start(s);
    } else return false;
    s.turn++;
    return true;
  }
  if (
    m.type !== "submit" ||
    !["write", "vote"].includes(s.phase) ||
    Date.now() >= s.until
  )
    return false;
  const before = s.phase;
  if (!engine.submit(s, me, m.value)) return false;
  if (before !== s.phase) s.turn++;
  return true;
}
