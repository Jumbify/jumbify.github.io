// Full rooms with awkward names: every TV screen must fit without scrolling.
const { chromium } = require("playwright");
const { host } = require("./lobby.cjs");
const assert = require("node:assert/strict");
const url = process.argv[2] + "/partygames";
const tvs = [
  [1280, 720],
  [1920, 1080],
  [3840, 2160],
];
const long = "An answer that rambles on and on until it reaches the hundred character limit of this little box ok";
(async () => {
  const browser = await chromium.launch();
  const errors = [];
  async function open(viewport) {
    const page = await browser.newPage({ viewport });
    await page.addInitScript(() => {
      const Socket = window.WebSocket;
      window.sockets = [];
      window.WebSocket = class extends Socket {
        constructor(url) {
          super(url);
          window.sockets.push(this);
        }
      };
    });
    page.setDefaultTimeout(15000);
    page.on("pageerror", (e) => errors.push(e.message));
    return page;
  }
  async function join(room, name, viewport = { width: 320, height: 568 }) {
    const page = await open(viewport);
    await page.goto(room);
    await page.fill("#name", name);
    await page.click("#join button");
    return page;
  }
  async function room(game, count) {
    const tv = await open({ width: 1280, height: 720 });
    await tv.goto(url);
    await host(tv, game);
    await tv.waitForSelector("#qr canvas");
    const phones = [];
    for (let i = 0; i < count; i++) {
      const size = i % 2 ? { width: 740, height: 340 } : undefined;
      phones.push(await join(tv.url(), i ? "Christopher W" + i : "W".repeat(16), size));
      await phones[i].waitForSelector("#room .person");
    }
    return [tv, phones];
  }
  async function fits(tv, phones, label) {
    for (const [width, height] of tvs) {
      await tv.setViewportSize({ width, height });
      await tv.waitForTimeout(150);
      const page = await tv.evaluate(() => [
        document.documentElement.scrollWidth - innerWidth,
        document.documentElement.scrollHeight - innerHeight,
      ]);
      assert(page[0] <= 0 && page[1] <= 0, `${label} overflows ${width}: ${page}`);
    }
    for (const phone of phones.slice(0, 2)) {
      const [spare, panel] = await phone.evaluate(() => [
        innerWidth - document.documentElement.scrollWidth,
        document.querySelector("#room .panel").getBoundingClientRect().width / innerWidth,
      ]);
      assert(spare >= 0, label + " scrolls sideways on a phone");
      assert(panel > 0.85, label + " wastes the width of a phone");
    }
    console.log(label, "fits");
  }
  try {
    let [tv, phones] = await room("short-fuse", 12);
    await fits(tv, phones, "Short Fuse lobby");
    await tv.click("#start");
    await tv.click("#skipTutorial");
    await tv.waitForSelector(".sf-active");
    await fits(tv, phones, "Short Fuse match");
    await Promise.all([tv, ...phones].map(p => p.close()));

    [tv, phones] = await room("pinpoint", 12);
    await fits(tv, phones, "Pinpoint lobby");
    await tv.click("#start");
    await tv.click("#skipTutorial");
    await phones[0].waitForSelector("#clueReady");
    await fits(tv, phones, "Pinpoint clue");
    await phones[0].click("#clueReady");
    await phones[1].waitForSelector("#dial");
    await fits(tv, phones, "Pinpoint guesses");
    // Phone 1 is held sideways. The timed button must not need a scroll.
    assert(await phones[1].locator("#lockPin").evaluate(
      (b) => b.getBoundingClientRect().bottom <= innerHeight), "Lock in is off screen");
    await Promise.all(phones.slice(1).map(async (p, i) => {
      await p.fill("#dial", String(81 + Math.min(i, 9)));
      await p.click("#lockPin");
    }));
    await tv.waitForSelector('[data-phase="report"]');
    assert.equal(await tv.locator(".pin-mark").count(), 10);
    assert.equal(await tv.locator(".pin-slice").count(), 11);
    await tv.waitForSelector(".standings");
    // Ten numbers in a row, one chosen twice: no label may cover another.
    await tv.waitForTimeout(4000);
    const heads = await tv.locator(".pin-head").evaluateAll(nodes => nodes.map(n => {
      const { x, y, width } = n.getBoundingClientRect();
      return [x, y, width];
    }));
    for (const [i, a] of heads.entries()) for (const b of heads.slice(i + 1))
      assert(Math.hypot(a[0] - b[0], a[1] - b[1]) > a[2] * 0.93, "guess labels overlap");
    await fits(tv, phones, "Pinpoint results");
    await Promise.all([tv, ...phones].map(p => p.close()));

    // Without the art giving way, Start fell off a full lobby.
    for (const [game, count] of [["likely", 16], ["punch", 8], ["signal", 10]]) {
      [tv, phones] = await room(game, count);
      await fits(tv, phones, game + " lobby");
      await Promise.all([tv, ...phones].map((p) => p.close()));
    }

    [tv, phones] = await room("bluff", 12);
    await fits(tv, phones, "Bluff Bowl lobby");
    await tv.click("#start");
    await tv.click("#skipTutorial");
    await Promise.all(phones.map((p) => p.waitForSelector(".round input")));
    await fits(tv, phones, "Bluff Bowl writing");
    assert.equal(await tv.locator(".roster span").count(), 12);
    for (const [i, p] of phones.entries()) {
      await p.fill(".round input", i + long.slice(0, 98));
      await p.click(".round form button");
    }
    await tv.waitForSelector('[data-phase="vote"]');
    // A locked seat could reveal who wrote the truth.
    assert.equal(await tv.locator(".roster").count(), 0);
    await fits(tv, phones, "Bluff Bowl voting");
    await Promise.all(phones.map((p) => p.locator(".picks button:enabled").first().click()));
    await tv.waitForSelector('[data-phase="report"]');
    await tv.setViewportSize({ width: 1280, height: 720 });
    const type = await tv.evaluate(() => {
      // Questions are drawn at random, so stand in one that takes two lines.
      document.querySelector(".round h2").textContent =
        "Some of an inventor’s ashes were buried in what food container that they designed, sold and loved?";
      const size = () => {
        dispatchEvent(new Event("resize"));
        return document.querySelector("#room .panel").style.fontSize;
      };
      // Hold a row below the screen, as when the last place takes the lead.
      const row = document.querySelector(".standings > :last-child");
      const move = row.animate([{ transform: "translateY(400%)" }, {}], { duration: 1e6 });
      const moving = size();
      move.cancel();
      for (const a of document.getAnimations()) if (a.id === "rerank") a.finish();
      return [moving, size()];
    });
    assert.equal(type[0], type[1], "moving rows change the type size");
    await fits(tv, phones, "Bluff Bowl results");
    await tv.waitForSelector(".bb-truth .bb-face", { state: "visible" });
    assert.match(await tv.locator(".answers > div").last().innerText(), /The truth/);
    await fits(tv, phones, "Bluff Bowl truth");
    await Promise.all([tv, ...phones].map((p) => p.close()));

    [tv, phones] = await room("likely", 16);
    await tv.click("#start");
    await tv.click("#skipTutorial");
    await phones[0].waitForSelector(".picks button");
    await fits(tv, phones, "Most Likely voting");
    await Promise.all([tv, ...phones].map((p) => p.close()));

    // A full pool, then everyone tied at the end.
    [tv, phones] = await room("duck", 8);
    await tv.click("#start");
    await tv.click("#skipTutorial");
    await tv.waitForSelector(".od-stage canvas");
    const tidy = async (label) => {
      for (const [width, height] of [...tvs, [1024, 768]]) {
        await tv.setViewportSize({ width, height });
        await tv.waitForTimeout(150);
        const cut = await tv.evaluate(() => [
          document.documentElement.scrollWidth - innerWidth,
          document.documentElement.scrollHeight - innerHeight,
          ...[...document.querySelectorAll(".od-duck, .od-stage aside > *, .od-verdict > *")]
            .map((el) => el.getBoundingClientRect())
            .map((r) => Math.max(-r.left, -r.top, r.right - innerWidth, r.bottom - innerHeight)),
        ]);
        if (process.env.SHOTS) await tv.screenshot({ path: `${process.env.SHOTS}/${label.replaceAll(" ", "-")}-${width}.png` });
        assert(cut.every((n) => n <= 1), `${label} is cut off at ${width}: ${cut}`);
      }
      console.log(label, "fits");
    };
    await tidy("Odd Duck pool");
    for (let round = 1; round <= 3; round++) {
      await tv.waitForSelector(".od-stage canvas");
      await tv.evaluate((next) => {
        const [, turn] = document.body.dataset.scene.match(/^playing\d(\d+)$/);
        const tasks = Array(8).fill(next ? 3 : 0);
        window.sockets.at(-1).send(JSON.stringify({ type: "finish", tasks, hits: next ? next.map((k) => [k]) : tasks.map(() => []), wrong: Array(8).fill(0), turn: +turn }));
      }, round === 3 ? [1, 2, 3, 4, 5, 6, 7, 0] : null);
      await tv.waitForSelector(".od-results");
    }
    await tv.waitForTimeout(2500);
    assert.equal(await tv.locator(".od-duck").count(), 8);
    await tidy("Odd Duck tie");
    for (const phone of phones.slice(0, 2)) {
      if (process.env.SHOTS) await phone.screenshot({ path: `${process.env.SHOTS}/tie${phones.indexOf(phone)}.png` });
      assert(await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    }
    await Promise.all([tv, ...phones].map((p) => p.close()));

    [tv, phones] = await room("knockout", 2);
    const colors = await tv.locator(".lobby h2").evaluateAll((all) =>
      all.map((h) => [getComputedStyle(h).color, getComputedStyle(h.closest(".panel")).backgroundColor]),
    );
    for (const [text, panel] of colors) assert.notEqual(text, panel);
    await Promise.all([tv, ...phones].map((p) => p.close()));

    // A closed tab can take its seat back by name. A live seat is protected.
    [tv, phones] = await room("bluff", 3);
    await phones[2].close();
    await tv.waitForSelector("text=(offline)");
    phones[2] = await join(tv.url(), "christopher w2");
    await phones[2].waitForSelector("#room .person");
    assert.equal(await tv.locator(".person").count(), 3);
    const rival = await join(tv.url(), "Christopher W1");
    await rival.waitForSelector("text=Choose another name");
    await tv.click("#start");
    await tv.click("#skipTutorial");
    await phones[2].waitForSelector(".round input");
    await phones[2].close();
    await tv.waitForTimeout(500);
    phones[2] = await join(tv.url(), "Christopher W2");
    await phones[2].waitForSelector(".round input");
    const stranger = await join(tv.url(), "Stranger");
    await stranger.waitForSelector("text=Game in progress");
    // Unsent text counts at the buzzer.
    await phones[2].fill(".round input", "Unsent words");
    await tv.waitForSelector('[data-phase="vote"]', { timeout: 50000 });
    assert.match(await tv.innerText(".picks"), /UNSENT WORDS/);
    console.log("Rejoining and buzzer passed");
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})();
