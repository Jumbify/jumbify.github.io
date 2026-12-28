const { chromium } = require("playwright");
const { host, finished } = require("./lobby.cjs");
const assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch();
  try {
    const errors = [];
    const tv = await browser.newPage({
      viewport: { width: 1280, height: 720 },
    });
    const phones = await Promise.all(
      [320, 390].map((width) =>
        browser.newPage({ viewport: { width, height: 720 }, hasTouch: true }),
      ),
    );
    const [a, b] = phones;
    await b.addInitScript(() => {
      window.RTCPeerConnection = undefined;
    });
    for (const p of [tv, ...phones]) {
      p.setDefaultTimeout(12000);
      p.on("pageerror", (e) => {
        errors.push(e.message);
        console.error(e);
      });
    }
    await tv.addInitScript(() => {
      window.flung = 0;
      new MutationObserver((all) => {
        for (const m of all)
          for (const n of m.addedNodes) if (n.className === "ko-flung") window.flung++;
      }).observe(document, { childList: true, subtree: true });
    });
    await tv.goto(process.argv[2] + "/partygames");
    await host(tv, "knockout");
    await tv.waitForSelector("#qr canvas");
    for (const [i, p] of phones.entries()) {
      await p.goto(tv.url());
      await p.fill("#name", i ? "Sky" : "Berry");
      await p.click("#join button");
      await p.waitForSelector(".person");
    }
    await tv.click("#start");
    await tv.click("#skipTutorial");
    for (let round = 1; round <= 3; round++) {
      await tv.waitForSelector(".ko-stage canvas");
      await Promise.all(phones.map((p) => p.waitForSelector("#stick")));
      await a.waitForFunction(
        () => document.querySelector("#path")?.textContent === "Direct",
      );
      assert.equal(await b.textContent("#path"), "Relay");
      console.log("direct and relay connected", round);
      if (round === 1) {
        await b.setViewportSize({ width: 640, height: 320 });
        assert(
          await b.evaluate(
            () =>
              document.querySelector("#dash").getBoundingClientRect().bottom <=
              innerHeight,
          ),
        );
      }
      const phone = round === 2 ? b : a;
      const box = await phone.locator("#stick").boundingBox();
      const angle = round * 0.61 + (phone === b ? Math.PI : 0);
      await phone.mouse.move(
        box.x + box.width * (0.5 + 0.4 * Math.cos(angle)),
        box.y + box.height * (0.5 + 0.4 * Math.sin(angle)),
      );
      await phone.mouse.down();
      await phone.waitForSelector("#dash:enabled");
      await phone.tap("#dash");
      assert(await phone.locator("#dash").isDisabled());
      await tv.waitForSelector(".ko-results");
      await phone.mouse.up();
      console.log(await tv.innerText(".ko-results h2"));
      if (round !== 2)
        assert.match(await tv.innerText(".ko-results h2"), /Sky/);
      else assert.match(await tv.innerText(".ko-results h2"), /Berry/);
      const board = () => tv.locator(".standings > div").evaluateAll((rows) =>
        rows.map((r) => [r.querySelector("span").textContent, r.querySelector("b").textContent]));
      const wins = [["Sky", "1"], ["Berry", "0"]];
      if (round === 1) {
        assert.equal(await tv.evaluate(() => window.flung), 1, "the loser leaves the screen");
        await tv.waitForTimeout(1300);
        assert.deepEqual(await board(), wins);
        assert.equal(await tv.locator(".ko-flung, .wipe").count(), 0);
        // A reload lands on the result instead of slamming it in again.
        await tv.reload();
        await tv.waitForSelector(".ko-results");
        assert.deepEqual(await board(), wins);
        assert.equal(await tv.evaluate(() => document.getAnimations()
          .filter((a) => a.effect.target.closest("#room") && a.playState === "running").length), 0);
        assert(await tv.evaluate(() => document.documentElement.scrollHeight <= innerHeight));
        // However many tie, every bot stays whole and clear of the scoreboard.
        for (const page of [tv, a]) {
          const cut = await page.evaluate(() => {
            const results = document.querySelector(".ko-results");
            const spot = results.querySelector(".ko-spot");
            const was = [results.className, spot.outerHTML];
            const bot = spot.querySelector(".ko-bot");
            const row = bot.parentNode;
            results.classList.add("ko-final");
            const bad = [];
            for (let n = 2; n <= 8; n++) {
              row.replaceChildren(...Array.from({ length: n }, () => bot.cloneNode(true)));
              spot.style.setProperty("--bots", n);
              const text = results.querySelector(".ko-verdict").getBoundingClientRect();
              for (const b of spot.querySelectorAll(".ko-bot")) {
                const r = b.getBoundingClientRect();
                const clear = r.right <= text.left + 1 || r.bottom <= text.top + 1;
                const same = Math.abs(r.width - row.firstChild.getBoundingClientRect().width) < 1;
                if (!same || r.left < 0 || r.right > innerWidth || r.top < 0 || !clear) {
                  bad.push(n);
                  break;
                }
              }
            }
            results.className = was[0];
            spot.outerHTML = was[1];
            return bad;
          });
          assert.deepEqual(cut, [], "tied bots are cut off");
        }
      }
    }
    await tv.waitForSelector(".ko-stage");
    await tv.waitForFunction(() => JSON.parse(sessionStorage.getItem("party-arcade"))?.world.time > 0);
    await tv.reload();
    await tv.waitForSelector(".ko-stage");
    await tv.waitForTimeout(300);
    assert(await tv.evaluate(() => JSON.parse(sessionStorage.getItem("party-arcade")).world.time > 0),
      "the host resumes the fight without replaying the countdown");
    await a.reload();
    await a.waitForSelector("#stick");
    await a.waitForFunction(
      () => document.querySelector("#path")?.textContent === "Direct",
    );
    const box = await a.locator("#stick").boundingBox();
    await a.mouse.move(box.x + box.width * 0.2, box.y + box.height * 0.75);
    await a.mouse.down();
    await tv.waitForSelector(".ko-results");
    assert.match(await tv.innerText(".ko-results h2"), /Sky\s+wins/);
    await finished(tv, "knockout");
    await tv.click("#reset");
    await tv.waitForSelector("#qr canvas");
    assert.deepEqual(errors, []);
    console.log("Knockout passed");
  } finally {
    await browser.close();
  }
})();
