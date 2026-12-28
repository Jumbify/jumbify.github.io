import { test } from "node:test";
import assert from "node:assert/strict";
import {
  packs,
  pool,
  clean,
  choices,
  difficulty,
  prepareUsed,
} from "../packs.mjs";

test("each pack supports three full rounds with ten players", () => {
  for (const name of Object.keys(packs)) {
    const all = pool([name], []);
    for (const tier of [0, 1, 2]) {
      const used = [];
      for (let i = 0; i < 30; i++) {
        const options = choices(all, used);
        assert.equal(options.length, 3);
        assert.equal(new Set(options).size, options.length);
        for (const option of options) {
          assert(all.includes(option));
          assert(!used.includes(clean(option)));
        }
        assert.deepEqual(options.map(difficulty), [0, 1, 2]);
        used.push(clean(options[tier]));
      }
      const replay = prepareUsed(all, used, 30, false);
      assert.deepEqual(choices(all, replay).map(difficulty), [0, 1, 2]);
    }
  }
});
test("mixed and custom packs collapse equivalent answers and exclude unselected packs", () => {
  const joined = pool(
    ["Classic", "Custom"],
    ["ICECREAM", "moon pie", "moon pie"],
  );
  assert.equal(joined.length, packs.Classic.length + 1);
  assert(joined.includes("moon pie"));
  assert.deepEqual(pool(["Custom"], ["one", "two"]), ["one", "two"]);
  assert.deepEqual(pool([], ["one"]), []);
});
test("the three remaining options run from easy to hard", () => {
  assert.deepEqual(choices(["roller coaster", "bicycle", "sun"], []), [
    "sun",
    "bicycle",
    "roller coaster",
  ]);
});

test("custom-only games keep three options even if all entries have one rating", () => {
  const words = ["moon", "sun", "balloon", "snowman"];
  const used = ["sun"];
  assert.equal(new Set(choices(words, used, true)).size, 3);
  assert.deepEqual(prepareUsed(words, used, 2, true), []);
});
test("built-in ratings reflect visual difficulty, independent of word length", () => {
  for (const [tier, words] of [
    ["watermelon", "elephant", "sun"],
    ["bicycle", "piano", "guitar"],
    ["orbit", "eclipse", "chameleon"],
  ].entries()) {
    for (const word of words) assert.equal(difficulty(word), tier);
  }
});
import { wordKey } from "../assets/party/words.js";
test("article, common plural and regional spelling equivalents", () => {
  for (const [x, y] of [
    ["movies", "movie"],
    ["buses", "bus"],
    ["cookies", "cookie"],
    ["rabbits", "rabbit"],
    ["doughnuts", "donut"],
    ["a dog", "dogs"],
    ["vampire at the dentist", "vampire at dentist"],
  ])
    assert.equal(wordKey(x), wordKey(y));
  assert.notEqual(wordKey("glass"), wordKey("glad"));
});
