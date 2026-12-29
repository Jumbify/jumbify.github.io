const { chromium } = require("playwright");
const { host } = require("./lobby.cjs");
const assert = require("node:assert/strict");

(async () => {
  const browser = await chromium.launch();
  try {
    const errors = [];
    const owner = await browser.newPage({
      viewport: { width: 320, height: 568 },
      hasTouch: true,
    });
    const guest = await browser.newPage({
      viewport: { width: 640, height: 320 },
    });
    for (const page of [owner, guest]) {
      page.on("pageerror", (error) => errors.push(error.message));
      page.setDefaultTimeout(12000);
    }
    await owner.goto(process.argv[2] + "/partygames/party-rush");
    await host(owner, "rush", "Berry");
    await guest.goto(owner.url());
    await guest.fill("#name", "Sky");
    await guest.click("#join button");
    const encore = process.argv.includes("--encore");
    if (encore) await owner.click("#cupChoice");
    await owner.click("#start");
    await owner.click("#skipTutorial");
    for (const page of [owner, guest]) {
      await page.waitForSelector(".ko-handheld[data-cue=go]");
      assert.match(await page.innerText(".ko-handheld p"), /gold stars/);
      for (const selector of ["canvas", "#stick", "#dash"]) {
        const box = await page
          .locator(".ko-handheld " + selector)
          .boundingBox();
        assert(
          box.y >= -1 && box.y + box.height <= page.viewportSize().height + 1,
        );
      }
    }
    assert.equal(
      await guest
        .locator(".ko-handheld p")
        .evaluate((p) => getComputedStyle(p).color),
      "rgb(255, 255, 255)",
    );
    await owner.touchscreen.tap(
      ...(await owner.locator("#dash").evaluate((el) => {
        const b = el.getBoundingClientRect();
        return [b.x + b.width / 2, b.y + b.height / 2];
      })),
    );
    await guest.keyboard.down("ArrowRight");
    await guest.click("#dash");
    await guest.keyboard.up("ArrowRight");
    const url = guest.url();
    const guestPresent = (alive) =>
      owner.waitForFunction(
        (expected) =>
          JSON.parse(sessionStorage.getItem("party-arcade"))?.world.bodies[1]
            .alive === expected,
        alive,
      );
    await guest.goto("about:blank");
    await guestPresent(false);
    await guest.goto(url);
    await guestPresent(true);
    await guest.waitForSelector(".ko-handheld[data-cue=go]");
    await guest.waitForSelector(".ko-verdict", { timeout: 28000 });
    const played = new Set(["Star Scramble arena"]);
    const full = process.argv.includes("--full");
    for (let round = 2; round <= (full ? 10 : 2); round++) {
      await owner.waitForSelector(".ko-handheld canvas");
      const name = await owner.getAttribute(
        ".ko-handheld canvas",
        "aria-label",
      );
      console.log(round, name);
      assert(!played.has(name));
      played.add(name);
      await guest.waitForSelector(`canvas[aria-label="${name}"]`);
      if (!full) break;
      await owner.waitForSelector(".ko-handheld[data-cue=go]");
      await owner.click("#dash");
      await guest.waitForSelector(".ko-verdict", { timeout: 28000 });
      await owner.waitForSelector(".ko-verdict");
    }
    if (full) {
      await owner.waitForSelector(".ko-final");
      assert(played.has("Tower Trouble arena") === encore);
      assert(
        played.has("Balloon Business arena") && played.has("Quick Draw arena"),
      );
      assert.match([...played].at(-1), /Crown Chase|Laser Sweep|Ink Rink/);
    } else owner.once("dialog", (dialog) => dialog.accept());
    await owner.click("#reset");
    await guest.waitForSelector(".person");
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})();
