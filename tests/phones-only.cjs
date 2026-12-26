const { chromium } = require("playwright");
const assert = require("node:assert/strict");

(async () => {
  const browser = await chromium.launch();
  const errors = [];
  try {
    const phones = await Promise.all([360, 390, 375, 412].map(async width => {
      const page = await browser.newPage({ viewport: { width, height: 800 }, hasTouch: true });
      page.setDefaultTimeout(6000);
      page.on("pageerror", e => errors.push(e.message));
      return page;
    }));
    const [owner, ...guests] = phones;
    const hub = process.argv[2] + "/partygames";
    await owner.goto(hub);
    const links = await owner.locator("article h2 a").evaluateAll(nodes => nodes.map(a => a.href));
    assert.equal(links.length, 10);
    for (const link of links) {
      console.log(link);
      await owner.goto(link);
      await owner.click("article:visible .phones-only");
      await owner.fill("#hostName", "Taylor");
      await owner.click("#hostForm button");
      await owner.waitForSelector("#invite");
      assert(await owner.isDisabled("#start"));
      await owner.reload();
      await owner.waitForSelector("#qr canvas");
      await Promise.all(guests.map(async (guest, i) => {
        await guest.goto(owner.url());
        await guest.fill("#name", "Guest " + i);
        await guest.click("#join button");
        await guest.waitForSelector("#room .person");
        assert.equal(await guest.locator("#start").count(), 0);
      }));
      await owner.waitForSelector("#room .person:nth-child(4)");
      assert.equal(await owner.locator("#room .person").count(), 4);
      assert(await owner.evaluate(() => document.documentElement.scrollWidth <= innerWidth), link);
      await owner.click("#start");
      await owner.click("#skipTutorial");
      for (const page of phones) {
        await page.waitForSelector("body[data-phase]:not([data-phase=lobby],[data-phase=tutorial])");
        assert.equal(await page.locator("#room:empty").count(), 0);
      }
      assert.deepEqual(errors, []);
    }
  } finally {
    await browser.close();
  }
})();
