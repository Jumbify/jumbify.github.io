import test from "node:test";
import assert from "node:assert/strict";
import { rank, recordTurn, awards } from "../assets/party/doodle.js";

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
    [50, 250, 300],
  );
  assert.deepEqual(awards(group), [
    { title: "Best Artist", names: ["Blue"], detail: "150 drawing pts" },
    { title: "Fastest Guesser", names: ["Blue"], detail: "1.23s" },
    { title: "Biggest Comeback", names: ["Green"], detail: "+2 places" },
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
