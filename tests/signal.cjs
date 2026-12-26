const { chromium } = require("playwright");
const assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch();
  try {
    const tv = await browser.newPage({
      viewport: { width: 1280, height: 720 },
    });
    const phones = [];
    let sentOldSecret = false;
    const errors = [];
    const watch = (p) => {
      p.setDefaultTimeout(7000);
      p.on("pageerror", (e) => errors.push(e.message));
    };
    watch(tv);
    await tv.goto(process.argv[2] + "/partygames");
    await tv.click("#signalRules");
    await tv.click("#brief button");
    await tv.click("#signal");
    await tv.waitForSelector("#qr canvas");
    for (let i = 0; i < 4; i++) {
      const p = await browser.newPage({
        viewport: { width: 360, height: 740 },
      });
      watch(p);
      if (i === 0) {
        // Simulate a phone that last saw the clue screen a round ago.
        await p.routeWebSocket("**/party/*", (ws) => {
          const server = ws.connectToServer();
          server.onMessage((message) => {
            const view = JSON.parse(message);
            if (!sentOldSecret && view.phase === "clues") {
              sentOldSecret = true;
              ws.send(JSON.stringify({
                ...view, round: 0, options: null, answer: "OldSecret",
              }));
            }
            ws.send(message);
          });
        });
      }
      await p.goto(tv.url());
      await p.fill("#name", "Player" + i);
      await p.click("#join button");
      await p.waitForSelector(".lobby, #room .person");
      phones.push(p);
    }
    await tv.click("#start");
    await tv.click("#skipTutorial");
    const spies = new Set();
    for (let round = 1; round <= 3; round++) {
      await tv.waitForSelector('[data-phase="clues"]');
      await Promise.all(phones.map((p) => p.waitForSelector("#transmit")));
      await Promise.all(phones.map((p) => p.click(".secret summary")));
      assert(sentOldSecret);
      assert.doesNotMatch(await phones[0].innerText(".secret h2"), /OldSecret/);
      const spy = (
        await Promise.all(phones.map((p) => p.innerText("#room")))
      ).findIndex((t) => t.includes("Interceptor"));
      assert(spy >= 0);
      spies.add(spy);
      // Outside the closed secret, nothing on a phone sets the interceptor apart.
      const outside = (p) => p.evaluate(() => {
        const copy = document.body.cloneNode(true);
        copy.replaceChildren(copy.querySelector("#room"));
        copy.querySelectorAll(".secret > :not(summary), #clock").forEach((n) => n.remove());
        return copy.outerHTML.replace(/--(since|age): *-?[\d.]+m?s/g, "");
      });
      assert((await outside(phones[spy])) === (await outside(phones[(spy + 1) % 4])), "the interceptor's phone stands out");
      const word = await phones[(spy + 1) % 4].innerText(".secret h2");
      await phones[spy].reload();
      await phones[spy].waitForSelector("#transmit");
      assert(await phones[spy].locator(".secret h2").isHidden());
      await phones[spy].click(".secret summary");
      assert((await phones[spy].innerText(".secret h2")).includes(word));
      for (const p of phones) {
        await p.fill("#transmit input", "Testclue");
        await p.click("#transmit button");
      }
      await tv.waitForSelector('[data-phase="vote"]');
      for (const [i, p] of phones.entries()) {
        await p
          .locator(".ballot button")
          .getByText(i === spy ? word : "Player" + spy, { exact: true })
          .click();
      }
      await tv.waitForSelector(".report");
      // Static covers the name and the scope stays noisy until their beats.
      assert.deepEqual(await tv.evaluate(() => [".tuned b", ".unmasked strong", ".scope.caught .tone", ".readout .spy"].map(
        (s) => getComputedStyle(document.querySelector(s)).opacity)), ["0", "0", "0", "0"]);
      await tv.waitForFunction(() => getComputedStyle(document.querySelector(".unmasked strong")).opacity === "1");
      assert.match(await tv.innerText(".report"), /was caught/i);
      if (round === 3) {
        await tv.reload();
        await tv.waitForSelector(".winner");
        assert.deepEqual(await tv.evaluate(() => [".winner", ".scope.lock .tone", ".readout .spy"].map(
          (s) => getComputedStyle(document.querySelector(s)).opacity)), ["1", "1", "1"]);
      }
      if (round < 3) await tv.click("#next");
    }
    assert.equal(spies.size, 3);
    await tv.click("#again");
    await tv.waitForSelector("#qr canvas");
    assert.deepEqual(errors, []);
    console.log("Signal Lost passed");
  } finally {
    await browser.close();
  }
})();
