import { test } from "node:test";
import assert from "node:assert/strict";
import {
  challenge,
  checkFuse,
  fuseAction,
  fuseTimeout,
  fuseView,
} from "../fuse.mjs";
const lobby = (n = 3) => ({
  phase: "lobby",
  turn: 0,
  players: Array.from({ length: n }, () => ({ online: true, score: 0 })),
});
const act = (s, me, type, fields = {}) =>
  fuseAction(s, me, { turn: s.turn, type, ...fields }, (p) => p.online);
function start(n) {
  const s = lobby(n);
  const now = Date.now();
  assert(act(s, -1, "start"));
  assert(s.until >= now + 15000 && s.until <= Date.now() + 40000);
  assert(s.players.every((p) => p.score === 3));
  return s;
}
test("all five puzzles produce playable answers at each difficulty", () => {
  for (let level = 0; level < 3; level++) {
    const ink = challenge("ink", level);
    assert.notEqual(ink.word, ink.ink);
    assert.deepEqual(ink.answer, [ink.ink]);
    const numbers = challenge("numbers", level);
    assert.deepEqual(
      numbers.answer.map((i) => numbers.labels[i]),
      Array.from({ length: 4 + level }, (_, i) => i + 1),
    );
    const odd = challenge("odd", level);
    assert.equal(
      odd.labels.filter((x) => x === odd.labels[odd.answer[0]]).length,
      1,
    );
    const target = challenge("target", level);
    assert(
      target.answer.every(
        (x, i) => x >= 0 && x < 9 && x !== target.answer[i - 1],
      ),
    );
    const memory = challenge("memory", level);
    assert.equal(memory.answer.length, 3 + level);
    assert(memory.answer.every((i) => i >= 0 && i < 4));
  }
});
test("host starts with at least three and only the holder can solve and pass", () => {
  assert(!act(lobby(2), -1, "start"));
  assert(!act(lobby(), 0, "start"));
  const s = start(12);
  const { holder, until, turn, task } = s;
  const to = (holder + 1) % 12;
  for (const i of [-1, to, holder]) {
    const v = fuseView(s, s.players, i);
    assert.equal(v.task, i === holder ? task : undefined);
    assert(!("until" in v));
  }
  assert(!act(s, holder, "reset"));
  assert(!act(s, holder, "pass", { to }));
  assert(!act(s, to, "solve", { answer: task.answer }));
  assert(!act(s, holder, "solve", { answer: [] }));
  assert(act(s, holder, "solve", { answer: task.answer }));
  assert(!act(s, holder, "pass", { to: holder }));
  assert(act(s, holder, "pass", { to }));
  assert.equal(s.until, until);
  assert.notEqual(s.task.kind, task.kind);
  assert(!act(s, to, "solve", { turn, answer: s.task.answer }));
  assert(act(s, to, "solve", { answer: s.task.answer }));
  assert(!act(s, to, "pass", { to: holder }));
  s.players.forEach((p, i) => {
    if (i !== holder && i !== to) p.score = 0;
  });
  assert(act(s, to, "pass", { to: holder }));
  s.until = Date.now();
  assert(!act(s, holder, "solve", { answer: s.task.answer }));
});
test("play to last survivor, never deal to eliminated seats, then reset", () => {
  const s = start();
  for (let i = 0; i < 9 && s.phase !== "survivor"; i++) {
    const p = s.players[s.holder],
      lives = p.score;
    assert(lives > 0);
    fuseTimeout(s);
    checkFuse(s);
    assert.equal(p.score, lives - 1);
    if (s.phase === "blast") fuseTimeout(s);
  }
  assert.equal(s.phase, "survivor");
  assert(s.players[s.winner].score > 0);
  assert.equal(s.until, null);
  assert(act(s, -1, "reset"));
  assert.equal(s.phase, "lobby");
  assert(act(s, -1, "start"));
});
test("absent holder forfeits after grace and the fuse keeps burning", () => {
  const s = start();
  const { holder, until } = s;
  s.players[holder].away = true;
  checkFuse(s);
  assert.notEqual(s.holder, holder);
  assert.equal(s.until, until);
  assert.equal(s.players[holder].score, 0);
});
test("empty rooms stop the fuse instead of repeatedly dealing to absent players", () => {
  const s = start();
  for (const p of s.players) p.away = true;
  checkFuse(s);
  assert.equal(s.phase, "lobby");
  assert.equal(s.until, null);
  assert.equal(s.hintAt, null);
});
