const pick = (list) => list[Math.floor(Math.random() * list.length)];
const indices = (n) => Array.from({ length: n }, (_, i) => i);
const kinds = ["ink", "numbers", "target", "odd", "memory"];

export function challenge(kind, level) {
  const size = 4 + level;
  const cells = indices(size);
  switch (kind) {
    case "ink": {
      const ink = pick(cells);
      return {
        kind,
        size,
        ink,
        word: pick(cells.filter((i) => i !== ink)),
        answer: [ink],
      };
    }
    case "numbers": {
      const labels = [];
      while (cells.length)
        labels.push(cells.splice(pick(indices(cells.length)), 1)[0] + 1);
      return {
        kind,
        size,
        labels,
        answer: indices(size).map((i) => labels.indexOf(i + 1)),
      };
    }
    case "target": {
      const answer = [];
      while (answer.length < 3 + level)
        answer.push(pick(indices(9).filter((i) => i !== answer.at(-1))));
      return { kind, answer };
    }
    case "odd": {
      const count = level ? 16 : 9;
      const odd = pick(indices(count));
      const [a, b] = pick([
        ["🍊", "🍑"],
        ["😃", "😄"],
        ["🌕", "🌖"],
        ["🐯", "🦁"],
      ]);
      return {
        kind,
        labels: indices(count).map((i) => (i === odd ? b : a)),
        answer: [odd],
      };
    }
    case "memory":
      return { kind, answer: indices(3 + level).map(() => pick(indices(4))) };
  }
}

const alive = (s) =>
  indices(s.players.length).filter((i) => s.players[i].score > 0);
function deal(s, holder, previous = null) {
  const level = Math.floor(
    (2 * (s.players.length - alive(s).length)) / (s.players.length - 2),
  );
  s.previous = previous;
  s.holder = holder;
  s.turn++;
  s.solved = false;
  s.task = challenge(pick(kinds.filter((k) => k !== s.task?.kind)), level);
}
function ignite(s) {
  s.phase = "lit";
  s.until = Date.now() + 15000 + Math.floor(Math.random() * 25001);
  deal(s, pick(alive(s)));
}
function finish(s) {
  s.phase = "survivor";
  s.winner = alive(s)[0];
  s.until = null;
  s.hintAt = null;
  s.turn++;
}
export function fuseTimeout(s) {
  if (s.phase === "blast") {
    s.round++;
    ignite(s);
  } else if (s.phase === "lit") {
    s.players[s.holder].score--;
    s.phase = "blast";
    s.turn++;
    s.until = Date.now() + 3000;
  }
}
// Use the same reconnect grace period as other rooms. Preserve seats if
// everyone drops at once, for example during a Wi-Fi interruption.
export function checkFuse(s) {
  if (!["lit", "blast"].includes(s.phase)) return;
  s.hintAt = null;
  if (s.phase === "lit") {
    const left = s.until - Date.now();
    if (left > 5000) s.hintAt = s.until - (left > 10000 ? 10000 : 5000);
  }
  const present = alive(s).filter((i) => !s.players[i].away);
  if (!present.length) {
    fuseAction(s, -1, { type: "reset", turn: s.turn }, () => true);
    return;
  }
  for (const p of s.players) if (p.away) p.score = 0;
  if (present.length === 1) return finish(s);
  if (s.phase === "lit" && !present.includes(s.holder)) deal(s, pick(present));
}
function targets(s, connected) {
  const others = alive(s).filter(
    (i) => i !== s.holder && connected(s.players[i]),
  );
  return others.filter((i) => others.length === 1 || i !== s.previous);
}
export function fuseAction(s, me, m, connected) {
  if (m.turn !== s.turn) return false;
  if (me === -1) {
    if (m.type === "reset" && s.phase !== "lobby") {
      s.players = s.players.filter(connected);
      for (const p of s.players) p.score = 0;
      Object.assign(s, {
        phase: "lobby",
        hintAt: null,
        until: null,
        turn: s.turn + 1,
        task: null,
        holder: null,
        winner: null,
      });
      return true;
    }
    if (m.type !== "start" || s.phase !== "lobby") return false;
    const seats = s.players.filter(connected);
    if (seats.length < 3) return false;
    s.players = seats;
    for (const p of seats) p.score = 3;
    s.round = 1;
    ignite(s);
    return true;
  }
  if (s.phase !== "lit" || me !== s.holder || Date.now() >= s.until)
    return false;
  if (
    !s.solved &&
    m.type === "solve" &&
    Array.isArray(m.answer) &&
    m.answer.length === s.task.answer.length &&
    s.task.answer.every((v, i) => m.answer[i] === v)
  ) {
    s.solved = true;
    return true;
  }
  if (s.solved && m.type === "pass" && targets(s, connected).includes(m.to)) {
    deal(s, m.to, me);
    return true;
  }
  return false;
}
export function fuseView(s, players, me) {
  const { phase, turn, round, holder, winner } = s;
  const view = {
    fuse: true,
    phase,
    turn,
    round,
    holder,
    winner,
    players,
    me,
    host: me === -1,
    max: 12,
  };
  if (phase === "lit") {
    view.tempo =
      s.until - Date.now() <= 5000 ? 3 : s.until - Date.now() <= 10000 ? 2 : 1;
    if (me === holder) {
      if (s.solved) view.targets = targets({ ...s, players }, (p) => p.online);
      else view.task = s.task;
    }
  }
  return view;
}
