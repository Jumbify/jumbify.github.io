const { chromium } = require("playwright");
const assert = require("node:assert/strict");

(async () => {
  const browser = await chromium.launch();
  try {
    const url = process.argv[2] + "/partygames";
    for (const id of [
      "pinpoint",
      "agent",
      "create",
      "signal",
      "knockout",
      "short-fuse",
      "likely",
      "punch",
      "meld",
      "bluff",
    ]) {
      const tv = await browser.newPage();
      const phone = await browser.newPage();
      const requests = [];
      for (const page of [tv, phone]) {
        page.setDefaultTimeout(8000);
        page.on("request", (req) => {
          if (req.url().endsWith(".mp3"))
            requests.push(new URL(req.url()).pathname);
        });
      }
      await tv.addInitScript(() => {
        const start = AudioBufferSourceNode.prototype.start;
        window.songs = [];
        AudioBufferSourceNode.prototype.start = function (...args) {
          window.songs.push(this);
          return start.apply(this, args);
        };
      });
      await tv.goto(url);
      await tv.click("#" + id);
      await tv.waitForFunction(
        () => songs[0]?.loop && songs[0].context.state === "running",
      );
      await phone.goto(tv.url());
      await phone.fill("#name", "Jazz");
      await phone.click("#join button");
      await phone.waitForSelector(".person");
      await tv.waitForSelector(".person");
      assert.equal(await phone.locator("#music").count(), 0);
      assert.equal(await tv.evaluate(() => songs.length), 1);
      await tv.evaluate(() => {
        Object.defineProperty(document, "hidden", {
          configurable: true,
          value: true,
        });
        document.dispatchEvent(new Event("visibilitychange"));
      });
      await tv.waitForFunction(() => songs[0].context.state === "suspended");
      await tv.evaluate(() => {
        delete document.hidden;
        document.dispatchEvent(new Event("visibilitychange"));
      });
      await tv.waitForFunction(() => songs[0].context.state === "running");
      assert.equal(await tv.evaluate(() => songs.length), 1);
      await tv.click("#music");
      await tv.waitForFunction(() => songs[0].context.state === "suspended");
      await tv.reload();
      await tv.waitForSelector('#music[aria-pressed="false"]');
      const expected = {
        create: "doodle",
        "short-fuse": "knockout",
        pinpoint: "meld",
        agent: "signal",
      };
      assert.deepEqual(requests, [`/assets/party/music/${expected[id] || id}.mp3`]);
      await tv.click("#music");
      await tv.waitForFunction(() => songs[0]?.context.state === "running");
      await tv.close();
      await phone.close();
      console.log(id, "passed");
    }
  } finally {
    await browser.close();
  }
})();
