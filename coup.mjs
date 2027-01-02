function shuffle(cards) {
  for (let i = cards.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  return cards;
}

export function start(s) {
  const n = s.players.length;
  const rivals = Math.floor((n - 3) / 2);
  const roles = ["Mole", ...Array(rivals).fill("Infiltrator")];
  while (roles.length < n) roles.push("Employee");
  s.coup = {
    started: crypto.randomUUID(),
    roles: shuffle(roles), chair: Math.floor(Math.random() * n), director: null,
    deck: shuffle([...Array(6).fill("Trust"), ...Array(11).fill("Takeover")]),
    powers: [n >= 9 ? "inspect" : null, n >= 7 ? "inspect" : null,
      n >= 7 ? "special" : "peek", "dismiss", "dismiss", null],
    discard: [], fired: [], inspected: [], minutes: [], votes: {},
    trust: 0, takeover: 0, strikes: 0,
  };
  s.phase = "nominate";
  s.until = null;
}

const active = c => c.roles.map((_, i) => i).filter(i => !c.fired.includes(i));
const team = role => role === "Employee" ? "Employees" : "Infiltrators";

function targets(c, phase) {
  const seats = active(c);
  return seats.filter(i => {
    if (i === c.chair) return false;
    if (phase === "inspect") return !c.inspected.includes(i);
    if (phase === "nominate")
      return i !== c.lastDirector && (seats.length <= 5 || i !== c.lastChair);
    return true;
  });
}

function refill(c) {
  if (c.deck.length < 3) {
    c.deck = shuffle(c.deck.concat(c.discard));
    c.discard = [];
  }
}

function finish(s, winner, reason) {
  Object.assign(s.coup, { winner, reason });
  s.phase = "report";
}

function nextChair(c) {
  let seat = c.resume ?? c.chair;
  do seat = (seat + 1) % c.roles.length;
  while (c.fired.includes(seat));
  return seat;
}

function rotate(s, special) {
  const c = s.coup;
  if (special != null) {
    c.resume = c.chair;
    c.chair = special;
  } else {
    c.chair = nextChair(c);
    delete c.resume;
  }
  c.director = null;
  c.votes = {};
  delete c.vetoDenied;
  delete c.finding;
  s.phase = "nominate";
}

function enact(s, policy, chaos = false) {
  const c = s.coup;
  c.strikes = 0;
  c.minutes[0].outcome = (chaos ? "Deadlock · " : "") + policy;
  refill(c);
  if (policy === "Trust") {
    if (++c.trust === 5) return finish(s, "Employees", "Five Trust resolutions passed.");
  } else {
    if (++c.takeover === 6) return finish(s, "Infiltrators", "Six Takeover resolutions passed.");
    const power = c.powers[c.takeover - 1];
    if (!chaos && power) {
      s.phase = power;
      return;
    }
  }
  rotate(s);
}

function failed(s, outcome) {
  const c = s.coup;
  c.minutes[0].outcome = outcome;
  if (++c.strikes < 3) return rotate(s);
  delete c.lastChair;
  delete c.lastDirector;
  enact(s, c.deck.shift(), true);
}

function ballot(s, me, value) {
  const c = s.coup;
  if (typeof value !== "boolean" || c.votes[me] === value) return false;
  c.votes[me] = value;
  const seats = active(c);
  if (seats.every(i => i in c.votes)) {
    c.minutes.unshift({ chair: c.chair, director: c.director, votes: c.votes, outcome: "Elected" });
    if (seats.filter(i => c.votes[i]).length <= seats.length / 2) failed(s, "Rejected");
    else if (c.takeover >= 3 && c.roles[c.director] === "Mole")
      finish(s, "Infiltrators", "The Mole was elected Director after three or more Takeovers.");
    else {
      if (c.takeover >= 3) c.minutes[0].cleared = true;
      c.lastChair = c.chair;
      c.lastDirector = c.director;
      c.hand = c.deck.splice(0, 3);
      s.phase = "shortlist";
    }
  }
  return true;
}

function actor(s) {
  return s.phase === "enact" ? s.coup.director : s.coup.chair;
}

// A reveal is presentation time only. Rejoining devices see the same deadline,
// and a subsequent action always supersedes the previous result.
export function submit(s, me, value) {
  const before = s.phase;
  if (!applyMove(s, me, value)) return false;
  const kind = {
    ballot: s.phase === "ballot" ? null : "election",
    enact: value === "veto" ? null : "resolution",
    dismiss: "dismissal",
    veto: "veto",
  }[before];
  if (kind) s.coup.reveal = { kind, until: Date.now() + 3300 };
  else delete s.coup.reveal;
  return true;
}

function applyMove(s, me, value) {
  const c = s.coup;
  if (!c || !active(c).includes(me)) return false;
  if (s.phase === "ballot") return ballot(s, me, value);
  if (me !== actor(s)) return false;
  switch (s.phase) {
    case "nominate":
    case "inspect":
    case "special":
    case "dismiss":
      if (!targets(c, s.phase).includes(value)) return false;
      if (s.phase === "nominate") {
        c.director = value;
        s.phase = "ballot";
      } else if (s.phase === "inspect") {
        c.inspected.push(value);
        c.minutes[0].inspected = value;
        c.finding = team(c.roles[value]);
        s.phase = "finding";
      } else if (s.phase === "special") {
        c.minutes[0].special = value;
        rotate(s, value);
      } else {
        c.fired.push(value);
        c.minutes[0].fired = value;
        if (c.roles[value] === "Mole") finish(s, "Employees", "The Chair dismissed the Mole.");
        else rotate(s);
      }
      break;
    case "finding":
    case "peek":
      if (value !== "done") return false;
      rotate(s);
      break;
    case "shortlist":
    case "enact":
      if (s.phase === "enact" && value === "veto" && c.takeover === 5 && !c.vetoDenied) {
        s.phase = "veto";
        break;
      }
      if (!Number.isInteger(value) || value < 0 || value >= c.hand.length) return false;
      c.discard.push(...c.hand.splice(value, 1));
      if (s.phase === "shortlist") s.phase = "enact";
      else enact(s, c.hand.pop());
      break;
    case "veto":
      if (typeof value !== "boolean") return false;
      c.minutes[0].veto = value ? "accepted" : "refused";
      if (value) {
        c.discard.push(...c.hand.splice(0));
        refill(c);
        failed(s, "Vetoed");
      } else {
        c.vetoDenied = true;
        s.phase = "enact";
      }
      break;
    default:
      return false;
  }
  return true;
}

export function view(s, me) {
  const c = s.coup;
  const { chair, director, trust, takeover, strikes, minutes, fired, powers, winner, reason } = c;
  const result = { started: c.started, chair, director, trust, takeover, strikes, minutes, fired, powers,
    deckSize: c.deck.length, discardSize: c.discard.length };
  if (c.reveal) {
    const remaining = c.reveal.until - Date.now();
    if (remaining > 0) result.reveal = { kind: c.reveal.kind, remaining };
  }
  if (s.phase === "nominate") result.eligible = targets(c, "nominate");
  if (winner) return { ...result, winner, reason, roles: c.roles };
  if (s.phase !== "special") result.nextChair = nextChair(c);
  const role = c.roles[me];
  if (role) {
    result.role = role;
    if (role === "Infiltrator" || (role === "Mole" && c.roles.length <= 6))
      result.allies = c.roles.flatMap((r, i) =>
        i !== me && r !== "Employee" ? [{ seat: i, role: r }] : []);
  }
  if (s.phase === "ballot") {
    result.pending = active(c).filter(i => !(i in c.votes));
    result.canAct = role != null && !fired.includes(me);
    if (result.canAct && me in c.votes) result.myVote = c.votes[me];
  } else if (me === actor(s)) {
    result.canAct = true;
    if (["nominate", "inspect", "special", "dismiss"].includes(s.phase))
      result.targets = targets(c, s.phase);
    if (["shortlist", "enact"].includes(s.phase)) result.hand = c.hand;
    if (s.phase === "enact") result.canVeto = takeover === 5 && !c.vetoDenied;
    if (s.phase === "peek") result.preview = c.deck.slice(0, 3);
    if (s.phase === "finding") result.finding = c.finding;
  }
  return result;
}
