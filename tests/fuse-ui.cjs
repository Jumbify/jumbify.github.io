const { chromium } = require("playwright");
const assert = require("node:assert/strict");
(async () => {
  const { challenge } = await import("../fuse.mjs");
  const browser = await chromium.launch();
  try {
    const p = await browser.newPage({ viewport: { width: 320, height: 568 } });
    p.setDefaultTimeout(5000);
    await p.goto(process.argv[2] + "/partygames/short-fuse");
    await p.evaluate(async () => {
      const { renderFuse } = await import("/assets/party/fuse.js");
      const room = document.querySelector("#room");
      document.querySelector("#home").hidden = true;
      room.hidden = false;
      room.className = "compact";
      document.body.dataset.phase = "lit";
      window.render = (state) => {
        renderFuse(
          room,
          {
            players: Array.from({ length: 12 }, (_, i) => ({
              score: i === 1 ? 1 : 3,
              name: "W".repeat(14) + String(i).padStart(2, "0"),
            })),
            holder: 0,
            me: 0,
            phase: "lit",
            ...state,
          },
          (m) => (window.sent = m),
          String,
        );
      };
    });
    let turn = 0;
    for (const kind of ["ink", "odd", "math", "reverse", "numbers", "memory", "target"]) {
      const task = challenge(kind, 2);
      await p.evaluate(
        (s) => {
          window.sent = null;
          render(s);
        },
        { turn: ++turn, task },
      );
      const buttons = p.locator(".sf-grid button");
      if (kind === "ink") {
        const shape = await p.innerText(".sf strong span");
        assert((await buttons.nth(task.ink).innerText()).includes(shape));
      }
      if (kind !== "target") {
        await buttons
          .nth((task.answer[0] + 1) % (await buttons.count()))
          .click();
        assert.equal(await p.locator(".sf-grid button:enabled").count(), 0);
        await p.waitForTimeout(450);
        assert.equal(await p.locator(".sf-grid button:enabled").count(), 0);
      }
      for (const i of task.answer) await buttons.nth(i).click();
      assert.deepEqual(await p.evaluate(() => sent.answer), task.answer);
    }
    assert.equal(await p.locator(".sf-controls").count(), 0);
    // The room creator keeps controls while solving, passing and replaying.
    const owner = { phonesOnly: true, owner: true, tempo: 1 };
    const puzzle = challenge("ink", 1);
    await p.evaluate((s) => render(s), { ...owner, turn: ++turn, task: puzzle });
    await p.waitForSelector("#sf-audio");
    await p.locator(".sf-grid button").nth(puzzle.answer[0]).click();
    assert.deepEqual(await p.evaluate(() => sent.answer), puzzle.answer);
    const state = {
      ...owner,
      turn: ++turn,
      targets: Array.from({ length: 11 }, (_, i) => i + 1),
    };
    await p.evaluate((s) => {
      window.sent = null;
      render(s);
    }, state);
    for (const [width, height] of [
      [320, 568],
      [740, 340],
      [667, 280],
    ]) {
      await p.setViewportSize({ width, height });
      await p.evaluate(() => window.scrollTo(0, 0));
      await p.waitForTimeout(150);
      const bounds = await p
        .locator(".sf-pass button")
        .evaluateAll((nodes) =>
          nodes.map((n) => n.getBoundingClientRect().toJSON()),
        );
      assert.equal(bounds.length, 11);
      assert(
        bounds.every(
          (b) =>
            b.left >= 0 && b.right <= width && b.top >= 0 && b.bottom <= height,
        ),
        width + " last button " + JSON.stringify(bounds.at(-1)),
      );
    }
    await p.waitForSelector("#reset");
    const b = p.locator('[data-to="5"]');
    const box = await b.boundingBox();
    await p.mouse.move(box.x + 10, box.y + 10);
    await p.mouse.down();
    const pressed = await b.boundingBox();
    await p.evaluate((s) => render({ ...s, tempo: 2 }), state);
    await p.evaluate(
      (s) => render({ ...s, targets: s.targets.slice(1) }),
      state,
    );
    assert.deepEqual(await b.boundingBox(), pressed);
    await p.mouse.up();
    assert.deepEqual(await p.evaluate(() => sent), {
      type: "pass",
      turn,
      to: 5,
    });
    await p.evaluate((s) => render({ ...s, turn: s.turn + 1, targets: [1, 2] }), state);
    assert.match(await p.getAttribute('[data-to="1"]', "aria-label"), /1 life left$/);
    assert.match(await p.getAttribute('[data-to="2"]', "aria-label"), /3 lives left$/);
    await p.evaluate((s) => render(s), {
      ...owner, turn: turn + 2, phase: "survivor", winner: 0,
    });
    await p.getByRole("button", { name: "Play again" }).click();
    assert.deepEqual(await p.evaluate(() => sent), { type: "reset" });
    console.log(
      "Seven challenges, penalties, memory replay, pass layouts and mid-tap updates passed",
    );
  } finally {
    await browser.close();
  }
})();
