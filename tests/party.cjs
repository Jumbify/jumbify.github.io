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
    await tv.click("#start");
    for (const [artist, guesser] of [
      [a, b],
      [b, a],
    ]) {
      await artist.waitForSelector("#tools");
      const word = (await artist.innerText("#room h2"))
        .split("\n")[0]
        .replace("Draw ", "")
        .trim();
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
    await tv.waitForSelector("#clock");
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
