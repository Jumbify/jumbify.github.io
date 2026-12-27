// Doodle Dash: the drawing's size, sharpness and accuracy on every screen,
// in a full room with awkward names.
const { chromium } = require("playwright");
const { host } = require("./lobby.cjs");
const assert = require("node:assert/strict");
const url = process.argv[2] + "/partygames";
const shots = process.argv[3];
const tvs = [[1280, 720], [1920, 1080], [3840, 2160]];
const handhelds = [[390, 780], [320, 568], [740, 340], [568, 320], [768, 1024], [1024, 768]];

(async () => {
  const browser = await chromium.launch();
  const errors = [];
  async function open([width, height], deviceScaleFactor = 1) {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor });
    page.setDefaultTimeout(15000);
    page.on("pageerror", (e) => errors.push(e.message));
    return page;
  }
  async function resize(page, [width, height]) {
    await page.setViewportSize({ width, height });
    await page.waitForFunction(([w, h]) => innerWidth === w && innerHeight === h, [width, height]);
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  }
  const shot = async (page, name) => shots && page.screenshot({ path: `${shots}/${name}.png` });
  // The paper inside its border, the bitmap behind it and what overflows.
  const measure = (page) =>
    page.evaluate(() => {
      const board = document.querySelector("#board, #options");
      const box = board.getBoundingClientRect();
      const hidden = [...document.querySelectorAll("#room :is(h2, #clock, #scores, .dd-score, #reset, #music)")]
        .filter((el) => {
          const r = el.getBoundingClientRect();
          return r.right > innerWidth + 1 || r.bottom > innerHeight + 1 || r.height < 5 ||
            (el.closest(".stage .panel") && r.bottom > el.closest(".stage .panel").getBoundingClientRect().bottom);
        }).map((el) => el.id || el.className);
      const beside = [...document.querySelectorAll("#room :is(h2, .stage .panel, #hint:not(:empty))")]
        .every((el) => el.getBoundingClientRect().left >= box.right);
      return {
        x: box.x + 3, y: box.y + 3, width: box.width - 6, height: box.height - 6,
        share: box.width / innerWidth, tall: box.height / innerHeight,
        bitmap: board.width / devicePixelRatio, hidden, beside,
        scroll: [document.documentElement.scrollWidth - innerWidth, document.documentElement.scrollHeight - innerHeight],
      };
    });
  const inked = (page, x, y) =>
    page.evaluate(([x, y]) => {
      const b = document.querySelector("#board");
      return b.getContext("2d").getImageData((x / 800) * b.width, (y / 600) * b.height, 1, 1).data[3] > 0;
    }, [x, y]);
  async function checkTv(tv, label, text) {
    const spots = [];
    for (const size of tvs) {
      await resize(tv, size);
      const m = await measure(tv);
      const at = `${label} at ${size[0]}: ${JSON.stringify(m)}`;
      assert(m.share > 0.7 && m.tall > 0.94, "small drawing, " + at);
      assert(Math.abs(m.width / m.height - 4 / 3) < 0.005, "stretched drawing, " + at);
      assert(m.scroll[0] <= 0 && m.scroll[1] <= 0, "overflow, " + at);
      assert(m.beside, "something covers the drawing, " + at);
      assert.deepEqual(m.hidden, [], "cut off, " + at);
      if (m.bitmap) assert(Math.abs(m.bitmap - m.width) <= 1, "blurry drawing, " + at);
      spots.push([m.x, m.y, m.width].map(Math.round));
      await shot(tv, `${label}-tv${size[0]}`);
    }
    await resize(tv, tvs[0]);
    if (text) assert(!(await tv.innerText("body")).toLowerCase().includes(text.toLowerCase()), "word leaked");
    return JSON.stringify(spots);
  }
  try {
    const tv = await open(tvs[0]);
    await tv.goto(url);
    await host(tv, "create");
    await tv.waitForSelector("#qr canvas");
    const phones = [];
    for (let i = 0; i < 10; i++) {
      const page = await open(handhelds[0], i < 2 ? 3 : 1);
      phones.push(page);
      await page.goto(tv.url());
      await page.fill("#name", i ? "Christopher W" + i + "xy" : "W".repeat(16));
      await page.click("#join button");
      await page.waitForSelector("#room .person");
    }
    const [artist, guesser] = phones;
    await tv.click("#start");
    await tv.click("#skipTutorial");
    await artist.waitForSelector("#options button");
    await tv.waitForSelector(".dd-sketch");
    const spot = await checkTv(tv, "pick");
    const word = await artist.locator("#options button b").nth(2).innerText();
    await artist.locator("#options button").nth(2).click();
    await artist.waitForSelector("#tools");
    await tv.waitForSelector("#board");
    assert.equal(await checkTv(tv, "blank", word), spot, "drawing moved after picking");

    // Every corner lands under the pointer, on any screen, turned any way.
    const points = [[60, 60], [740, 60], [400, 300], [60, 540], [740, 540], [230, 420]];
    await artist.locator('#tools [aria-label="14 px"]').click();
    for (const [i, size] of handhelds.entries()) {
      await resize(artist, size);
      const m = await measure(artist);
      const at = `artist at ${size}: ${JSON.stringify(m)}`;
      assert(m.scroll[0] <= 0 && m.scroll[1] <= 0, "page scrolls, " + at);
      assert(Math.abs(m.width / m.height - 4 / 3) < 0.005, "stretched drawing, " + at);
      assert(size[0] > size[1] ? m.tall > 0.7 : m.share > 0.93, "small drawing, " + at);
      assert(Math.abs(m.bitmap - m.width) <= 1, "blurry drawing, " + at);
      const taps = await artist.locator("#tools button").evaluateAll((all) =>
        all.map((b) => b.getBoundingClientRect()).map((r) => [r.width, r.height, r.bottom - innerHeight]));
      for (const [w, h, below] of taps)
        assert(w >= 40 && h >= 44 && below <= 0, `tool ${w}x${h} (${below}), ${at}`);
      const [x, y] = points[i];
      await artist.mouse.move(m.x + (m.width * x) / 800, m.y + (m.height * y) / 600);
      await artist.mouse.down();
      await artist.mouse.up();
      for (const page of [artist, tv]) {
        await page.waitForFunction(([x, y]) => {
          const b = document.querySelector("#board");
          return b.getContext("2d").getImageData((x / 800) * b.width, (y / 600) * b.height, 1, 1).data[3] > 0;
        }, [x, y]);
        assert(!(await inked(page, x + 12, y)) && !(await inked(page, x, y - 12)), "stroke off target, " + at);
      }
      await shot(artist, "artist-" + size.join("x"));
    }
    // Turning the phone mid-stroke keeps the picture and the stroke.
    await resize(artist, handhelds[0]);
    let m = await measure(artist);
    const at = (x, y) => [m.x + (m.width * x) / 800, m.y + (m.height * y) / 600];
    await artist.mouse.move(...at(300, 200));
    await artist.mouse.down();
    await artist.mouse.move(...at(400, 200), { steps: 5 });
    await resize(artist, handhelds[2]);
    m = await measure(artist);
    await artist.mouse.move(...at(400, 200));
    await artist.mouse.move(...at(500, 200), { steps: 5 });
    await artist.mouse.up();
    await tv.waitForTimeout(300);
    for (const page of [artist, tv])
      for (const [x, y] of [...points, [350, 200], [450, 200], [495, 200]])
        assert(await inked(page, x, y), `ink lost at ${x},${y}`);
    await resize(artist, handhelds[0]);

    for (const page of phones.slice(1)) {
      await page.fill("#guess input", "is it a very long guess that keeps on going");
      await page.click("#guess button");
    }
    await tv.waitForSelector("#feed div:nth-child(5)", { state: "attached" });
    await tv.waitForTimeout(400);
    assert.equal(await checkTv(tv, "draw", word), spot);
    for (const size of handhelds) {
      await resize(guesser, size);
      const m = await measure(guesser);
      assert(m.scroll[0] <= 0 && (size[0] > size[1] ? m.tall > 0.7 : m.share > 0.93), `guesser at ${size}: ${JSON.stringify(m)}`);
      const form = await guesser.locator("#guess").boundingBox();
      assert(form.y + form.height <= size[1], "guess box off screen at " + size);
      await shot(guesser, "guesser-" + size.join("x"));
    }
    await resize(guesser, handhelds[0]);
    // An answer being confirmed keeps the drawing, and what others were typing.
    const before = await measure(guesser);
    await guesser.fill("#guess input", "half a gue");
    await artist.click("#heard");
    await tv.getByText("is confirming the answer").waitFor();
    assert.equal(await checkTv(tv, "judge", word), spot);
    assert(await inked(tv, 400, 300));
    await guesser.locator("#guess button:disabled").waitFor();
    assert(!(await guesser.innerText("body")).toLowerCase().includes(word.toLowerCase()));
    assert.equal((await measure(guesser)).width, before.width);
    assert.equal(await guesser.inputValue("#guess input"), "half a gue");
    assert(await guesser.evaluate(() => document.activeElement.closest("#guess")));
    await artist.click("text=Keep drawing");
    await guesser.locator("#guess button:enabled").waitFor();
    assert.equal(await guesser.inputValue("#guess input"), "half a gue");
    await tv.waitForSelector(".dd-timer");
    await artist.click("#heard");
    await artist.locator("#winners button").first().click();
    await tv.waitForSelector("#dd-cheers");
    await tv.waitForTimeout(1400);
    // The longest result there can be: a comeback on both sides.
    await tv.evaluate((name) => {
      document.querySelector("#hint").textContent =
        `${name} +400 (includes +100 comeback) · ${name} +300 (includes +75 comeback)`;
    }, "Christopher W1xy");
    assert.equal(await checkTv(tv, "reveal"), spot);
    assert.equal(await tv.locator(".dd-score").count(), 10);
    assert.equal((await measure(guesser)).width, before.width);
    await tv.reload();
    await tv.waitForSelector("#board");
    assert(await inked(tv, 400, 300));
    assert.deepEqual(errors, []);
    console.log("Doodle Dash canvas passed");
  } finally {
    await browser.close();
  }
})();
