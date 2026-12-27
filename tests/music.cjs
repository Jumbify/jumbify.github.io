const { chromium } = require("playwright");
const { host } = require("./lobby.cjs");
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
      "duck",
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
      await host(tv, id);
      await tv.click("h3");
      await tv.waitForFunction(
        () => songs[0]?.loop && songs[0].context.state === "running",
      );
      // Compare short energy windows so encoder delays of a few samples
      // cannot hide a duplicated first half.
      const { duration, correlation } = await tv.evaluate(() => {
        const buffer = songs[0].buffer;
        const data = buffer.getChannelData(0);
        const half = Math.floor(data.length / 2);
        const width = Math.round(buffer.sampleRate / 20);
        let first = 0,
          second = 0,
          product = 0;
        for (let i = 0; i + width <= half; i += width) {
          let a = 0,
            b = 0;
          for (let j = i; j < i + width; j++) {
            a += data[j] ** 2;
            b += data[j + half] ** 2;
          }
          first += a * a;
          second += b * b;
          product += a * b;
        }
        return {
          duration: buffer.duration,
          correlation: product / Math.sqrt(first * second),
        };
      });
      const bpm = {
        create: 120,
        knockout: 128,
        duck: 128,
        "short-fuse": 128,
        signal: 112,
        agent: 112,
        likely: 116,
        punch: 120,
        meld: 108,
        pinpoint: 108,
        bluff: 124,
      };
      const seconds = (64 * 4 * 60) / bpm[id];
      assert.ok(Math.abs(duration - seconds) < 0.05, id + " needs 64 bars");
      assert.ok(correlation < 0.95, id + " repeats the first half");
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
        duck: "knockout",
        pinpoint: "meld",
        agent: "signal",
      };
      assert.deepEqual(requests, [
        `/assets/party/music/${expected[id] || id}.mp3`,
      ]);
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
