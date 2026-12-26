const { chromium } = require("playwright");
const assert = require("node:assert/strict");

(async () => {
  const browser = await chromium.launch();
  const errors = [];
  async function page(width, height) {
    const p = await browser.newPage({ viewport: { width, height } });
    p.setDefaultTimeout(8000);
    p.on("pageerror", (e) => errors.push(e.message));
    return p;
  }
  try {
    const tv = await page(1280, 720);
    await tv.goto(process.argv[2] + "/partygames/double-agent");
    await tv.click('[data-rules="agent"]');
    await tv.click("#roundHelp button");
    await tv.click("#agent");
    await tv.waitForSelector("#qr canvas");
    const phones = [];
    for (let i = 0; i < 12; i++) {
      const p = await page(320, 568);
      phones.push(p);
      await p.goto(tv.url());
      await p.fill("#name", "LongPlayerName" + i);
      await p.click("#join button");
      await p.waitForSelector("#room .person");
      if (i === 2) assert(await tv.isDisabled("#start"));
    }
    async function fits() {
      for (const [width, height] of [
        [1280, 720],
        [1920, 1080],
        [3840, 2160],
      ]) {
        await tv.setViewportSize({ width, height });
        await tv.waitForTimeout(150);
        assert(
          await tv.evaluate(
            () =>
              document.documentElement.scrollHeight <= innerHeight &&
              document.documentElement.scrollWidth <= innerWidth,
          ),
        );
      }
      for (const p of phones)
        assert(
          await p.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        );
    }
    await tv.click("#start");
    await tv.click("#skipTutorial");
    const handlers = new Set();
    for (let round = 1; round <= 3; round++) {
      await Promise.all(phones.map((p) => p.waitForSelector(".dossier")));
      const roles = await Promise.all(
        phones.map((p) => p.textContent(".dossier")),
      );
      const guide = phones[roles.findIndex((t) => t.startsWith("Handler"))];
      handlers.add(guide);
      const spy = roles.findIndex((t) => t.includes("Agent ·"));
      const analyst = phones[roles.findIndex((t) => t.includes("Analyst"))];
      const word = (await guide.innerText(".dossier")).split(" · ")[1];
      assert(roles[spy].includes("Agent · " + word));
      assert.equal(await tv.locator(".dossier").count(), 0);
      // Apart from its words, an Agent's phone must match an Analyst's.
      const outline = (p) => p.evaluate(() => {
        const copy = document.body.cloneNode(true);
        copy.replaceChildren(copy.querySelector("#room"));
        const walk = document.createTreeWalker(copy, NodeFilter.SHOW_TEXT);
        while (walk.nextNode()) walk.currentNode.data = "";
        return copy.outerHTML.replace(/--(since|age): *-?[\d.]+m?s/g, "");
      });
      assert((await outline(phones[spy])) === (await outline(analyst)), "an Agent's phone differs from an Analyst's");
      if (round === 1) {
        await analyst.reload();
        await analyst.click(".dossier summary");
        assert.equal(await analyst.innerText(".dossier strong"), "Analyst");
        for (let i = 1; i <= 12; i++) {
          await guide.click('button[data-reply="Yes"]');
          await guide.waitForSelector(".tape span:nth-child(" + i + ")");
          if (i < 12)
            assert.equal(await guide.evaluate(() => document.activeElement.dataset.reply), "Yes");
        }
        await tv.waitForSelector(".tape span:nth-child(12)");
        // An answer is typed on the same page. It must not turn a new one.
        assert.equal(await tv.evaluate(() => document.querySelector(".round").getAnimations().length), 0);
        assert.equal(await tv.locator(".wipe").count(), 0);
        assert.match(await tv.innerText(".wire"), /Starts with/);
        assert.match(await guide.innerText(".note"), /Tap Solved/);
        await fits();
      }
      await guide.click('button[data-reply="solved"]');
      await tv.waitForSelector('[data-phase="vote"]');
      if (round === 1) await fits();
      const before = round === 1 ? null : await tv.evaluate(() => window.totals);
      await Promise.all(
        phones.map((p, i) =>
          i === spy
            ? p.locator(".picks button:enabled").first().click()
            : p.click('[data-index="' + spy + '"]'),
        ),
      );
      await tv.waitForSelector('[data-phase="report"]');
      // Nothing shows before its beat: the name, the verdict or a new score.
      const early = await tv.evaluate(() => ({
        bar: new DOMMatrix(getComputedStyle(document.querySelector(".agent-name span"), "::after").transform).e,
        stamp: getComputedStyle(document.querySelector(".stamp")).opacity,
        totals: [...document.querySelectorAll(".standings > div")].map((r) => r.querySelector("span").textContent + r.querySelector("b").textContent).sort(),
      }));
      assert.deepEqual([early.bar, early.stamp], [0, "0"]);
      if (before) assert.deepEqual(early.totals, before);
      else assert(early.totals.every((t) => t.endsWith("0")));
      await tv.waitForFunction(() => getComputedStyle(document.querySelector(".stamp")).opacity === "1");
      assert.match(await tv.innerText(".stamp"), /Caught/i);
      await tv.waitForTimeout(2200);
      await tv.evaluate(() => {
        window.totals = [...document.querySelectorAll(".standings > div")].map((r) => r.querySelector("span").textContent + r.querySelector("b").textContent).sort();
      });
      await fits();
      if (round < 3) await tv.click("#next");
    }
    // A reload opens on the closed file, with the winner already stamped.
    await tv.reload();
    await tv.waitForSelector(".flap");
    assert.deepEqual(await tv.evaluate(() => [".flap", ".flap .winner"].map((s) => {
      const style = getComputedStyle(document.querySelector(s));
      return style.visibility + style.opacity;
    })), ["visible1", "visible1"]);
    assert.equal(handlers.size, 3);
    await tv.click("#again");
    await tv.waitForSelector("#qr canvas");
    assert.deepEqual(errors, []);
    console.log("Double Agent passed");
  } finally {
    await browser.close();
  }
})();
