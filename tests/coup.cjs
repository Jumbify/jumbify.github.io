const { chromium } = require("playwright");
const { finished } = require("./lobby.cjs");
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
    await tv.click("#party");
    await tv.click("#tvHost");
    await tv.waitForSelector(".gather #qr canvas");
    await tv.getByText("You need 5 players to start Corporate Coup.").waitFor();
    const phones = [];
    for (let i = 0; i < 5; i++) {
      const p = await open(320, 568, tv.url());
      await p.fill("#name", "Player" + i);
      await p.click("#join button");
      await p.waitForSelector("#room .person");
      if (i === 1) {
        await tv.getByText("You need 3 more players to start Corporate Coup.").waitFor();
        assert(await tv.isDisabled("#browseGames"));
        assert(await tv.isVisible("#allGames"));
      }
      phones.push(p);
    }
    await tv.click("#browseGames");
    await phones[0].getByText("Keep your screen private.", { exact: true }).waitFor();
    await tv.click("#start");
    await tv.click("#skipTutorial");
    await tv.waitForSelector('[data-phase="nominate"]');
    assert.equal(await tv.locator(".cc-path i").count(), 11);
    await tv.emulateMedia({ reducedMotion: "reduce" });
    assert.equal(await tv.locator(".cc-art").evaluate(el =>
      getComputedStyle(el, "::before").animationName), "none");
    const clearReveal = p => p.waitForSelector(".cc-reveal", { state: "hidden" });
    for (let step = 0; step < 55; step++) {
      const phase = await tv.getAttribute("body", "data-phase");
      await clearReveal(tv);
      if (phase === "report") break;
      assert.equal(await tv.locator(".cc-role, [data-order]").count(), 0);
      await Promise.all(phones.map(p => p.waitForSelector('[data-phase="' + phase + '"]')));
      await Promise.all(phones.map(clearReveal));
      const actors = [];
      for (const p of phones) if (await p.locator("[data-order]").count()) actors.push(p);
      if (phase === "ballot") {
        await Promise.all(actors.map(p => p.click('[data-order="true"]')));
      } else {
        assert.equal(actors.length, 1, phase);
        const p = actors[0];
        if (await p.locator(".cc-private").count()) {
          assert(!await p.locator("[data-order]").first().isVisible());
          await p.click(".cc-private summary");
        }
        if (phase === "shortlist") assert.equal(await p.locator("[data-order]").count(), 3);
        await p.locator("[data-order]").first().click();
        if (!["peek", "finding", "veto"].includes(phase)) await p.click("[data-confirm]");
      }
      await tv.waitForFunction(old => document.body.dataset.phase !== old, phase);
      if (["ballot", "enact", "dismiss"].includes(phase)) {
        await tv.waitForSelector(".cc-reveal");
        assert(await tv.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      }
    }
    await tv.waitForSelector('[data-phase="report"]');
    await tv.waitForSelector(".cc-verdict");
    assert.match(await tv.innerText(".cc-verdict"), /Player[0-4]/);
    await finished(tv, "coup");
    await tv.click("[data-history]");
    await tv.waitForSelector(".cc-history[open]");
    await tv.click(".cc-history button");
    for (const p of phones) {
      await p.getByText(/You (won|lost)/i).first().waitFor();
      assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    }
    await tv.click("#again");
    await tv.waitForSelector("#start");
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})();
