const { chromium } = require("playwright");
const assert = require("node:assert/strict");

(async () => {
  const browser = await chromium.launch();
  const errors = [];
  try {
    const phones = await Promise.all([320, 390, 360].map(async (width) => {
      const p = await browser.newPage({ viewport: { width, height: 700 } });
      p.setDefaultTimeout(7000);
      p.on("pageerror", (e) => errors.push(e.message));
      return p;
    }));
    const [owner, ...guests] = phones;
    await owner.goto(process.argv[2] + "/partygames/most-likely");
    await owner.click("article:visible .phones-only");
    await owner.fill("#hostName", "Fox");
    await owner.click("#hostForm button:first-child");
    await owner.waitForSelector("#qr canvas");
    await owner.getByText("Custom", { exact: true }).click();
    await owner.fill("#prompts textarea", "become a DJ\npaint a portrait");
    await owner.click("#prompts button:first-of-type");
    await owner.waitForSelector(".packlist button:last-child[aria-pressed=true]");
    for (const [i, p] of guests.entries()) {
      await p.goto(owner.url());
      await p.fill("#name", "Guest" + i);
      await p.click("#join button");
      await p.waitForSelector("#room .person");
      assert.equal(await p.locator("#start").count(), 0);
    }
    await owner.click("#start");
    await owner.click("#skipTutorial");
    for (const control of ["#next", "#again"]) {
      await owner.click('.picks button[data-index="0"]');
      await owner.waitForSelector(".likely-sealed");
      if (control === "#next") {
        await owner.reload();
        await owner.waitForSelector(".likely-sealed");
        await owner.waitForSelector("#reset");
      }
      for (const p of guests) await p.click('.picks button[data-index="0"]');
      for (const p of phones) {
        await p.waitForSelector(".award strong");
        assert.match(await p.innerText(".award"), /Fox/);
        assert.equal(await p.locator(control).count(), p === owner ? 1 : 0);
        assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      }
      await owner.click(control);
    }
    await owner.waitForSelector("#start:enabled");
    assert.equal(await owner.locator("#room .person").count(), 3);
    assert.deepEqual(errors, []);
    console.log("Phone host voted, rejoined, advanced and reopened the lobby.");
  } finally {
    await browser.close();
  }
})();
