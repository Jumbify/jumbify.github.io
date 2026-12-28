import test from "node:test";
import assert from "node:assert/strict";
import { rank, recordTurn, awards, addCheer } from "../assets/party/doodle.js";

function players() {
  return ["Red", "Blue", "Green"].map((name) => ({ name, score: 0 }));
}

test("turn movements, comeback and spoken solves", () => {
  const group = players();
  const [red, blue, green] = group;
  recordTurn(group, red, blue, 100, 1234);
  assert.deepEqual(
    group.map((p) => p.stats.move),
    [-1, 0, -2],
  );
  recordTurn(group, blue, green, 300, null);
  assert.deepEqual(
    group.map((p) => p.score),
    [75, 325, 300],
  );
  assert.deepEqual(awards(group), [
    { title: "Best Artist", names: ["Blue"], detail: "225 drawing pts" },
    { title: "Fastest Guesser", names: ["Blue"], detail: "1.23s" },
    { title: "Biggest Comeback", names: ["Green"], detail: "+1 place" },
  ]);
  recordTurn(group, green, null, 0);
  assert(group.every((p) => !p.stats.gain && !p.stats.move));
  assert.equal(awards(group).length, 3);
});

test("no false awards on timeout, ties share places and prizes", () => {
  const group = players();
  const [red, blue, green] = group;
  recordTurn(group, green, null, 0);
  assert.deepEqual(awards(group), []);
  recordTurn(group, red, blue, 200, 500);
  recordTurn(group, blue, red, 200, 500);
  assert.deepEqual(
    group.map((p) => rank(group, p)),
    [1, 1, 3],
  );
  for (const a of awards(group).slice(0, 2))
    assert.deepEqual(a.names, ["Red", "Blue"]);
});

test("comeback bonuses use the gap before scoring and respect both caps", () => {
  for (const [gap, artistBonus, guessBonus] of [
    [0, 0, 0],
    [149, 0, 0],
    [150, 25, 25],
    [299, 25, 25],
    [300, 50, 50],
    [450, 75, 75],
    [600, 75, 100],
    [1200, 75, 100],
  ]) {
    const group = players();
    const [leader, artist, guesser] = group;
    leader.score = gap;
    recordTurn(group, artist, guesser, 200, 1200);
    assert.deepEqual(
      group.map((p) => p.score),
      [gap, 150 + artistBonus, 200 + guessBonus],
    );
    assert.equal(artist.stats.art, 150);
    recordTurn(group, artist, null, 0);
    assert(group.every((p) => p.stats.bonus === 0 && p.stats.gain === 0));
  }
});

test("a spoken solve can put a trailing player ahead and the bonus then switches sides", () => {
  const group = players();
  const [red, blue, green] = group;
  red.score = 150;
  recordTurn(group, green, blue, 300, null);
  assert.equal(blue.score, 325);
  assert.equal(green.score, 250);
  assert.equal(red.stats.bonus, 0);
  recordTurn(group, blue, red, 100, 900);
  assert.equal(blue.stats.bonus, 0);
  assert.equal(red.stats.bonus, 25);
});

test("early, post-hint, last-second and spoken solves pay the same", () => {
  for (const points of [100, 200, 300]) {
    for (const elapsed of [1, 30001, 59999, null]) {
      const group = players();
      const [leader, artist, guesser] = group;
      leader.score = 600;
      recordTurn(group, artist, guesser, points, elapsed);
      assert.equal(artist.score, points * 0.75 + 75);
      assert.equal(guesser.score, points + 100);
      assert.equal(guesser.stats.time, elapsed ?? undefined);
    }
  }
});

test("one cheer per player for the current reveal only", () => {
  const state = { players: players(), phase: "draw", round: 2, turn: 0 };
  const m = { round: 2, turn: 0, choice: 0 };
  assert.equal(addCheer(state, 1, m), false);
  state.phase = "reveal";
  for (const bad of [
    { round: 1 },
    { turn: 1 },
    { choice: 4 },
    { choice: -1 },
    { choice: "0" },
  ])
    assert.equal(addCheer(state, 1, { ...m, ...bad }), false);
  assert.equal(addCheer(state, -1, m), false);
  assert.equal(addCheer(state, 1, m), true);
  assert.equal(addCheer(state, 1, { ...m, choice: 2 }), false);
  assert.equal(addCheer(state, 0, { ...m, choice: 3 }), true);
  assert.deepEqual(state.cheers, { 0: 3, 1: 0 });
  assert.equal(state.players[0].stats.cheers, 1);
  assert.equal(awards(state.players)[0].title, "Crowd Favorite");
  assert(state.players.every(p => p.score === 0));
});
