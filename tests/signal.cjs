const { chromium } = require("playwright");
const { host, finished } = require("./lobby.cjs");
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
    await host(tv, "signal");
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
        copy.removeAttribute("style"); // The age of the last report.
        copy.querySelectorAll(".secret > :not(summary), #clock").forEach((n) => n.remove());
        return copy.outerHTML.replace(/--(since|age): *-?[\d.]+m?s/g, "");
      });
      const same = async (when) => assert((await outside(phones[spy])) ===
        (await outside(phones[(spy + 1) % 4])), "the interceptor's phone stands out " + when);
      await same("while writing");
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
      await Promise.all(phones.map((p) => p.waitForSelector(".secret")));
      await same("before voting");
      for (const p of phones) {
        assert(await p.locator(".ballot").isHidden());
        // Every clue is readable well before voting matters.
        await p.waitForFunction(() => [...document.querySelectorAll(".readout span")].every(
          (n) => getComputedStyle(n).opacity === "1"), null, { timeout: 2500 });
        await p.click(".secret summary");
      }
      const caught = round !== 2;
      const vote = async (i) => {
        const name = i === spy ? word : "Player" + (caught ? spy : (i + 1) % 4 === spy ? (i + 2) % 4 : (i + 1) % 4);
        await phones[i].locator(".ballot button").getByText(name, { exact: true }).click();
      };
      const last = (spy + 2) % 4;
      for (const i of [0, 1, 2, 3]) if (i !== last) await vote(i);
      await Promise.all([spy, (spy + 1) % 4].map((i) => phones[i].waitForSelector("#locked")));
      assert.doesNotMatch(await phones[spy].innerText("#room"), new RegExp("Your vote|" + word));
      await same("after voting");
      const before = await tv.locator(".backdrop").evaluate((n) => getComputedStyle(n.lastElementChild).opacity);
      await vote(last);
      // Every screen is taken over, and nothing underneath or in the wave says
      // who it was or how it went until the dial has stopped.
      for (const p of [tv, ...phones]) {
        await p.waitForSelector(".hijack");
        const early = await p.evaluate(() => ({
          covered: [[.1, .1], [.5, .5], [.9, .9], [.5, .95]].every(([x, y]) =>
            document.elementFromPoint(innerWidth * x, innerHeight * y)?.closest(".hijack")),
          verdict: [".hijack strong", ".hijack .tone"].map((s) => getComputedStyle(document.querySelector(s)).opacity),
          names: new Set([...document.querySelectorAll(".stations b")].map((n) => {
            const { color, opacity, transform } = getComputedStyle(n);
            return [color, opacity, transform === "none" || n.matches(":last-child")].join();
          })).size,
        }));
        assert(early.covered, "the report shows around the interceptor");
        assert.deepEqual(early.verdict, ["0", "0"]);
        assert.equal(early.names, 1, "the interceptor's name stands out on the dial");
      }
      assert.equal(await tv.locator(".backdrop").evaluate((n) => getComputedStyle(n.lastElementChild).opacity), before);
      assert.equal(await tv.locator(".stations b").last().innerText(), "Player" + spy);
      const stops = await Promise.all([tv, ...phones].map((p) => p.locator(".stations").innerText()));
      assert.equal(new Set(stops).size, 1, "screens seek past different names");
      if (round === 2) {
        // A tap skips ahead without pressing what's underneath.
        const { x, y } = await tv.evaluate(() => {
          const r = document.querySelector("#next").getBoundingClientRect();
          return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
        });
        await tv.mouse.click(x, y);
        assert.equal(await tv.locator(".hijack").count(), 0);
        assert.equal(await tv.locator("body").getAttribute("data-phase"), "report");
        assert.match(await tv.innerText(".report"), /escaped/i);
        await tv.reload();
        await tv.waitForSelector(".report");
        assert.equal(await tv.locator(".hijack").count(), 0, "a reload replays the reveal");
        await tv.click("#next");
        continue;
      }
      await tv.waitForFunction(() => getComputedStyle(document.querySelector(".hijack strong")).opacity === "1");
      await tv.waitForFunction(() => getComputedStyle(document.querySelector(".hijack")).visibility === "hidden");
      assert.match(await tv.innerText(".report"), /was caught/i);
      if (round === 3) {
        await tv.reload();
        await tv.waitForSelector(".winner");
        assert.deepEqual(await tv.evaluate(() => [".winner", ".scope.lock .tone"].map(
          (s) => getComputedStyle(document.querySelector(s)).opacity)), ["1", "1"]);
      }
      if (round < 3) await tv.click("#next");
    }
    assert.equal(spies.size, 3);
    // The lobby has its own vote badges. Results keep theirs in the row.
    assert.equal(await tv.locator(".standings .votes").first().evaluate(el => getComputedStyle(el).position), "static");
    await finished(tv, "signal");
    await tv.click("#again");
    await tv.waitForSelector("#qr canvas");
    assert.deepEqual(errors, []);
    console.log("Signal Lost passed");
  } finally {
    await browser.close();
  }
})();
