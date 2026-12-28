const { chromium } = require("playwright");
const { host } = require("./lobby.cjs");
const assert = require("node:assert/strict");

(async () => {
  const browser = await chromium.launch();
  try {
    const errors = [];
    const online = process.argv[3] === "online";
    const phones = await Promise.all(
      [online ? { width: 1280, height: 720 } : { width: 320, height: 568 }, { width: 640, height: 320 }].map(
        (viewport) => browser.newPage({ viewport, hasTouch: true }),
      ),
    );
    for (const phone of phones) {
      phone.setDefaultTimeout(12000);
      phone.on("pageerror", (error) => errors.push(error.message));
    }
    const [owner, guest] = phones;
    await owner.goto(process.argv[2] + "/partygames/knockout");
    if (online) {
      await owner.click("#party");
      await owner.click("#online");
      await owner.fill("#hostName", "Berry");
      await owner.click("#hostForm button");
      await owner.waitForSelector(".gather");
    } else await host(owner, "knockout", "Berry");
    await guest.goto(owner.url());
    await guest.fill("#name", "Sky");
    await guest.click("#join button");
    if (online) await owner.click("#browseGames");
    await owner.click("#start");
    await owner.click("#skipTutorial");
    for (let round = 1; round <= 4; round++) {
      for (const phone of phones) {
        await phone.waitForSelector(".ko-handheld canvas");
        const layout = await phone.evaluate(() =>
          [".ko-handheld canvas", "#dash", "#stick"].map((selector) => {
            const rect = document.querySelector(selector).getBoundingClientRect();
            return rect.bottom <= innerHeight + 1 && rect.top >= 0 &&
              rect.right <= innerWidth + 1 && rect.left >= -1 && rect.width > 50;
          }),
        );
        assert(layout.every(Boolean), JSON.stringify(layout));
      }
      // Each player takes a turn steering out of the ring.
      // Give the creator the last three rounds to exercise the podium.
      const seat = round === 1 ? 0 : 1;
      const player = phones[seat];
      if (online && !seat) await player.keyboard.down("ArrowRight");
      else {
        const box = await player.locator("#stick").boundingBox();
        const angle = round * 0.61 + seat * Math.PI;
        await player.mouse.move(
          box.x + box.width * (0.5 + 0.4 * Math.cos(angle)),
          box.y + box.height * (0.5 + 0.4 * Math.sin(angle)),
        );
        await player.mouse.down();
      }
      await Promise.all(phones.map((p) => p.waitForSelector("#dash:enabled")));
      if (online && !seat) await player.keyboard.press("Space");
      else await player.tap("#dash");
      for (const phone of phones) {
        await phone.waitForSelector(".ko-results");
        assert.match(await phone.innerText(".ko-results h2"), phone === player ? /Sky|Berry/ : /You/);
      }
      if (online && !seat) await player.keyboard.up("ArrowRight");
      else await player.mouse.up();
    }
    await owner.waitForSelector(".ko-final #reset");
    await guest.waitForSelector(".ko-final");
    assert.equal(await guest.locator("#reset").count(), 0);
    await owner.reload();
    await owner.click(".ko-final #reset");
    await owner.waitForSelector("#start:enabled");
    await owner.click("#start");
    await owner.waitForSelector(".ko-handheld #reset");
    assert.equal(await guest.locator("#reset").count(), 0);
    owner.once("dialog", (dialog) => dialog.accept());
    await owner.click("#reset");
    await owner.waitForSelector("#start");
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})();
