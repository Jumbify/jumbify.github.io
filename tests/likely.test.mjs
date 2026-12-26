import test from "node:test";
import assert from "node:assert/strict";
import { honored, likelyAward } from "../assets/party/likely.js";

const names = ["Tom", "Tom & Jerry", "Jerry", "Ann"];
test("a shared award becomes one sash per player", () => {
  assert.deepEqual(honored("Ann", names), ["Ann"]);
  assert.deepEqual(honored("Ann & Tom", names), ["Ann", "Tom"]);
  assert.deepEqual(honored("Tom & Jerry & Ann", ["Tom & Jerry", "Ann"]), ["Tom & Jerry", "Ann"]);
  assert.deepEqual(honored("Ann & Tom & Jerry", ["Ann", "Tom", "Tom & Jerry"]), ["Ann", "Tom & Jerry"]);
  assert.equal(honored("Someone", names), null);
});
test("names and titles are escaped, and an unknown name still gets a sash", () => {
  const html = likelyAward(
    { outcome: "<b>", award: "<i>", players: [{ name: "Ann" }] },
    (s) => s.replaceAll("<", "&lt;"),
  );
  assert.match(html, /&lt;b>/);
  assert.match(html, /&lt;i>/);
});
