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
    assert.equal(links.length, 12);
    const trial = process.argv.includes("--trial");
    for (const [index, link] of links.entries()) {
      console.log(link);
      await owner.goto(link);
      await owner.click("#party");
      await owner.click("#phonesOnly");
      await owner.fill("#hostName", "Taylor");
      await owner.click("#hostForm button");
      await owner.waitForSelector("#invite");
      assert(await owner.isDisabled("#browseGames"));
      await owner.reload();
      await owner.waitForSelector("#qr canvas");
      await Promise.all(guests.map(async (guest, i) => {
        await guest.goto(owner.url());
        await guest.fill("#name", "Guest " + i);
        await guest.click("#join button");
        await guest.waitForSelector("#room .person");
        assert.equal(await guest.locator("#browseGames").count(), 0);
      }));
      await owner.waitForSelector("#room .person:nth-child(4)");
      // A game's own page suggests that game once everyone is in.
      assert(await owner.isVisible("#allGames"));
      await owner.click("#browseGames");
      await owner.waitForSelector("#start");
      assert(owner.url().startsWith(link + "?room="));
      assert.equal(await owner.locator("#room .person").count(), 4);
      assert(await owner.evaluate(() => document.documentElement.scrollWidth <= innerWidth), link);
      if (trial) {
        assert.match(await owner.innerText("#playCount"), index === 3 ? /Free games used/ : new RegExp((3 - index) + " free"));
        if (index === 3) {
          await owner.click("#start");
          await owner.waitForSelector("#buyPass");
          assert.match(await owner.innerText("#buyPass"), /7.99/);
          assert.equal(await owner.getAttribute("body", "data-phase"), "lobby");
          await guests[0].click("#openPass");
          await guests[0].fill("#passCode", "invalid");
          await guests[0].click("#restorePass button");
          await guests[0].waitForSelector("#passMessage:not(:empty)");
          assert.match(await guests[0].innerText("#passMessage"), /invalid/);
          await guests[0].goto(hub);
          await guests[0].waitForSelector("#playCount");
          assert.match(await guests[0].innerText("#playCount"), /3 free/);
          assert.deepEqual(errors, []);
          break;
        }
      }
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
