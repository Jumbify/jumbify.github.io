import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { slideMs, tutorialMs } from "../assets/party/tutorial.js";

const catalog = readFileSync("dist/partygames.html", "utf8");
for (const [, slug] of catalog.matchAll(
  /<h2>\s*<a href="\/partygames\/([a-z-]+)"/g,
)) {
  test(slug + " has a complete animated demo", async () => {
    const { default: slides } = await import(
      "../dist/assets/js/tutorials/" + slug + ".js"
    );
    assert.equal(slides.length * slideMs, tutorialMs);
    for (const { title, text, art } of slides) {
      assert(title && title.length <= 26);
      assert(text && text.length <= 85);
      assert.match(art, /<svg [^>]*viewBox="0 0 480 240"/);
      assert.match(art, /<animate/);
      assert.match(art, /aria-label(?:ledby)?="/);
      assert.doesNotMatch(art, /<script|<foreignObject|\son\w+=|href="(?!#)/i);
    }
  });
}
