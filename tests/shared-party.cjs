const { chromium } = require("playwright");
const assert = require("node:assert/strict");

(async () => {
  const browser = await chromium.launch();
  const errors = [];
  try {
    const hub = process.argv[2] + "/partygames";
    for (const phones of [false, true]) {
      const mobile = { width: 360, height: 800 };
      const host = await browser.newPage({
        viewport: phones ? mobile : { width: 1280, height: 720 },
      });
      const guest = await browser.newPage({ viewport: mobile });
      for (const page of [host, guest]) {
        page.on("pageerror", e => errors.push(e.message));
        page.setDefaultTimeout(5000);
      }
      await host.goto(hub);
      for (const [width, height] of [[320, 568], [568, 320], [1024, 768]]) {
        await guest.setViewportSize({ width, height });
        await guest.goto(hub);
        const box = await guest.locator("#join").boundingBox();
        assert(box.y + box.height <= height, "Join fits at width " + width);
        assert(await guest.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      }
      await guest.setViewportSize(mobile);
      await guest.fill("#code", "ab2cd");
      assert.equal(await guest.inputValue("#code"), "AB2CD");
      if (phones) {
        await host.click("#partyHost .phones-only");
        await host.fill("#hostName", "Taylor");
        await host.click("#hostForm button");
      } else await host.click("#party");
      await host.waitForSelector("#gameChoices button");
      const invite = host.url();
      await host.focus('[data-pick="likely"]');
      await guest.goto(invite);
      await guest.waitForSelector("#name:focus");
      assert(await guest.isHidden("#partyHost"));
      assert(await guest.isHidden("#library"));
      assert.equal(await guest.inputValue("#code"), new URL(invite).searchParams.get("room"));
      await guest.fill("#name", "Casey");
      await guest.click("#join button");
      await guest.waitForSelector("#room .person");
      assert.equal(await guest.locator("#gameChoices").count(), 0);
      assert.match(await guest.innerText(".crew"), /Casey \(you\)/);
      await host.waitForSelector(".crew .person", { state: "visible" });
      await host.getByText("Casey", { exact: true }).waitFor();
      assert(await host.isVisible('[data-pick="likely"]:focus'));
      assert(await host.isVisible("#invite"));
      await host.reload();
      await host.waitForSelector("#gameChoices button");
      assert.equal(await host.locator("#gameChoices button").count(), 10);
      for (const id of ["likely", "knockout", "signal", "create"]) {
        await host.click('[data-pick="' + id + '"]');
        await host.waitForSelector("#start");
        await guest.waitForURL(host.url());
        assert.equal(await guest.locator("#changeGame").count(), 0);
        assert.equal(await host.locator(".crew .person").count(), phones ? 2 : 1);
        assert(await host.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        await host.click("#changeGame");
        await guest.waitForURL(invite);
        await host.waitForSelector("#gameChoices button");
        assert(await host.locator(".crew").getByText("Casey").isVisible());
        assert.deepEqual(errors, []);
      }
      await guest.close();
      await host.close();
    }
  } finally {
    await browser.close();
  }
})();
