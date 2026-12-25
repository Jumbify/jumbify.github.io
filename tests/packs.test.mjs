import { test } from "node:test";
import assert from "node:assert/strict";
import { packs, pool, clean, choices } from "../packs.mjs";

test("each pack supports three full rounds with ten players", () => {
  for (const name of Object.keys(packs)) {
    const all = pool([name], []);
    const used = [];
    for (let i = 0; i < 30; i++) {
      const options = choices(all, used);
      assert.equal(options.length, 3);
      assert.equal(new Set(options).size, options.length);
      for (const option of options) {
        assert(all.includes(option));
        assert(!used.includes(clean(option)));
      }
      used.push(clean(options.at(-1)));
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
