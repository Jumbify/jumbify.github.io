import test from "node:test";
import assert from "node:assert/strict";
import { start, advance, view, submit, draft } from "../punch.mjs";

function room(n = 4) {
  const s = {
    round: 1,
    players: Array.from({ length: n }, (_, i) => ({
      name: "Writer" + i,
      score: 0,
    })),
  };
  start(s);
  return s;
}

test("Punchline deals two private prompts and hides answers and votes", () => {
  const s = room();
  assert.equal(view(s, -1).fields, undefined);
  for (const v of [
    null,
    [],
    ["", "okay"],
    ["okay", "  "],
    ["okay", 1],
    ["okay", "x".repeat(101)],
  ]) {
    assert(!submit(s, 0, v));
  }
  assert(!submit(s, -1, ["wrong", "wrong"]));
  assert(submit(s, 0, ["zyzzyva", "zyzzyva"]));
  assert.match(view(s, 0).prompt, /locked in/);
  assert(!submit(s, 0, ["overwrite", "overwrite"]));
  assert(!JSON.stringify(view(s, 1)).includes("zyzzyva"));
  assert(!JSON.stringify(view(s, -1)).includes("zyzzyva"));
  for (let i = 1; i < 4; i++) assert(submit(s, i, ["one", "two"]));
  const voters = s.players.map((_, i) => i).filter((i) => !view(s, i).locked);
  assert.equal(voters.length, 2);
  assert(!submit(s, s.punch.pairs[0].authors[0], 0));
  assert(!submit(s, voters[0], "0"));
  assert(!submit(s, voters[0], 2));
  assert(submit(s, voters[0], 0));
  assert(!submit(s, voters[0], 1));
  assert.equal(view(s, voters[0]).pick, 0);
  assert.equal(view(s, voters[1]).pick, undefined);
  assert.equal(view(s, -1).pick, undefined);
  assert.equal(view(s, -1).matchup, 1);
  assert.equal(view(s, -1).matchups, 4);
  assert(!JSON.stringify(view(s, -1)).includes("Writer"));
  assert.equal(view(s, -1).rows, undefined);
  assert(submit(s, voters[1], 1));
  assert.equal(s.phase, "revealPair");
  assert.equal(view(s, -1).rows.length, 2);
  assert.equal(view(s, -1).note, "Tie!");
  assert.equal(view(s, voters[1]).pick, 1);
  assert.equal(view(s, -1).pick, undefined);
  assert.equal(s.players.filter((p) => p.score === 1).length, 2);
});

for (const n of [3, 10])
  test("Punchline completes two rounds of " + n + " with no repeats", () => {
    const s = room(n);
    const seen = new Set();
    for (let round = 1; round <= 2; round++) {
      if (round === 2) {
        s.round++;
        start(s);
      }
      const prompts = s.players.map((_, i) => view(s, i).fields);
      for (const [i, pair] of prompts.entries()) {
        assert.equal(new Set(pair).size, 2);
        assert(
          submit(
            s,
            i,
            pair.map((p) => "joke " + p),
          ),
        );
      }
      for (let j = 0; j < n; j++) {
        assert.equal(s.phase, "vote");
        const { prompt, choices } = view(s, -1);
        assert(!seen.has(prompt));
        seen.add(prompt);
        assert.deepEqual(choices, ["joke " + prompt, "joke " + prompt]);
        for (let i = 0; i < n; i++) {
          if (!prompts[i].includes(prompt)) assert(submit(s, i, 0));
        }
        assert.equal(s.phase, "revealPair");
        advance(s);
      }
      assert.equal(s.phase, "report");
      assert.equal(s.until, null);
      assert.equal(
        s.players.reduce((a, p) => a + p.score, 0),
        round * n * (n - 2),
      );
    }
  });

test("Punchline skips empty pairs, gives walkovers and handles missed votes", () => {
  const s = room();
  s.until = Date.now() - 1;
  assert(!submit(s, 0, ["late", "late"]));
  advance(s);
  assert.equal(s.phase, "report");
  start(s);
  assert(submit(s, 1, ["solo", "solo"]));
  advance(s);
  for (let i = 0; i < 2; i++) {
    assert.equal(s.phase, "revealPair");
    assert(view(s, -1).rows.some(([, answer]) => answer === "No answer"));
    advance(s);
  }
  assert.equal(s.players[1].score, 2);
  assert.equal(s.phase, "report");
  start(s);
  for (let i = 0; i < 4; i++) assert(submit(s, i, ["hello", "bye"]));
  advance(s);
  assert.equal(s.phase, "revealPair");
  assert.equal(
    s.players.reduce((a, p) => a + p.score, 0),
    2,
  );
});

test("a partial draft survives a reload and scores a fair walkover", () => {
  const s = room(10);
  assert(draft(s, 0, ["A saved joke", ""]));
  assert.deepEqual(view(s, 0).draft, ["A saved joke", ""]);
  assert(!JSON.stringify(view(s, 1)).includes("A saved joke"));
  advance(s);
  assert.equal(s.phase, "revealPair");
  assert.equal(s.players[0].score, 4);
  assert.equal(view(s, -1).rows[view(s, -1).highlight[0]][1], "A saved joke");
});

test("offline seats get no assignment and the finale shares one prompt", () => {
  const s = { round: 2, players: Array.from({ length: 4 }, () => ({score: 0})) };
  s.players[1].away = true;
  start(s);
  assert(s.punch.pairs.every(pair => !pair.authors.includes(1)));
  s.round++;
  start(s);
  const ids = [0, 2, 3];
  assert.equal(new Set(ids.map(i => view(s, i).fields[0])).size, 1);
  for (const i of ids) assert(submit(s, i, ["joke " + i]));
  for (const i of ids) {
    const { choices, disabled } = view(s, i);
    assert(!submit(s, i, disabled[0]));
    assert(submit(s, i, choices.indexOf("joke " + (i === 0 ? 2 : 0))));
  }
  assert.equal(s.phase, "report");
  assert.deepEqual(s.players.map(p => p.score), [4, 0, 2, 0]);
});
