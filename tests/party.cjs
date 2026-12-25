const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch();
  try {
    const url = process.argv[2] + "/partygames";
    const pages = await Promise.all(
      [1280, 390, 360].map((width) =>
        browser.newPage({
          viewport: { width, height: 800 },
          hasTouch: width < 500,
        }),
      ),
    );
    const [tv, a, b] = pages;
    for (const p of pages) {
      p.setDefaultTimeout(13000);
      p.on("pageerror", (err) => console.error(err));
      p.on("websocket", (ws) => ws.on("socketerror", console.error));
    }
    await tv.goto(url);
    await tv.click("#create");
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
      else assert.equal(await p.inputValue("#code"), code);
      await p.click("#join button");
      await p.waitForSelector(".person");
    }
    const pack = (name) =>
      tv.locator("#packs button").filter({ hasText: name });
    await pack("Wild things").click();
    await tv.waitForSelector("#packs button[aria-pressed=true]:nth-child(2)");
    await pack("Classic").click();
    await pack("Wild things").click();
    await tv.waitForSelector("#start:disabled");
    await tv.click("#add");
    await tv.fill("textarea", "blue cat, red dog, green cow, blue cat");
    await tv.click("#edit button");
    await tv.getByText("3 prompts", { exact: true }).waitFor();
    await tv.click("#start");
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
      const chosen = await artist.locator("#options button").last().innerText();
      assert(!played.has(chosen));
      played.add(chosen);
      await artist.locator("#options button").last().click();
      await artist.waitForSelector("#tools");
      const word = (await artist.innerText("#room h2"))
        .split("\n")[0]
        .replace("Draw ", "")
        .trim();
      assert.equal(word, chosen);
      console.log("word", word);
      await guesser.waitForSelector("#guess");
      for (const p of [guesser, tv])
        assert(!(await p.innerText("#room h2")).includes(word));
      const { x, y } = await artist.locator("#board").boundingBox();
      await artist.mouse.move(x + 20, y + 20);
      await artist.mouse.down();
      await artist.mouse.move(x + 180, y + 180, { steps: 18 });
      await artist.mouse.up();
      const ink = () =>
        document
          .querySelector("#board")
          .getContext("2d")
          .getImageData(0, 0, 800, 600)
          .data.some(Boolean);
      await tv.waitForFunction(ink);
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
      await guesser.fill("#guess input", word);
      await guesser.click("#guess button");
      await tv
        .locator("#room h2")
        .filter({ hasText: /got it/ })
        .first()
        .waitFor({ state: "visible" });
      console.log("scored");
    }
    await tv.waitForSelector("#reset:not(.quiet)");
    assert.deepEqual(await tv.locator(".person b").allTextContents(), [
      "150",
      "150",
    ]);
    await tv.click("#reset");
    await tv.waitForSelector("#start:enabled");
    await tv.click("#start");
    await a.waitForSelector("#options button");
    const first = await a.locator("#options button").first().innerText();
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
