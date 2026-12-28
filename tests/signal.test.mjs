import test from "node:test";
import assert from "node:assert/strict";
import { signalAction, signalView, advance } from "../signal.mjs";
function start() {
  const s = {
    players: Array.from({ length: 4 }, () => ({ score: 0 })),
    turn: 0,
    phase: "lobby",
    round: 1,
  };
  const act = (me, type, data = {}) =>
    signalAction(s, me, { type, turn: s.turn, ...data }, () => true);
  assert(!act(0, "start"));
  assert(act(-1, "start"));
  const crew = s.players.map((_, i) => i).filter((i) => i !== s.spy);
  return { s, act, crew };
}
test("private deal and sealed clues", () => {
  const {
    s,
    act,
    crew: [a, b],
  } = start();
  const view = (i) => signalView(s, [], i);
  assert.equal(new Set(s.board).size, 9);
  assert.equal(new Set(s.options).size, 3);
  assert(view(s.spy).options.includes(s.answer));
  assert.equal(view(a).answer, s.answer);
  assert(!act(a, "clue", { text: s.answer.toUpperCase() }));
  assert(!act(a, "clue", { text: "two words" }));
  assert(act(a, "clue", { text: "Secretclue" }));
  assert(!act(a, "clue", { text: "Change" }));
  for (const id of [-1, b, s.spy]) {
    const v = view(id);
    assert(!JSON.stringify(v).includes("Secretclue"));
    assert(!("spy" in v));
    if (id !== b) assert(!("answer" in v));
    if (id !== s.spy) assert(!("options" in v));
  }
  advance(s);
  assert.equal(view(-1).clues[a], "Secretclue");
  assert(!act(a, "vote", { pick: a }));
  assert(!act(s.spy, "vote", { pick: 0 }));
  assert(act(a, "vote", { pick: b }));
  assert(!act(a, "vote", { pick: s.spy }));
  assert(!("ballots" in view(b)));
});
test("tie allows escape, correct guesses and votes score separately", () => {
  const {
    s,
    act,
    crew: [a, b, c],
  } = start();
  for (let i = 0; i < 4; i++) assert(act(i, "clue", { text: "Example" }));
  for (const [id, pick] of [
    [a, s.spy],
    [b, c],
    [c, b],
    [s.spy, s.answer],
  ])
    assert(act(id, "vote", { pick }));
  assert.equal(s.phase, "report");
  assert.equal(s.players[s.spy].score, 2);
  assert.equal(s.players[a].score, 1);
  assert.equal(s.players[b].score, 0);
  assert(act(-1, "next"));
  assert(!("result" in signalView(s, [], -1)));
});
test("timeouts do not award idle players points", () => {
  const { s } = start();
  advance(s);
  advance(s);
  assert.deepEqual(s.result.gains, [0, 0, 0, 0]);
});
test("a full rotation deals each role once and rejects plural clues", () => {
  const s = {
    players: Array.from({ length: 5 }, () => ({ score: 0 })),
    phase: "lobby",
    round: 1,
    turn: 0,
    signal: true,
  };
  const act = (type) => signalAction(s, -1, { type, turn: s.turn }, () => true);
  assert(act("rotation"));
  assert(act("start"));
  const spies = new Set();
  for (let i = 0; i < 5; i++) {
    spies.add(s.spy);
    s.board = ["Tower"];
    assert(!signalAction(s, 0, { turn: s.turn, type: "clue", text: "towers" }));
    advance(s);
    advance(s);
    assert.equal(act("next"), i < 4);
  }
  assert.equal(spies.size, 5);
});

test("all 48 boards deal nine distinct words", () => {
  const { s, act } = start();
  const seen = new Set();
  for (let i = 0; i < 48; i++) {
    assert.equal(new Set(s.board).size, 9);
    assert(s.board.every((w) => /^\p{L}{1,20}$/u.test(w)));
    assert(!seen.has(s.channel));
    seen.add(s.channel);
    advance(s);
    advance(s);
    if (s.round === 3) {
      assert(act(-1, "reset"));
      assert(act(-1, "start"));
    } else assert(act(-1, "next"));
  }
});

test("deals around an absent interceptor and waits below four online players", () => {
  const s = { players: Array.from({length: 5}, () => ({score: 0})), phase: "lobby", turn: 0, round: 1 };
  const host = type => signalAction(s, -1, { type, turn: s.turn }, p => !p.away);
  host("start");
  advance(s);
  advance(s);
  const absent = s.roles.at(-1);
  s.players[absent].away = true;
  s.players[s.spy].away = true;
  assert(!host("next"));
  delete s.players[s.spy].away;
  assert(host("next"));
  assert.notEqual(s.spy, absent);
  s.board = ["Cookie", "Bus"];
  for (const text of ["cookies", "buses"])
    assert(!signalAction(s, 0, {type: "clue", turn: s.turn, text}));
});
