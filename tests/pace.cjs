const { chromium } = require("playwright");
const { host } = require("./lobby.cjs");
const assert = require("node:assert/strict");

(async () => {
  const browser = await chromium.launch();
  try {
    const errors = [];
    const pages = await Promise.all(
      [1280, 320, 360, 390].map(async (width) => {
        const p = await browser.newPage({ viewport: { width, height: 720 } });
        p.on("pageerror", (e) => errors.push(e.message));
        return p;
      }),
    );
    const [tv, a, b, writer] = pages;
    await tv.goto(process.argv[2] + "/partygames");
    await host(tv, "bluff");
    const selected = "#pace button[aria-pressed=true]";
    await tv.waitForSelector(selected + ':text("Medium")');
    for (const pace of ["Slow", "Fast", "Medium"]) {
      await tv.click('#pace button:text("' + pace + '")');
      await tv.waitForSelector(selected + ':text("' + pace + '")');
    }
    for (const [i, p] of pages.slice(1).entries()) {
      await p.goto(tv.url());
      await p.fill("#name", "Fox" + i);
      await p.click("#join button");
      await p.waitForSelector(".person");
      assert.equal(await p.locator("#pace").count(), 0);
    }
    await tv.click("#start");
    await tv.click("#skipTutorial");
    const input = writer.locator(".round input");
    await input.fill("A convincing bluff");
    for (const [i, p] of [a, b].entries()) {
      await p.fill(".round input", "Bluff " + i);
      await p.click(".round form button");
      await p.waitForSelector(".round form", { state: "detached" });
      if (!i) assert.equal(await p.locator("#hurry").count(), 0);
    }
    await writer.waitForSelector('#clock:text("Untimed")');
    assert.equal(await writer.locator("#hurry button").count(), 0);
    assert.equal(await tv.locator("#hurry button").count(), 0);
    assert(await a.locator("#hurry button").isDisabled());
    await a.click("#hurry button:enabled");
    await b.waitForSelector('#hurry button:text("1 of 2")');
    assert.equal(await input.inputValue(), "A convincing bluff");
    assert.equal(await writer.innerText("#clock"), "Untimed");
    await b.click("#hurry button");
    await writer.waitForSelector('#hurry:text("Countdown started")');
    assert.match(await writer.innerText("#clock"), /^(19|20)s$/);
    await tv.waitForSelector('[data-phase="vote"]');
    await a.waitForSelector(".picks");
    assert.match(await a.innerText(".picks"), /CONVINCING BLUFF/i);
    assert.equal(await tv.locator("#hurry").count(), 0);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})();
