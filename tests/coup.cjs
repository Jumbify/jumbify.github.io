const { chromium } = require("playwright");
const { host, finished } = require("./lobby.cjs");
const assert = require("node:assert/strict");

(async () => {
  const browser = await chromium.launch();
  const errors = [];
  async function open(width, height, url) {
    const page = await browser.newPage({ viewport: { width, height } });
    page.on("pageerror", e => errors.push(e.message));
    page.setDefaultTimeout(8000);
    await page.goto(url);
    return page;
  }
  try {
    const tv = await open(1280, 720, process.argv[2] + "/partygames/corporate-coup");
    await tv.click('[data-rules="coup"]');
    assert.equal(await tv.locator("#roundHelp").evaluate(el => el.scrollTop), 0);
    await tv.click("#roundHelp button");
    await host(tv, "coup");
    const phones = [];
    for (let i = 0; i < 5; i++) {
      const p = await open(320, 568, tv.url());
      await p.fill("#name", "Player" + i);
      await p.click("#join button");
      await p.waitForSelector("#room .person");
      phones.push(p);
    }
    await tv.click("#start");
    await tv.click("#skipTutorial");
    await tv.waitForSelector('[data-phase="nominate"]');
    assert.equal(await tv.locator(".cc-path i").count(), 11);
    await tv.emulateMedia({ reducedMotion: "reduce" });
    assert.equal(await tv.locator(".cc-art").evaluate(el =>
      getComputedStyle(el, "::before").animationName), "none");
    for (let step = 0; step < 55; step++) {
      const phase = await tv.getAttribute("body", "data-phase");
      if (phase === "report") break;
      assert.equal(await tv.locator(".cc-role, [data-order]").count(), 0);
      await Promise.all(phones.map(p => p.waitForSelector('[data-phase="' + phase + '"]')));
      const actors = [];
      for (const p of phones) if (await p.locator("[data-order]").count()) actors.push(p);
      if (phase === "ballot") {
        await Promise.all(actors.map(p => p.getByText("Approve", { exact: true }).click()));
      } else {
        assert.equal(actors.length, 1, phase);
        const p = actors[0];
        if (await p.locator(".cc-private").count()) {
          assert(!await p.locator("[data-order]").first().isVisible());
          await p.click(".cc-private summary");
        }
        if (["shortlist", "enact", "dismiss"].includes(phase)) p.once("dialog", d => d.accept());
        if (phase === "shortlist") assert.equal(await p.locator("[data-order]").count(), 3);
        await p.locator("[data-order]").first().click();
      }
      await tv.waitForFunction(old => document.body.dataset.phase !== old, phase);
    }
    await tv.waitForSelector('[data-phase="report"]');
    await tv.waitForSelector(".cc-verdict");
    assert.match(await tv.innerText(".cc-verdict"), /Player[0-4]/);
    await finished(tv, "coup");
    await tv.click("[data-history]");
    await tv.waitForSelector(".cc-history[open]");
    await tv.click(".cc-history button");
    for (const p of phones)
      assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await tv.click("#again");
    await tv.waitForSelector("#start");
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})();
