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
    await tv.waitForSelector(".controls button:first-child:focus");
    await press(15);
    await tv.waitForSelector(".phones-only:focus");
    await press(15);
    await press(0);
    await tv.waitForSelector("dialog[open]");
    await press(1);
    assert.equal(await tv.locator("dialog[open]").count(), 0);
    await press("left");
    await press("left");
    await tv.waitForSelector(".controls button:first-child:focus");
    for (const button of await tv
      .locator(".controls button:first-child")
      .all()) {
      assert(await button.evaluate((el) => el === document.activeElement));
      await press(13);
    }
    const links = await tv
      .locator("#library h2 a")
      .evaluateAll((links) => links.map((a) => a.href));
    assert.equal(links.length, 10);
    await tv.focus("#appearance");
    const theme = () => tv.getAttribute("#appearance", "aria-pressed");
    const initial = await theme();
    await press(0);
    assert.notEqual(await theme(), initial);
    for (const url of links) {
      await tv.goto(url);
      await press(13);
      await tv.waitForSelector(".controls button:first-child:focus");
      await press(0);
      await tv.waitForSelector("#qr canvas");
      console.log(url, "hosted");
    }

    for (let i = 0; i < 3; i++) {
      const phone = await browser.newPage();
      await phone.goto(tv.url());
      await phone.fill("#name", "Player" + i);
      await phone.click("#join button");
      await phone.waitForSelector("#room .person");
    }
    await tv.bringToFront();
    await tv.waitForSelector("#start:focus");
    await press(0);
    await tv.waitForSelector(
      'body.shared[data-phase]:not([data-phase="lobby"])',
    );
  } finally {
    await browser.close();
  }
})();
