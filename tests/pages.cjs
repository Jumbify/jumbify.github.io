const { chromium } = require("playwright");
const { host } = require("./lobby.cjs");
const assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch();
  try {
    const tv = await browser.newPage({
      viewport: { width: 1280, height: 720 },
    });
    await tv.emulateMedia({ colorScheme: "light" });
    const hub = process.argv[2] + "/partygames";
    const errors = [];
    tv.setDefaultTimeout(8000);
    tv.on("pageerror", (e) => errors.push(e.message));
    for (const slug of [
      "knockout",
      "party-rush",
      "odd-duck",
      "short-fuse",
      "doodle-dash",
      "signal-lost",
      "most-likely",
      "punchline",
      "bluff-bowl",
      "corporate-coup",
      "double-agent",
      "pinpoint",
      "mind-meld",
    ]) {
      await tv.goto(hub);
      const toggle = tv.getByRole("button", { name: "Dark mode" });
      assert.equal(await toggle.getAttribute("aria-pressed"), "false");
      await toggle.click();
      const url = hub + "/" + slug;
      const link = tv.locator('h2 a[href="/partygames/' + slug + '"]');
      const name = await link.textContent();
      await link.click();
      await tv.waitForURL(url);
      assert.equal(await tv.locator("article:visible").count(), 1);
      assert.equal(await tv.innerText("h1"), name);
      assert.equal(await toggle.getAttribute("aria-pressed"), "true");
      await tv.setViewportSize({ width: 320, height: 600 });
      assert(await toggle.isVisible());
      assert(
        await tv.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        slug,
      );
      await tv.setViewportSize({ width: 1280, height: 720 });
      assert(await tv.isVisible("#party"));
      await host(tv, await tv.getAttribute("article:not([hidden])", "data-game"));
      await tv.waitForSelector("#qr canvas");
      assert(tv.url().startsWith(url + "?room="));
      await tv.reload();
      await tv.waitForSelector("#qr canvas");
      assert.equal(await toggle.getAttribute("aria-pressed"), "true");
      const panel = tv.locator(".lobby .panel").last();
      const background = () => panel.evaluate(el => getComputedStyle(el).background);
      const dark = await background();
      await toggle.press("Enter");
      assert.notEqual(await background(), dark, slug);
      assert.equal(await toggle.getAttribute("aria-pressed"), "false");
      console.log(slug, "passed");
    }
    const phones = [];
    for (let i = 0; i < 3; i++) {
      const p = await browser.newPage();
      await p.addInitScript(() => {
        const Native = window.WebSocket;
        window.WebSocket = class extends Native {
          constructor(url) {
            super(window.blocked ? "ws://localhost:1" : url);
            window.currentSocket = this;
          }
        };
      });
      await p.goto(i === 0 ? hub + new URL(tv.url()).search : tv.url());
      await p.fill("#name", "Fox" + i);
      await p.click("#join button");
      await p.waitForSelector("#room .person");
      phones.push(p);
    }
    await tv.click("#start");
    await tv.click("#skipTutorial");
    const lost = phones[0];
    await lost.waitForSelector(".round input");
    await lost.evaluate(() => {
      window.blocked = true;
      window.currentSocket.close();
    });
    for (const p of phones.slice(1)) {
      await p.fill(".round input", "dog");
      await p.click(".round form button");
    }
    await tv.waitForSelector('[data-phase="report"]', { timeout: 19000 });
    await lost.waitForTimeout(5000);
    await lost.evaluate(() => {
      window.blocked = false;
      window.dispatchEvent(new Event("online"));
    });
    await lost.waitForSelector('[data-phase="report"]', { timeout: 8000 });
    await tv.click("#next");
    await lost.waitForSelector(".round input");
    assert.deepEqual(errors, []);
    console.log("Long disconnect, early finish and return passed");
  } finally {
    await browser.close();
  }
})();
