// Run against a local Worker with a TV, a direct controller and a relay controller.
const { chromium } = require("playwright");
const { host } = require("./lobby.cjs");
const assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    const errors = [];
    const tv = await browser.newPage({
      viewport: { width: 1280, height: 720 },
    });
    const phones = await Promise.all(
      [
        { width: 390, height: 844 },
        { width: 640, height: 320 },
      ].map((viewport) => browser.newPage({ viewport, hasTouch: true })),
    );
    await phones[1].addInitScript(() => {
      window.RTCPeerConnection = undefined;
    });
    for (const page of [tv, ...phones]) {
      page.setDefaultTimeout(15000);
      page.on("pageerror", (e) => errors.push(e.message));
    }
    await tv.goto(process.argv[2] + "/partygames");
    await host(tv, "rush");
    for (const [i, p] of phones.entries()) {
      await p.goto(tv.url());
      await p.fill("#name", i ? "Sky" : "Berry");
      await p.click("#join button");
      await p.waitForSelector(".person");
    }
    await tv.click("#start");
    await tv.click("#skipTutorial");
    await tv.waitForSelector('.ko-stage canvas[data-splash="1"]');
    for (const p of phones) {
      await p.waitForSelector(
        '.ko-handheld[data-cue="go"] canvas[data-splash="1"]',
      );
      const b = await p.locator("#dash").boundingBox();
      assert(b.y >= 0 && b.y + b.height <= p.viewportSize().height + 1);
    }
    await phones[1].keyboard.down("ArrowRight");
    await phones[1].click("#dash");
    await tv.waitForFunction(
      () =>
        JSON.parse(sessionStorage.getItem("party-arcade"))?.world.bodies[1].x >
        215,
    );
    await phones[1].keyboard.up("ArrowRight");
    if (process.env.SHOTS)
      for (const [i, p] of [tv, ...phones].entries())
        await p.screenshot({
          path: process.env.SHOTS + "/shared" + i + ".png",
        });
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})();
