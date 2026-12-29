const { chromium } = require("playwright");
const { host } = require("./lobby.cjs");
const assert = require("node:assert/strict");

(async () => {
  const browser = await chromium.launch();
  const errors = [];
  try {
    const pages = await Promise.all(
      [
        [1280, 720],
        [320, 568],
        [390, 844],
        [667, 375],
        [360, 640],
      ].map(async ([width, height], i) => {
        const p = await browser.newPage({
          viewport: { width, height },
          reducedMotion: i === 1 ? "reduce" : "no-preference",
        });
        p.on("pageerror", (e) => errors.push(e.message));
        p.setDefaultTimeout(6000);
        return p;
      }),
    );
    const [tv, ...phones] = pages;
    const home = process.argv[2] + "/partygames";
    async function start(id) {
      await tv.goto(home);
      await host(tv, id);
      await tv.waitForSelector("#qr canvas");
      await Promise.all(
        phones.map(async (p, i) => {
          await p.goto(tv.url());
          await p.fill("#name", "Fox" + i);
          await p.click("#join button");
          await p.waitForSelector("#room .person");
        }),
      );
      await tv.waitForSelector("#room .person:nth-child(4)");
      await tv.click("#start");
    }
    for (const id of [
      "meld",
      "create",
      "signal",
      "likely",
      "punch",
      "agent",
      "pinpoint",
      "bluff",
      "short-fuse",
      "knockout",
      "rush",
      "duck",
    ]) {
      await start(id);
      await Promise.all(
        pages.map(async (p, i) => {
          await p.waitForSelector("#lesson svg");
          const fits = await p.evaluate(() => {
            const b = document
              .querySelector("#skipTutorial")
              .getBoundingClientRect();
            return [
              b.bottom,
              innerHeight,
              document.documentElement.scrollWidth,
              innerWidth,
            ];
          });
          if (fits[0] > fits[1] || fits[2] > fits[3])
            errors.push([id, i, fits]);
          assert.equal(
            (await p
              .locator("#lesson :is(animate,animateTransform,animateMotion)")
              .count()) > 0,
            i !== 1,
          );
        }),
      );
      if (id === "meld") {
        await tv.waitForSelector(".lesson-progress i:nth-child(2).current", {
          timeout: 8000,
        });
        await phones[0].reload();
        await phones[0].waitForSelector(
          ".lesson-progress i:nth-child(2).current",
        );
        await tv.waitForSelector(".lesson-progress i:nth-child(3).current", {
          timeout: 8000,
        });
      } else await phones[1].click("#skipTutorial");
      await Promise.all(
        pages.map((p) =>
          p.waitForSelector("#lesson", { state: "detached", timeout: 9000 }),
        ),
      );
      console.log(id, await tv.getAttribute("body", "data-phase"), errors);
    }
    await start("meld");
    await phones[0].waitForSelector(".round input");
    // A single newcomer brings the demo back for the group.
    await phones[2].evaluate(() =>
      localStorage.removeItem("party:tutorial:meld"),
    );
    await start("meld");
    await tv.click("#skipTutorial");
    await phones[2].waitForSelector(".round input");
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})();
