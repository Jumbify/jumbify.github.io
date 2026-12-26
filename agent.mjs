import { duration } from "./pace.mjs";
import { pool, packs, difficulty } from "./packs.mjs";

const words = pool(Object.keys(packs), []).filter(
  (word) => difficulty(word) < 2,
);
const pick = (list) => list[Math.floor(Math.random() * list.length)];

export function start(s, connected) {
  const available = s.players.flatMap((p, i) => (connected(p) ? [i] : []));
  if (s.round === 1) s.handlers = [];
  const fresh = available.filter((i) => !s.handlers.includes(i));
  const handler = pick(fresh.length ? fresh : available);
  s.handlers.push(handler);
  const spy = pick(available.filter((i) => i !== handler));
  if (s.used.length === words.length)
    s.used = s.used.slice(words.length - s.round + 1);
  const word = pick(words.filter((w) => !s.used.includes(w)));
  s.used.push(word);
  s.agent = { handler, spy, word, answers: [], votes: {}, solved: false };
  s.phase = "write";
  s.until = Date.now() + duration(s, 90000);
}

export function advance(s) {
  const a = s.agent;
  const skipped = s.phase === "write" && s.players[a.handler].away;
  if (s.phase === "write" && !skipped) {
    s.phase = "vote";
    s.until = Date.now() + duration(s, 30000);
    return;
  }
  s.phase = "report";
  s.until = null;
  if (skipped) {
    a.skipped = true;
    return;
  }
  const counts = s.players.map(
    (_, i) => Object.values(a.votes).filter((v) => v === i).length,
  );
  a.caught = counts.every((n, i) => i === a.spy || n < counts[a.spy]);
  a.points = s.players.map((_, i) =>
    i === a.spy
      ? (a.solved ? 0 : 2) + (a.caught ? 0 : 1)
      : (a.solved ? 2 : 0) + (a.votes[i] === a.spy ? 1 : 0),
  );
  s.players.forEach((p, i) => (p.score += a.points[i]));
}

export function submit(s, me, value) {
  const a = s.agent;
  if (s.phase === "write") {
    if (me !== a.handler) return false;
    if (value === "solved") {
      a.solved = true;
      advance(s);
    } else {
      if (a.answers.length >= 12 || !["Yes", "No", "Maybe"].includes(value))
        return false;
      a.answers.push(value);
      if (a.answers.length === 12)
        s.until = Math.min(s.until, Date.now() + duration(s, 15000));
      // Each response replaces the controls and invalidates stale taps.
      s.turn++;
    }
  } else {
    if (
      me in a.votes ||
      !Number.isInteger(value) ||
      !s.players[value] ||
      value === me ||
      value === a.handler
    )
      return false;
    a.votes[me] = value;
    if (Object.keys(a.votes).length === s.players.length) advance(s);
  }
  return true;
}

export function view(s, me) {
  const a = s.agent;
  const handler = s.players[a.handler].name;
  if (s.phase === "report") {
    if (a.skipped)
      return {
        prompt: "Handler disconnected",
        note: "Round skipped. No points awarded.",
      };
    return {
      prompt: s.players[a.spy].name + " was the Agent",
      note:
        (a.caught ? "Caught" : "Escaped") +
        " · " +
        a.word +
        (a.solved ? " solved" : " unsolved"),
      highlight: [a.spy],
      rows: s.players.map((p, i) => [
        p.name,
        (i === a.spy ? "Agent" : i === a.handler ? "Handler" : "Analyst") +
          " · +" +
          a.points[i],
      ]),
    };
  }
  if (s.phase === "vote")
    return {
      prompt: "Who was the Agent?",
      note:
        (a.solved ? "Solved" : "Time’s up") +
        " · " +
        a.word +
        " · " +
        handler +
        " was the Handler.",
      choices: s.players.map((p) => p.name),
      disabled: [me, a.handler],
      locked: me in a.votes,
      ready: Object.keys(a.votes).length,
      total: s.players.length,
    };
  const control = me === a.handler;
  const spy = me === a.spy;
  return {
    prompt:
      a.answers.length === 12 ? "Final guesses!" : handler + " is the Handler",
    note: a.answers.length === 12
      ? control
        ? "Tap Solved if someone guesses the word."
        : "Say your final guesses out loud before time runs out."
      : control
      ? "Answer spoken questions with the buttons. Mark a correct guess immediately."
      : "Ask yes or no questions out loud. One Agent knows the word and wants you to miss it.",
    answers: a.answers,
    hint: a.answers.length >= 6 ? a.word[0].toUpperCase() : null,
    locked: !control,
    ...(me === -1
      ? {}
      : { role: control ? "Handler" : spy ? "Agent" : "Analyst" }),
    ...(control || spy ? { secret: a.word } : {}),
  };
}
