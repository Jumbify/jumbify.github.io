// Run with node tests/splash.cjs. Feed real relay frames to a handheld guest.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const path = require("node:path");
const styles = require("node:fs")
  .readFileSync(path.join(__dirname, "../partygames.html"), "utf8")
  .match(/<link rel="stylesheet"[^>]+>/g)
  .join("");
(async () => {
  const browser = await chromium.launch({
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 },
    });
    const errors = [];
    page.on("pageerror", (e) => {
      errors.push(e.message);
      console.error(e.message);
    });
    page.on("console", (m) => {
      if (m.type() === "warning" || m.type() === "error")
        console.log(m.text().slice(0, 190));
    });
    await page.route("http://test.local/**", (route) => {
      const file = new URL(route.request().url()).pathname;
      if (file === "/")
        return route.fulfill({
          contentType: "text/html",
          body:
            '<!doctype html><html data-theme="light">' +
            styles +
            '<body class="arcade" data-phase="playing"><main><section id="room"></section></main>',
        });
      if (!file.startsWith("/assets/")) return route.abort();
      return route.fulfill({ path: path.join(__dirname, "..", file) });
    });
    await page.goto("http://test.local/");
    await page.evaluate(async () => {
      const { knockout, dispose, packet } =
        await import("/assets/party/knockout.js");
      const { rush, rushFrame, tickRush } =
        await import("/assets/party/rush.js");
      window.showRound = (event, count, turn, host = false, seat = 0) => {
        dispose();
        document.body.classList.toggle("shared", host);
        const w = rush(count, event);
        const players = w.bodies.map((p) => ({
          name: "Player" + p.id,
          score: 0,
          online: true,
        }));
        const g = {
          turn,
          host,
          me: host ? -1 : seat,
          players,
          phase: "playing",
          round: 1,
          order: [event],
          rush: true,
          phonesOnly: !host,
        };
        knockout(
          document.querySelector("#room"),
          g,
          () => {},
          (s) => s,
        );
        if (host) return;
        w.time = 0;
        for (let i = 0; i < 470; i++)
          tickRush(
            w,
            (id) => ({
              x: Math.sin(id + i / 120),
              y: Math.cos(id + i / 140),
              pressed: i === 440,
            }),
            1 / 120,
            () => {},
          );
        if (event === 6) {
          w.holder = 1;
          w.lock = w.time + 0.6;
        }
        window.storm = () => {
          w.time = 16.14;
          w.radius = 181.16;
          w.bodies.forEach((p, i) =>
            Object.assign(p, {
              x: i % 2 ? 88 : -88,
              y: i < 2 ? -80 : 80,
              cool: i === 0 ? 1.35 : 0,
              points: i + 1,
            }),
          );
          frame();
        };
        window.finishedRace = () => {
          w.bodies.forEach((p, i) =>
            Object.assign(p, { x: 100, points: 120 - i }),
          );
          frame();
        };
        window.soak = (until) => {
          w.field[0] = until;
          frame();
        };
        window.lateFrame = () => {
          w.time = 15.6;
          w.bodies[1].alive = false;
          if (event === 11) {
            w.bodies[0].flag = -1;
            w.bodies[2].flag = -2;
          }
          if (event === 8 || event === 16) w.bodies[0].x = 98;
          frame();
        };
        window.frame = () => packet({ turn, arena: rushFrame(w) });
        frame();
      };
      window.closeRound = dispose;
    });
    const { events } = await import("../assets/party/rush.js");
    // Leave the dock up for the crossing-wave and respawn checks below.
    const rounds = events.map((_, i) => i + 1).filter((id) => id !== 9);
    for (const event of [...rounds, 9]) {
      await page.evaluate((e) => showRound(e, e === 9 ? 4 : 8, e), event);
      await page.waitForFunction(
        () => {
          frame();
          return document.querySelector("canvas[data-splash]");
        },
        null,
        { timeout: 4000 },
      );
      assert.equal(await page.locator("#dash").isEnabled(), true);
      for (const selector of ["canvas", "#stick", "#dash"]) {
        const box = await page.locator(selector).boundingBox();
        if (selector === "#stick" && [11, 12, 13].includes(event)) {
          assert.equal(box, null);
          continue;
        }
        assert(box.y >= 0 && box.y + box.height <= 845, selector);
      }
      if (process.env.SHOTS)
        await page.screenshot({
          path: process.env.SHOTS + "/phone" + event + ".png",
        });
      if (process.env.SHOTS)
        await page
          .locator("canvas")
          .screenshot({ path: process.env.SHOTS + "/" + event + ".png" });
      if (event === 8 || event === 16)
        assert.equal(
          await page
            .locator("#dash")
            .innerText()
            .then((s) => s.toLowerCase()),
          "boost",
        );
      if (event !== 9) await page.evaluate(() => lateFrame());
      if (event === 8 || event === 16) {
        await page.evaluate(() => finishedRace());
        assert(await page.isDisabled("#dash"));
        assert.match(await page.innerText(".ko-phone p"), /Finished #1/);
      }
      assert.equal(
        await page.locator("canvas").getAttribute("data-splash"),
        String(event),
      );
    }
    for (const e of [8, 11, 12, 13, 16]) {
      await page.evaluate((id) => showRound(id, 8, 100 + id, false, 7), e);
      await page.waitForFunction(() => {
        frame();
        return document.querySelector("canvas[data-splash]");
      });
    }
    await page.evaluate(() => showRound(9, 4, 119));
    await page.waitForFunction(() => {
      frame();
      return document.querySelector("canvas[data-splash]");
    });
    await page.evaluate(() => storm());
    assert.match(await page.innerText(".ko-phone p"), /Storm/);
    if (process.env.SHOTS)
      await page.screenshot({ path: process.env.SHOTS + "/storm.png" });
    await page.evaluate(() => soak(17));
    assert(await page.isDisabled("#dash"));
    assert.match(await page.innerText(".ko-phone p"), /Returning/);
    await page.evaluate(() => soak(16));
    assert(await page.isEnabled("#dash"));
    await page.setViewportSize({ width: 1280, height: 720 });
    for (const e of [...rounds, 9]) {
      await page.evaluate((id) => showRound(id, 8, 130 + id, true), e);
      await page.waitForSelector('.ko-stage canvas[data-splash="' + e + '"]', {
        timeout: 5000,
      });
      if (process.env.SHOTS)
        await page
          .locator(".ko-stage canvas")
          .screenshot({ path: process.env.SHOTS + "/overview" + e + ".png" });
    }
    await page.evaluate(() => showRound(6, 8, 20, true));
    await page.waitForSelector(".ko-stage canvas[data-splash]", {
      timeout: 5000,
    });
    if (process.env.SHOTS)
      await page.screenshot({ path: process.env.SHOTS + "/tv.png" });
    await page.evaluate(() => {
      const get = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, ...args) {
        return type === "webgl2" ? null : get.call(this, type, ...args);
      };
      showRound(3, 3, 21);
    });
    await page.waitForTimeout(150);
    assert(
      await page.evaluate(() => {
        frame();
        const c = document.querySelector("canvas");
        return (
          !c.dataset.splash &&
          c.getContext("2d").getImageData(640, 640, 1, 1).data[3] === 255
        );
      }),
    );
    await page.evaluate(() => {
      showRound(9, 4, 22);
      storm();
    });
    assert.match(await page.innerText(".ko-phone p"), /Storm/);
    assert.equal(await page.locator("canvas[data-splash]").count(), 0);
    for (const event of [1, 8, 11, 12, 13, 16]) {
      await page.evaluate((e) => showRound(e, 2, 30 + e), event);
      await page.waitForTimeout(50);
      assert(
        await page.evaluate(() => {
          frame();
          const c = document.querySelector("canvas");
          return (
            !c.dataset.splash &&
            c.getContext("2d").getImageData(640, 640, 1, 1).data[3] === 255
          );
        }),
      );
    }
    await page.evaluate(() => closeRound());
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})();
