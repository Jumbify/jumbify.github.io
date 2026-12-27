const { chromium } = require("playwright");
const { host, finished } = require("./lobby.cjs");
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
    await host(tv, "agent");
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
    let stripWidth;
    for (let round = 1; round <= 3; round++) {
      await Promise.all(phones.map((p) => p.waitForSelector(".dossier")));
      const roles = await Promise.all(
        phones.map((p) => p.textContent(".dossier")),
      );
      const guide = phones[roles.findIndex((t) => t.startsWith("Secret word"))];
      handlers.add(guide);
      const spy = roles.findIndex((t) => t.includes("Agent ·"));
      const analyst = phones[roles.findIndex((t) => t.includes("Analyst"))];
      const word = await guide.textContent(".dossier strong");
      // Every phone starts covered, the Handler's too.
      for (const p of phones) assert(await p.locator(".dossier strong").isHidden());
      const strip = () => tv.evaluate(() => {
        const el = document.querySelector(".strip");
        return [el.offsetWidth / document.querySelector(".round").clientWidth, el.querySelector(".under").textContent];
      });
      const leaked = () => tv.evaluate((w) => new RegExp(`\\b${w}\\b`, "i").test(document.querySelector("#room").textContent), word);
      await tv.setViewportSize({ width: 1280, height: 720 });
      const [width, under] = await strip();
      // Every round's strip is the same, whatever the word.
      stripWidth ??= width;
      assert(Math.abs(width - stripWidth) < 0.01);
      assert.equal(under, "");
      assert(!(await leaked()));
      assert(roles[spy].includes("Agent · " + word));
      assert.equal(await tv.locator(".dossier").count(), 0);
      // Apart from its words, an Agent's phone must match an Analyst's.
      const outline = (p) => p.evaluate(() => {
        const copy = document.body.cloneNode(true);
        copy.replaceChildren(copy.querySelector("#room"));
        const walk = document.createTreeWalker(copy, NodeFilter.SHOW_TEXT);
        while (walk.nextNode()) walk.currentNode.data = "";
        return copy.outerHTML.replace(/--(since|age|left|letters): *-?[\d.]+(m?s)?/g, "");
      });
      assert((await outline(phones[spy])) === (await outline(analyst)), "an Agent's phone differs from an Analyst's");
      if (round === 1) {
        await analyst.reload();
        await analyst.click(".dossier summary");
        assert.equal(await analyst.innerText(".dossier strong"), "Analyst");
        const spots = () => guide.evaluate(() =>
          [...document.querySelectorAll(".replies button")].map((b) => Math.round(b.getBoundingClientRect().top + scrollY)));
        await guide.click('button[data-reply="Yes"]', { trial: true });
        const start = await spots();
        await guide.evaluate(() => (window.yes = document.querySelector('[data-reply="Yes"]')));
        await guide.click(".dossier summary");
        for (let i = 1; i <= 12; i++) {
          await guide.click('button[data-reply="Yes"]');
          await guide.waitForSelector(".tape span:nth-child(" + i + ")");
          // The same buttons in the same place, through the last answer.
          assert.deepEqual(await spots(), start);
          assert(await guide.evaluate(() => window.yes === document.querySelector('[data-reply="Yes"]')));
          assert(await guide.locator(".dossier strong").isVisible());
          if (i < 12)
            assert.equal(await guide.evaluate(() => document.activeElement.dataset.reply), "Yes");
          if (i === 5 || i === 6) {
            await tv.waitForSelector(".tape span:nth-child(" + i + ")");
            assert.equal((await strip())[1], i === 5 ? "" : word[0].toUpperCase());
            assert.equal((await strip())[0], width);
          }
        }
        assert(await guide.isDisabled('button[data-reply="Yes"]'));
        assert(!(await leaked()));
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
      assert.equal(await tv.textContent(".strip .under"), word);
      // The word stays taped over until the page has turned.
      assert.equal(await tv.evaluate(() => {
        const [peel] = document.querySelector(".cover-up").getAnimations();
        peel.currentTime = 0;
        const x = new DOMMatrix(getComputedStyle(peel.effect.target).transform).e;
        return x;
      }), 0);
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
        photo: new DOMMatrix(getComputedStyle(document.querySelector(".culprit .photo"), "::after").transform).e,
        stamp: getComputedStyle(document.querySelector(".stamp")).opacity,
        totals: [...document.querySelectorAll(".standings > div")].map((r) => r.querySelector("span").textContent + r.querySelector("b").textContent).sort(),
      }));
      assert.deepEqual([early.bar, early.photo, early.stamp], [0, 0, "0"]);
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
    await finished(tv, "agent");
    await tv.click("#again");
    await tv.waitForSelector("#qr canvas");
    assert.deepEqual(errors, []);
    console.log("Double Agent passed");
  } finally {
    await browser.close();
  }
})();
