const { chromium } = require("playwright");
const { host, finished } = require("./lobby.cjs");
const assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch();
  try {
    const errors = [];
    async function page(width) {
      const p = await browser.newPage({
        viewport: { width, height: 720 },
        hasTouch: true,
      });
      p.on("pageerror", (err) => errors.push(err.message));
      p.setDefaultTimeout(7000);
      return p;
    }
    const tv = await page(1280);
    await tv.goto(process.argv[2] + "/partygames");
    await tv.click("#fuseRules");
    await tv.click("#fuseHelp button");
    await host(tv, "short-fuse");
    await tv.waitForSelector("#qr canvas");
    const phones = [];
    for (let i = 0; i < 3; i++) {
      const p = await page(320);
      await p.addInitScript(() => {
        window.WebSocket = class extends WebSocket {
          constructor(url) {
            super(url);
            this.addEventListener(
              "message",
              (e) => (window.state = JSON.parse(e.data)),
            );
          }
        };
      });
      await p.goto(tv.url());
      await p.fill("#name", "Player" + i);
      await p.click("#join button");
      await p.waitForSelector(".crew");
      phones.push(p);
      if (i === 1) assert(await tv.isDisabled("#start"));
    }
    await tv.click("#start");
    await tv.click("#skipTutorial");
    await tv.waitForSelector(".sf-active");
    const holder = Number((await tv.innerText(".sf-active span")).at(-1));
    const p = phones[holder];
    await p.waitForSelector(".sf-grid");
    const cue = /The fuse is lit|Heating up|Any second now/;
    assert.match(await tv.innerText(".sf-hero"), cue);
    for (const phone of phones) {
      await phone.waitForSelector(".sf");
      assert.doesNotMatch(await phone.innerText("#room"), cue);
      assert.equal(await phone.locator(".sf[data-tempo]").count(), 0);
    }
    const task = await p.evaluate(() => state.task);
    await p.reload();
    await p.waitForSelector(".sf-grid");
    assert.deepEqual(await p.evaluate(() => state.task), task);
    for (const i of task.answer)
      await p.locator(".sf-grid button").nth(i).tap();
    await p.waitForSelector(".sf-pass button");
    assert.equal(await p.locator(".sf-pass button").count(), 2);
    assert.equal(await p.locator('.sf-pass button[data-lives="♥♥♥"]').count(), 2);
    const next = Number((await p.innerText(".sf-pass button")).at(-1));
    await p.locator(".sf-pass button").first().tap();
    await phones[next].waitForSelector(".sf-grid");
    // Nothing may cover a challenge while the fuse burns.
    assert.equal(await phones[next].locator(".wipe").count(), 0);
    await tv.reload();
    await tv.waitForSelector(".sf-active");
    assert.equal(await tv.innerText(".sf-active span"), "Player" + next);
    await tv.waitForSelector('[data-phase="blast"]', { timeout: 43000 });
    assert.equal(await tv.innerText(".sf-active b"), "♥♥");
    // The seat that lost a life starts in its old place and ends up last.
    const seats = () => tv.evaluate(() => ({
      names: [...document.querySelectorAll(".sf-seats span")].map((el) => el.textContent),
      moving: document.getAnimations().filter((a) => a.id === "rerank" && a.playState !== "finished").length,
      headline: getComputedStyle(document.querySelector(".sf-hero h2")).opacity,
    }));
    const ranked = (await seats()).names;
    assert.equal(ranked.at(-1), await tv.innerText(".sf-active span"));
    // A reload lands on the result instead of playing the blast again.
    await tv.reload();
    await tv.waitForSelector('[data-phase="blast"] .sf-hero');
    assert.deepEqual(await seats(), { names: ranked, moving: 0, headline: "1" });
    await tv.waitForSelector('[data-phase="lit"]');
    await Promise.all(phones.filter((q) => q !== p).map((q) => q.close()));
    await tv.waitForSelector('[data-phase="survivor"]', { timeout: 17500 });
    assert.match(
      await tv.innerText(".sf h2"),
      new RegExp("Player" + holder + " wins"),
    );
    await finished(tv, "fuse");
    await tv.click("#reset");
    await tv.waitForSelector("#qr canvas");
    // Refill the lobby, then simulate staggered socket closes during a Wi-Fi outage.
    for (const q of phones.filter((q) => q !== p)) {
      const replacement = await page(320);
      await replacement.goto(tv.url());
      await replacement.fill("#name", "Rejoin" + phones.indexOf(q));
      await replacement.click("#join button");
      await replacement.waitForSelector(".crew");
      phones[phones.indexOf(q)] = replacement;
    }
    await tv.click("#start");
    await tv.click("#skipTutorial");
    await tv.waitForSelector(".sf-active");
    for (const q of phones) {
      await q.close();
      await tv.waitForTimeout(400);
    }
    await tv.waitForSelector(".sf h2:has-text('Paused')");
    await tv.waitForSelector("#qr canvas", { timeout: 16000 });
    assert.deepEqual(errors, []);
    console.log("Short Fuse passed", task.kind);
  } finally {
    await browser.close();
  }
})();
