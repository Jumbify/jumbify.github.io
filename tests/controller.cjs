const { chromium } = require("playwright");
const assert = require("node:assert/strict");

(async () => {
  const browser = await chromium.launch();
  try {
    const tv = await browser.newPage({
      userAgent: "Mozilla/5.0 (Windows NT 10.0; Xbox; Xbox One) Edg/130",
      viewport: { width: 1280, height: 720 },
    });
    tv.setDefaultTimeout(5000);
    const hub = process.argv[2] + "/partygames";
    await tv.addInitScript(() => {
      const pad = { mapping: "standard", buttons: [], axes: [0, 0] };
      navigator.getGamepads = () => [pad];
      const frame = () => new Promise(requestAnimationFrame);
      window.press = async (key) => {
        if (key === "left") pad.axes[0] = -1;
        else pad.buttons[key] = { pressed: true };
        await frame();
        await frame();
        pad.buttons = [];
        pad.axes[0] = 0;
        await frame();
      };
    });
    const press = (key) => tv.evaluate((key) => window.press(key), key);
    await tv.goto(hub);
    assert(await tv.isVisible("#controllerHint"));
    await press(13);
    await tv.waitForSelector("#party:focus");
    await press(0);
    await tv.waitForSelector("#setup[open]");
    await tv.focus("#tvHost");
    await press(15);
    await tv.waitForSelector("#phonesOnly:focus");
    await press(1);
    assert.equal(await tv.locator("dialog[open]").count(), 0);
    const links = await tv
      .locator("#library h2 a")
      .evaluateAll((links) => links.map((a) => a.href));
    assert.equal(links.length, 12);
    await tv.focus("#appearance");
    const theme = () => tv.getAttribute("#appearance", "aria-pressed");
    const initial = await theme();
    await press(0);
    assert.notEqual(await theme(), initial);
    for (const url of links) {
      await tv.goto(url);
      await press(13);
      await tv.waitForSelector("#party:focus");
      await press(0);
      await tv.focus("#tvHost");
      await press(0);
      await tv.waitForSelector("#qr canvas");
      console.log(url, "hosted");
    }
    await tv.goto(hub);
    await tv.click("#party");
    await tv.click("#tvHost");
    await tv.waitForSelector("#qr canvas");

    for (let i = 0; i < 3; i++) {
      const phone = await browser.newPage();
      await phone.goto(tv.url());
      await phone.fill("#name", "Player" + i);
      await phone.click("#join button");
      await phone.waitForSelector("#room .person");
    }
    await tv.bringToFront();
    await tv.waitForSelector("#browseGames:enabled");
    await press(13);
    await tv.waitForSelector("#browseGames:focus");
    await press(0);
    await tv.waitForSelector("[data-pick]:focus");
    await press(0);
    await tv.waitForSelector("#start:focus");
    await press(0);
    await tv.waitForSelector(
      'body.shared[data-phase]:not([data-phase="lobby"])',
    );
  } finally {
    await browser.close();
  }
})();
