import { duration } from "./pace.mjs";

const seconds = { nominate: 35, ballot: 30, sign: 20, audit: 25 };
function enter(s, phase) {
  s.phase = phase;
  s.coup.moves = {};
  s.until = phase === "report" ? null : Date.now() + duration(s, seconds[phase] * 1000);
}

export function start(s) {
  const seats = s.players.map((_, i) => i);
  const draw = () => seats.splice(Math.floor(Math.random() * seats.length), 1)[0];
  const roles = seats.map(() => "Employee");
  roles[draw()] = "Mole";
  for (let n = Math.floor((roles.length - 1) / 2) - 1; n > 0; n--)
    roles[draw()] = "Infiltrator";
  s.coup = {
    roles, chair: Math.floor(Math.random() * roles.length), director: null,
    trust: 0, takeover: 0, audits: 2, strikes: 0, moleWins: 0, minutes: [],
  };
  enter(s, "nominate");
}

function voters(s) {
  const { chair, director } = s.coup;
  if (s.phase === "nominate") return [chair];
  if (s.phase === "sign") return [chair, director];
  return s.players.flatMap((p, i) => p.away ? [] : [i]);
}

export function submit(s, me, value) {
  const c = s.coup;
  if (!Object.hasOwn(seconds, s.phase) || !voters(s).includes(me) || me in c.moves)
    return false;
  if (s.phase === "nominate") {
    if (!Number.isInteger(value) || value === me || !s.players[value] || s.players[value].away)
      return false;
  } else if (typeof value !== "boolean") return false;
  c.moves[me] = value;
  if (voters(s).every(i => i in c.moves)) advance(s);
  return true;
}

function rotate(s, result) {
  const c = s.coup;
  c.minutes.unshift({ chair: c.chair, director: c.director, votes: c.votes, ...result });
  if (c.trust === 4 || c.takeover === 4 || c.moleWins === 2) {
    c.winner = c.trust === 4 ? "Employees" : "Infiltrators";
    return enter(s, "report");
  }
  for (let n = 0; n < s.players.length; n++) {
    c.chair = (c.chair + 1) % s.players.length;
    if (!s.players[c.chair].away) break;
  }
  c.director = null;
  delete c.votes;
  delete c.orders;
  enter(s, "nominate");
}

function settle(s, audited) {
  const c = s.coup;
  const [chair, director] = c.orders;
  if (audited) c.audits--;
  const trust = audited ? chair || director : chair && director;
  if (trust) c.trust++;
  else {
    c.takeover++;
    if (c.roles[c.director] === "Mole") c.moleWins++;
  }
  rotate(s, { outcome: trust ? "Trust" : "Takeover", orders: audited ? c.orders : undefined });
}

export function advance(s) {
  const c = s.coup;
  const majority = () => {
    const seats = voters(s);
    return seats.filter(i => c.moves[i]).length > seats.length / 2;
  };
  switch (s.phase) {
    case "nominate":
      if (c.chair in c.moves) {
        c.director = c.moves[c.chair];
        return enter(s, "ballot");
      }
      break;
    case "ballot":
      c.votes = c.moves;
      if (majority()) {
        c.strikes = 0;
        return enter(s, "sign");
      }
      break;
    case "sign":
      // A missed signature defaults to investing in the company.
      c.orders = [c.moves[c.chair] ?? true, c.moves[c.director] ?? true];
      return c.audits ? enter(s, "audit") : settle(s, false);
    case "audit":
      return settle(s, majority());
    default:
      return;
  }
  if (++c.strikes === 2) {
    c.takeover++;
    c.strikes = 0;
    return rotate(s, { outcome: "Deadlock · Takeover" });
  }
  rotate(s, { outcome: c.director == null ? "No nomination" : "Rejected" });
}

export function view(s, me) {
  const { chair, director, roles, trust, takeover, audits, strikes, minutes, moves, votes, winner, moleWins } = s.coup;
  const publicState = { chair, director, trust, takeover, audits, strikes, minutes, votes };
  if (winner) return { ...publicState, winner, roles, coupWin: moleWins === 2 };
  const seats = voters(s);
  const role = roles[me];
  return {
    ...publicState, role,
    allies: role === "Infiltrator" || role === "Mole"
      ? roles.flatMap((r, i) => i !== me && r !== "Employee" ? [i] : []) : [],
    locked: me in moves, canAct: seats.includes(me) && !(me in moves),
    ready: seats.filter(i => i in moves).length, total: seats.length,
  };
}
