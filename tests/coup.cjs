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
    for (let i = 0; i < 4; i++) {
      await Promise.all(phones.map(p => p.waitForSelector('[data-phase="nominate"]')));
      assert.equal(await tv.locator(".cc-role").count(), 0);
      const chairs = await Promise.all(phones.map(p => p.locator("[data-order]").count()));
      await phones[chairs.indexOf(4)].locator("[data-order]").first().click();
      await Promise.all(phones.map(p => p.getByText("Approve", { exact: true }).click()));
      await Promise.all(phones.map(p => p.waitForSelector('[data-phase="sign"]')));
      const officers = [];
      for (const p of phones) if (await p.locator("[data-order]").count()) officers.push(p);
      assert.equal(officers.length, 2);
      await officers[0].click('[data-order="true"]');
      await officers[1].click('[data-order="true"]');
      if (i < 2) await Promise.all(phones.map(p => p.getByText("Audit", { exact: true }).click()));
    }
    await tv.getByText("Employees win!").waitFor();
    await finished(tv, "coup");
    for (const p of phones)
      assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await tv.click("#again");
    await tv.waitForSelector("#start");
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})();
