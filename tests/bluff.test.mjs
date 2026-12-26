import test from "node:test";
import assert from "node:assert/strict";
import { start, submit, advance, view } from "../bluff.mjs";

function room(n = 3) {
  const s = {
    players: Array.from({ length: n }, (_, i) => ({
      name: "Name" + i,
      score: 0,
    })),
  };
  start(s);
  return s;
}

test("write and vote are private, shuffled choices are shared, authors cannot vote for themselves", () => {
  const s = room();
  assert(!submit(s, -1, ["Hello"]));
  for (const bad of [null, "No", ["A", "B"], [3], [" "], ["a".repeat(101)]])
    assert(!submit(s, 0, bad));
  assert(submit(s, 0, ["a big bluff."]));
  assert(!submit(s, 0, ["Edit"]));
  assert(!JSON.stringify(view(s, -1)).includes("a big bluff."));
  assert(!JSON.stringify(view(s, 1)).includes(s.bluff.card[1]));
  assert(submit(s, 1, ["The big BLUFF!"]));
  assert(submit(s, 2, ["Real Fake"]));
  const tv = view(s, -1);
  assert.equal(tv.choices.length, 3);
  assert.deepEqual(tv.choices, view(s, 2).choices);
  assert.deepEqual(tv.disabled, []);
  assert(!JSON.stringify(tv).includes("Name"));
  assert(tv.choices.every((o) => o === o.toUpperCase()));
  const bluff = tv.choices.indexOf("BIG BLUFF");
  const truth = tv.choices.indexOf(s.bluff.card[1].toUpperCase());
  assert.notEqual(truth, -1);
  for (const i of [0, 1]) {
    assert.deepEqual(view(s, i).disabled, [bluff]);
    for (const invalid of [-1, 3, 0.5, "0", null, bluff])
      assert(!submit(s, i, invalid));
    assert(submit(s, i, truth));
    assert(!submit(s, i, truth));
  }
  assert(submit(s, 2, bluff));
  assert.equal(s.phase, "report");
  assert.equal(s.until, null);
  advance(s);
  assert.deepEqual(
    s.players.map((p) => p.score),
    [3, 3, 0],
  );
  assert(view(s, -1).rows.every(([, , data]) => !data.picked));
  assert(view(s, 0).rows[0][2].picked);
  assert.deepEqual(view(s, 2).rows.find(([, , data]) => data.picked)[2].authors, [0, 1]);
  assert(view(s, -1).rows.some(([_, r]) => r.includes("Name0, Name1")));
});

test("the truth locks in automatically and house bluffs fill missing seats", () => {
  const s = room();
  const truth = s.bluff.card[1];
  assert(submit(s, 0, ["The " + truth.toUpperCase() + "!"]));
  assert(submit(s, 1, [s.bluff.card[2]]));
  advance(s);
  assert.equal(s.phase, "vote");
  assert.equal(view(s, -1).choices.length, 3);
  assert.equal(view(s, 0).locked, true);
  assert.equal(view(s, -1).ready, 0);
  assert.equal(view(s, 2).locked, false);
  assert(!submit(s, 0, 0));
  s.until = Date.now() - 1;
  assert(!submit(s, 2, 0));
  advance(s);
  assert.deepEqual(
    s.players.map((p) => p.score),
    [2, 0, 0],
  );
});

test("60 unique questions, aliases and house answers work across the deck", () => {
  const s = room(12);
  const seen = new Set();
  for (let q = 0; q < 60; q++) {
    const [question, truth, a, b, ...aliases] = s.bluff.card;
    assert(!seen.has(question));
    seen.add(question);
    for (let i = 0; i < 12; i++) assert(submit(s, i, [aliases[i] || truth]));
    assert.equal(s.phase, "report");
    assert.deepEqual(
      new Set(view(s, -1).rows.map(([text]) => text)),
      new Set([truth, a, b]),
    );
    assert(s.players.every((p) => p.score === 2 * (q + 1)));
    start(s);
  }
});
