const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
const { host, finished } = require("./lobby.cjs");
(async () => {
  const browser = await chromium.launch();
  try {
    async function fits(page, selector, sizes) {
      const initial = page.viewportSize();
      for (const [width, height] of sizes) {
        await page.setViewportSize({ width, height });
        await page.waitForFunction(
          ([w, h]) => innerWidth === w && innerHeight === h,
          [width, height],
        );
        await page.evaluate(
          () =>
            new Promise((resolve) =>
              requestAnimationFrame(() => requestAnimationFrame(resolve)),
            ),
        );
        const box = await page.locator(selector).boundingBox();
        if (selector === "#guess")
          assert(
            (await page.locator("#guess input").boundingBox()).width >= 140,
          );
        assert(
          box.x >= 0 &&
            box.y >= 0 &&
            box.x + box.width <= width + 1 &&
            box.y + box.height <= height + 1,
          selector + " outside " + width + "x" + height,
        );
        assert(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        );
      }
      await page.setViewportSize(initial);
    }
    const url = process.argv[2] + "/partygames";
    const pages = await Promise.all(
      [1280, 390, 360].map((width) =>
        browser.newPage({
          viewport: { width, height: 800 },
          hasTouch: width < 500,
          colorScheme: width === 360 ? "dark" : "light",
        }),
      ),
    );
    const [tv, a, b] = pages;
    await b.emulateMedia({ reducedMotion: "reduce" });
    await tv.emulateMedia({ reducedMotion: "no-preference" });
    const animation = (page, selector, pseudo) =>
      page
        .locator(selector)
        .evaluate(
          (el, part) => getComputedStyle(el, part).animationName,
          pseudo,
        );
    for (const p of pages) {
      p.setDefaultTimeout(13000);
      p.on("pageerror", (err) => console.error(err));
      p.on("websocket", (ws) => ws.on("socketerror", console.error));
    }
    await tv.goto(url);
    await fits(tv, "#party", [[320, 568], [568, 320], [1280, 720]]);
    await fits(tv, "#join", [
      [320, 568],
      [568, 320],
      [768, 1024],
      [1920, 1080],
    ]);
    assert.equal(await tv.innerText("h1"), "Party Games");
    await tv.click("#rules");
    await tv.click("dialog[open] button");
    await host(tv, "create");
    await tv.waitForSelector("#qr canvas");
    const code = await tv.innerText("strong");
    console.log("created", code);
    for (const [p, name] of [
      [a, "Fox"],
      [b, "Bear"],
    ]) {
      await p.goto(p === a ? tv.url() : url);
      await p.fill("#name", name);
      if (p === b) await p.fill("#code", code);
      else {
        assert.equal(await p.inputValue("#code"), code);
        assert(await p.locator("#library").isHidden());
      }
      await p.click("#join button");
      await p.waitForSelector(".person");
    }
    await fits(tv, "#start", [
      [1280, 720],
      [1920, 1080],
      [3840, 2160],
    ]);
    const pack = (name) =>
      tv.locator("#packs button").filter({ hasText: name });
    assert.equal(await tv.locator("#packs button").count(), 10);
    for (const button of await tv.locator("#packs button").all())
      assert(await button.locator(".pack-description").innerText());
    await pack("Wild things").click();
    await tv.waitForSelector("#packs button[aria-pressed=true]:nth-child(2)");
    await pack("Classic").click();
    await pack("Wild things").click();
    await tv.waitForSelector("#start:disabled");
    await tv.click("#add");
    await tv.fill(
      "textarea",
      "blue cat, red dog, green cow, purple elephant, blue cat",
    );
    await tv.click("#edit button");
    await tv.getByText("4 prompts", { exact: true }).waitFor();
    for (const page of [tv, b]) {
      await page.evaluate(() => {
        // Sample at insertion so short animations can finish before assertions.
        window.motion = [];
        new MutationObserver(() => {
          const sweep = document.querySelector(".wipe");
          if (sweep) window.motion.push(getComputedStyle(sweep).pointerEvents);
          const scores = document.querySelector("#scores");
          const animations = scores?.getAnimations({ subtree: true });
          if (animations?.some((a) => a.id === "rerank")) {
            window.motion.push("rerank");
            window.initialScores = [...scores.querySelectorAll("b")].map(
              (total) => total.textContent,
            );
          }
        }).observe(document.querySelector("#room"), { childList: true });
      });
    }
    await tv.click("#start");
    await tv.click("#skipTutorial");
    for (const page of pages) {
      await page.waitForSelector("#dd-count");
      assert.match(await page.innerText("#room"), /draws first/);
    }
    assert.deepEqual(await tv.evaluate(() => window.motion), ["none"]);
    assert.deepEqual(await b.evaluate(() => window.motion), ["none"]);
    const played = new Set();
    for (const [artist, guesser] of [
      [a, b],
      [b, a],
    ]) {
      await artist.waitForSelector("#options button");
      for (const p of [tv, guesser]) {
        await p.waitForSelector("#options", { state: "attached" });
        assert.equal(await p.locator("#options button").count(), 0);
      }
      if (artist === b) {
        const row = artist.locator("#room .dd-score:not(.dd-lead)").first();
        assert(await row.evaluate((el) =>
          getComputedStyle(el).color === getComputedStyle(el.parentElement).color,
        ));
      }
      await fits(artist, "#options", [
        [320, 568],
        [568, 320],
      ]);
      assert.deepEqual(
        await artist.locator("#options button div").allTextContents(),
        [
          "Guesser +100 · Artist +75",
          "Guesser +200 · Artist +150",
          "Guesser +300 · Artist +225",
        ],
      );
      await tv.waitForSelector(".dd-sketch");
      assert.equal(await tv.locator(".dd-sketch animateMotion").count(), 1);
      const index = artist === a ? 2 : 1;
      const chosen = await artist
        .locator("#options button b")
        .nth(index)
        .innerText();
      assert(!played.has(chosen));
      played.add(chosen);
      await artist.locator("#options button").nth(index).click();
      await artist.waitForSelector("#tools");
      const sizes = await artist.locator("#tools .brush").evaluateAll((buttons) =>
        buttons.map((b) => parseFloat(getComputedStyle(b, "::before").width)),
      );
      assert.equal(sizes.length, 3);
      assert(sizes[0] > 0 && sizes[0] < sizes[1] && sizes[1] < sizes[2]);
      const word = (await artist.innerText("#room h2"))
        .split("\n")[0]
        .replace("Draw ", "")
        .trim();
      assert.equal(word, chosen);
      console.log("word", word);
      await guesser.waitForSelector("#guess");
      assert.equal(await animation(tv, ".dd-timer", "::after"), "dd-drain");
      assert.equal(await animation(b, ".dd-timer", "::after"), "dd-drain");
      for (const p of [guesser, tv])
        assert(!(await p.innerText("#room h2")).includes(word));
      await fits(artist, "#heard", [
        [320, 568],
        [568, 320],
        [844, 390],
        [768, 1024],
      ]);
      await fits(guesser, "#guess", [
        [320, 300],
        [390, 420],
        [844, 390],
      ]);
      await fits(tv, "#board", [
        [1280, 720],
        [1920, 1080],
      ]);
      await artist.locator("#board").evaluate((board) => {
        if (getComputedStyle(board).userSelect !== "none")
          throw new Error("Drawing surface allows selection");
        for (const type of ["selectstart", "dragstart", "contextmenu"]) {
          if (board.dispatchEvent(new Event(type, { cancelable: true })))
            throw new Error(type + " was not blocked");
        }
        const range = document.createRange();
        range.selectNode(board);
        getSelection().removeAllRanges();
        getSelection().addRange(range);
      });
      const { x, y } = await artist.locator("#board").boundingBox();
      await artist.mouse.move(x + 20, y + 20);
      await artist.mouse.down();
      assert(await artist.evaluate(() => getSelection().isCollapsed));
      await artist.mouse.move(x + 180, y + 180, { steps: 18 });
      await artist.mouse.up();
      const ink = () =>
        document
          .querySelector("#board")
          .getContext("2d")
          .getImageData(0, 0, 800, 600)
          .data.some(Boolean);
      await tv.waitForFunction(ink);
      await tv.waitForSelector("#dd-pen", { state: "attached" });
      assert.equal(await artist.locator("#dd-pen").count(), 0);
      await tv.waitForFunction(
        () =>
          getComputedStyle(document.querySelector("#dd-pen")).opacity === "0",
      );
      const center = async (page, painted) =>
        page.waitForFunction((expected) => {
          const board = document.querySelector("#board");
          return (
            board &&
            board.getContext("2d").getImageData(board.width / 2, board.height / 2, 1, 1).data[3] > 0 ===
              expected
          );
        }, painted);
      const box = await artist.locator("#board").boundingBox();
      const tap = () =>
        artist.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
      await tap();
      await center(tv, true);
      await artist.getByRole("button", { name: "Eraser" }).click();
      await artist.waitForSelector('[aria-label="30 px"][aria-pressed=true]');
      await tap();
      for (const page of pages) await center(page, false);
      await guesser.reload();
      await guesser.waitForSelector("#guess");
      await guesser.waitForFunction(ink);
      await center(guesser, false);
      await artist.click("text=undo");
      for (const page of pages) await center(page, true);
      await artist.getByRole("button", { name: "Ink", exact: true }).click();
      await artist.waitForSelector('[aria-label="6 px"][aria-pressed=true]');
      await artist.click("text=undo");
      await center(tv, false);
      await artist.click("text=undo");
      await tv.waitForFunction(
        () =>
          !document
            .querySelector("#board")
            .getContext("2d")
            .getImageData(0, 0, 800, 600)
            .data.some(Boolean),
      );
      await artist.touchscreen.tap(x + 80, y + 80);
      await guesser.waitForFunction(ink);
      await guesser.reload();
      await guesser.waitForFunction(() =>
        document
          .querySelector("#board")
          ?.getContext("2d")
          .getImageData(0, 0, 800, 600)
          .data.some(Boolean),
      );
      await guesser.fill("#guess input", "wrong");
      await guesser.click("#guess button");
      await tv.waitForSelector("#feed b");
      await guesser.waitForTimeout(550);
      if (artist === a) {
        await guesser.fill("#guess input", word);
        await guesser.click("#guess button");
      } else {
        await artist.click("#heard");
        await artist.click("text=Keep drawing");
        await artist.click("#heard");
        await artist.waitForSelector("#winners button");
        assert.deepEqual(
          await artist.locator("#winners button").allTextContents(),
          ["Fox"],
        );
        await artist.click("#winners button");
      }
      await tv
        .locator("#room h2")
        .filter({ hasText: /got it/ })
        .first()
        .waitFor({ state: "visible" });
      assert.equal(
        await animation(tv, ".dd-solved .play", "::before"),
        "dd-star",
      );
      assert.equal(await animation(b, ".dd-solved .play", "::before"), "dd-star");
      assert.equal(
        await tv.innerText("#hint"),
        artist === a ? "Bear +300 · Fox +225" : "Fox +200 · Bear +150",
      );
      if (artist === a) {
        assert(await tv.evaluate(() => window.motion.includes("rerank")));
        assert.deepEqual(await tv.evaluate(() => window.initialScores), ["0", "0"]);
        assert.equal(await b.locator(".tally").count(), 2);
        await tv.waitForFunction(() => {
          const scores = document.querySelector("#scores");
          return scores.querySelector("b").textContent === "300" &&
            scores.querySelector(".dd-score:has(.dd-move) i").textContent === "2";
        });
        assert.deepEqual(await tv.locator("#scores b").allTextContents(), ["300", "225"]);
      }
      await tv.waitForSelector("#dd-cheers");
      assert.equal(await tv.locator("#dd-cheers button").count(), 0);
      await Promise.all(
        pages
          .slice(1)
          .map((page) => page.click("#dd-cheers button:first-child")),
      );
      for (const page of pages) {
        await page.waitForSelector('#dd-cheers [aria-label="Applause · 2"]');
      }
      await b.waitForSelector(".dd-float");
      assert.equal(await a.locator("#dd-cheers button:disabled").count(), 4);
      console.log("scored");
    }
    await tv.waitForSelector('[data-phase="countdown"] #dd-count');
    await tv.waitForSelector("#reset:not(.quiet)");
    await fits(tv, "#reset", [
      [1280, 720],
      [1920, 1080],
    ]);
    assert.equal(await tv.locator(".dd-podium div").count(), 2);
    assert.match(await tv.innerText(".dd-prizes"), /Best Artist/);
    assert.match(await tv.innerText(".dd-prizes"), /Fastest Guesser/);
    assert.deepEqual(await tv.locator(".person b").allTextContents(), [
      "450",
      "425",
    ]);
    await finished(tv, "create");
    await tv.click("#reset");
    await tv.waitForSelector("#start:enabled");
    await tv.click('#pace button:text("Fast")');
    await tv.waitForSelector('#pace button[aria-pressed=true]:text("Fast")');
    await tv.click("#start");
    await a.waitForSelector("#options button");
    assert.equal(await b.locator("#hurry").count(), 0);
    const first = await a.locator("#options button b").first().innerText();
    await a.waitForSelector("#tools", { timeout: 20000 });
    assert((await a.innerText("#room h2")).includes(first));
    await b.waitForSelector("#hint:not(:empty)", { timeout: 40000 });
    assert.equal(
      (await b.innerText("#hint"))
        .split(/\s+/)
        .slice(1)
        .map((w) => w[0])
        .join(""),
      first
        .split(" ")
        .map((w) => w[0])
        .join(""),
    );
    await tv
      .locator("#room h2")
      .filter({ hasText: /Time’s up/ })
      .waitFor({ timeout: 75000 });
    assert.deepEqual(await tv.locator(".person b").allTextContents(), [
      "0",
      "0",
    ]);
    console.log("PASS");
  } finally {
    await browser.close();
  }
})();
